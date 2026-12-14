// Fences · scene.js
// One shared renderer + camera for every world. Listens for stop changes from main.js
// ("fences:stopchange" event) and moves the camera, lighting and fence to match.
//
// Worlds are built lazily, in small slices so the page never freezes:
//   farm (stop 1) first, then in the background while stop 1 is up: prison (stop 2), then house (stops 3-6).
//
// Add ?debug to the URL to see build times in the corner of the scene.

import * as THREE from 'three';
import { createTwoYards } from './worlds/two-yards.js';
import { createPrison } from './worlds/prison.js';

const MAX_PIXEL_RATIO = 1.5;      // Surface / high-DPI screens: sharp enough, much cheaper
const FLY_SECONDS = 1.5;          // camera move between stops
const LOOK_SECONDS = 1.5;         // lighting blend between stops in the same world
const FADE_MS = 450;              // fade to black when changing worlds
const SLICE_MS = 24;              // build work per slice before giving the browser a turn

// ---------- Camera presets ----------
// target = point the camera looks at, radius = distance, azimuth = angle around (radians, 0 = from the street side),
// elevation = angle above the ground.
const CAMERA_PRESETS = {
  farm:      { target: [1.6, 2.2, 0.5],  radius: 19.5, azimuth: -0.55, elevation: 0.15 },
  prisonYard:{ target: [2, 5, -4],       radius: 114,  azimuth: -0.55, elevation: 0.38 },  // walls + the ball game
  house1957: { target: [0.3, 2.9, 1.8],  radius: 20,   azimuth: 0.42,  elevation: 0.13 },
  houseActII:{ target: [-1.2, 2.4, 3.0], radius: 18,   azimuth: -0.34, elevation: 0.17 },
  house1958: { target: [0.1, 1.45, 5.3], radius: 17,   azimuth: 0.1,   elevation: 0.35 },
  house1965: { target: [0.3, 2.6, 1.8],  radius: 20,   azimuth: 0.36,  elevation: 0.2 }
};

// ---------- What each timeline stop shows ----------
// house: fence = fraction of boards up, gate = 'none' | 'shut' | 'ajar'
const STOPS = {
  1: { world: 'farm',  look: 'farmMemory',    camera: 'farm',       filter: 'is-memory' },
  2: { world: 'prison', camera: 'prisonYard',  filter: 'is-faded' },
  3: { world: 'house', look: 'act1Afternoon', camera: 'house1957',
       house: { fence: 0.15, gate: 'none', lumber: true } },
  4: { world: 'house', look: 'act2Overcast',  camera: 'houseActII',
       house: { fence: 0.5,  gate: 'none', lumber: true } },
  5: { world: 'house', look: 'dusk1958',      camera: 'house1958',
       house: { fence: 1,    gate: 'shut', coryBag: true, batDown: true } },
  6: { world: 'house', look: 'grayMorning',   camera: 'house1965',
       house: { fence: 1,    gate: 'ajar', garden: true, weathered: true } }
};

const stage = document.getElementById('stage');
const debug = new URLSearchParams(location.search).has('debug');
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Renderer ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  stage.classList.add('no-webgl');   // the 2D placeholder stays visible; real fallback is step 8
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.className = 'stage-canvas';
stage.prepend(renderer.domElement);
stage.classList.add('has-3d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 2000);

// Overlays: black fade for world changes, a small status line, optional debug timings
const fadeEl = document.createElement('div');
fadeEl.className = 'stage-fade';
const statusEl = document.createElement('p');
statusEl.className = 'stage-status';
stage.append(fadeEl, statusEl);
let debugEl = null;
if (debug) {
  debugEl = document.createElement('pre');
  debugEl.className = 'stage-debug';
  stage.append(debugEl);
}

// ---------- Build timing ----------
// For each world: total work time, wall time (including the pauses), and the longest
// single piece of work (that is how long the page can stutter while it builds).
const timings = {};

function showTimings() {
  const lines = Object.entries(timings).map(([name, t]) =>
    `${name.padEnd(7)} work ${Math.round(t.work)}ms · wall ${Math.round(t.wall)}ms · longest ${Math.round(t.longest)}ms (${t.longestLabel})` +
    (t.firstFrame ? ` · first frame ${Math.round(t.firstFrame)}ms` : ''));
  if (debugEl) debugEl.textContent = lines.join('\n');
  return lines;
}

function waitForBrowser() {
  return new Promise(resolve => setTimeout(resolve, 0));
}

// Builders call `await step(label)` between pieces of work. It measures each piece and
// gives the browser a turn whenever the current slice has run longer than SLICE_MS.
function makeStepper(name) {
  const record = timings[name] = { work: 0, wall: 0, longest: 0, longestLabel: '', firstFrame: 0 };
  const start = performance.now();
  let sliceStart = start;
  let pieceStart = start;
  let pieceLabel = 'start';

  function closePiece(now) {
    const spent = now - pieceStart;
    record.work += spent;
    if (spent > record.longest) { record.longest = spent; record.longestLabel = pieceLabel; }
  }

  async function step(label) {
    const now = performance.now();
    closePiece(now);
    if (now - sliceStart > SLICE_MS) {
      await waitForBrowser();
      sliceStart = performance.now();
    }
    pieceStart = performance.now();
    pieceLabel = label;
  }

  // Wait for something (e.g. fonts) without counting the wait as build work
  step.wait = async promise => {
    closePiece(performance.now());
    try { return await promise; }
    finally { pieceStart = sliceStart = performance.now(); pieceLabel = 'after wait'; }
  };

  step.finish = () => {
    closePiece(performance.now());
    record.wall = performance.now() - start;
    console.info(`[scene] ${name} built:`, showTimings().find(line => line.startsWith(name)));
  };
  return step;
}

// ---------- Worlds ----------
const sharedStep = makeStepper('shared');
const twoYards = createTwoYards(renderer, scene);
sharedStep.finish();
const prison = createPrison(renderer);
scene.add(prison.group);

// near/far: the prison is ten times bigger than the yards
const worlds = {
  farm:   { group: twoYards.farm,  build: twoYards.buildFarm,  sunFocus: [2, 0, 1], near: 0.1, far: 2000, promise: null, ready: false, shown: false },
  prison: { group: prison.group,   build: prison.build,                            near: 0.3, far: 3200, promise: null, ready: false, shown: false },
  house:  { group: twoYards.house, build: twoYards.buildHouse, sunFocus: [0, 0, 2], near: 0.1, far: 2000, promise: null, ready: false, shown: false }
};

function ensureWorld(name) {
  const world = worlds[name];
  if (!world.promise) {
    const step = makeStepper(name);
    world.promise = world.build(step).then(() => {
      step.finish();
      world.ready = true;
    });
  }
  return world.promise;
}

// ---------- Camera rig ----------
// `view` is where the camera wants to be (GSAP tweens it). The user can drag to turn the set a little;
// a mouse also adds a small parallax, and the camera drifts slowly when nobody touches it.
const view = { target: new THREE.Vector3(), radius: 20, azimuth: 0, elevation: 0.15 };
const userTurn = { azimuth: 0, elevation: 0, goalAzimuth: 0, goalElevation: 0 };
const hover = { x: 0, y: 0, goalX: 0, goalY: 0 };
let lastTouched = performance.now();

function killCameraTweens() {
  if (window.gsap) { gsap.killTweensOf(view); gsap.killTweensOf(view.target); }
}

// Jump straight to a preset (used under the black fade). A slight offset lets the camera settle in.
function placeCamera(presetName) {
  const p = CAMERA_PRESETS[presetName];
  killCameraTweens();
  view.target.set(...p.target);
  view.radius = p.radius;
  view.azimuth = p.azimuth;
  view.elevation = p.elevation;
  if (!prefersReducedMotion && window.gsap) {
    view.radius = p.radius * 1.1;
    view.azimuth = p.azimuth - 0.16;
    flyCamera(presetName, FLY_SECONDS * 1.2);
  }
}

// Fly from wherever the camera is to a preset
function flyCamera(presetName, seconds) {
  const p = CAMERA_PRESETS[presetName];
  userTurn.goalAzimuth = 0;
  userTurn.goalElevation = 0;
  if (prefersReducedMotion || !window.gsap) { placeCameraInstant(p); return; }
  killCameraTweens();
  const ease = 'power2.inOut';
  gsap.to(view, { radius: p.radius, azimuth: p.azimuth, elevation: p.elevation, duration: seconds, ease });
  gsap.to(view.target, { x: p.target[0], y: p.target[1], z: p.target[2], duration: seconds, ease });
}

function placeCameraInstant(p) {
  killCameraTweens();
  view.target.set(...p.target);
  view.radius = p.radius;
  view.azimuth = p.azimuth;
  view.elevation = p.elevation;
}

// Drag to turn (mouse, pen, touch)
const canvas = renderer.domElement;
let drag = null;
canvas.addEventListener('pointerdown', event => {
  drag = { x: event.clientX, y: event.clientY, azimuth: userTurn.goalAzimuth, elevation: userTurn.goalElevation };
  canvas.setPointerCapture(event.pointerId);
  lastTouched = performance.now();
});
canvas.addEventListener('pointermove', event => {
  const rect = canvas.getBoundingClientRect();
  if (event.pointerType === 'mouse') {
    hover.goalX = (event.clientX - rect.left) / rect.width * 2 - 1;
    hover.goalY = (event.clientY - rect.top) / rect.height * 2 - 1;
  }
  if (!drag) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  userTurn.goalAzimuth = THREE.MathUtils.clamp(drag.azimuth - dx * 0.0045, -0.85, 0.85);
  userTurn.goalElevation = THREE.MathUtils.clamp(drag.elevation + dy * 0.0022, -0.08, 0.3);
  lastTouched = performance.now();
});
function endDrag() { drag = null; }
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', () => { hover.goalX = 0; hover.goalY = 0; });

function positionCamera(dt, time) {
  const follow = k => Math.min(1, dt * k);
  userTurn.azimuth += (userTurn.goalAzimuth - userTurn.azimuth) * follow(6);
  userTurn.elevation += (userTurn.goalElevation - userTurn.elevation) * follow(6);
  hover.x += (hover.goalX - hover.x) * follow(3);
  hover.y += (hover.goalY - hover.y) * follow(3);

  // Slow drift after a few seconds without input
  const idle = prefersReducedMotion ? 0 : THREE.MathUtils.clamp((performance.now() - lastTouched - 2500) / 4000, 0, 1);

  // Narrow or tall stage: back the camera off so the set still fits
  const aspect = camera.aspect;
  const fit = aspect < 1.3 ? Math.pow(1.3 / aspect, 0.5) : 1;
  const lookY = view.target.y + (aspect < 1 ? (1 - aspect) * 4.5 : 0);

  const azimuth = view.azimuth + userTurn.azimuth + hover.x * 0.05 + idle * Math.sin(time * 0.09) * 0.1;
  const elevation = view.elevation + userTurn.elevation - hover.y * 0.02 + idle * Math.sin(time * 0.13) * 0.015;
  const radius = view.radius * fit;

  camera.position.set(
    view.target.x + radius * Math.sin(azimuth) * Math.cos(elevation),
    lookY + radius * Math.sin(elevation),
    view.target.z + radius * Math.cos(azimuth) * Math.cos(elevation)
  );
  camera.lookAt(view.target.x, lookY, view.target.z);
  twoYards.sky.position.copy(camera.position);
}

// ---------- Switching stops ----------
let currentStop = null;
let shownWorld = null;
let switchToken = 0;   // a newer stop request cancels an older one that is still waiting

function setFade(on) {
  fadeEl.classList.toggle('is-on', on);
  return new Promise(resolve => setTimeout(resolve, on && !prefersReducedMotion ? FADE_MS : 0));
}

function showWorld(name) {
  Object.entries(worlds).forEach(([key, world]) => { world.group.visible = key === name; });
  // The farm and house share one sky + sun + fog; the prison brings its own
  twoYards.env.visible = name === 'farm' || name === 'house';
  scene.fog = name === 'prison' ? prison.fog : twoYards.fog;
  if (name) {
    camera.near = worlds[name].near;
    camera.far = worlds[name].far;
    camera.updateProjectionMatrix();
  }
  canvas.style.visibility = name ? 'visible' : 'hidden';
  stage.classList.toggle('is-2d', name === null);
  shownWorld = name;
}

function applyStopState(stop, instant) {
  const config = STOPS[stop];
  canvas.classList.remove('is-memory', 'is-faded');
  if (config.filter) canvas.classList.add(config.filter);
  if (config.world === 'prison') { prison.applyLook(); return; }
  if (config.house) twoYards.setHouseState(config.house, instant);
  twoYards.setLook(config.look, instant ? 0 : LOOK_SECONDS);
}

async function goToStop(stop) {
  if (stop === currentStop) return;
  currentStop = stop;
  const token = ++switchToken;
  const config = STOPS[stop];

  // No 3D for this stop yet: show the 2D placeholder
  if (!config.world) {
    await setFade(true);
    if (token !== switchToken) return;
    showWorld(null);
    await setFade(false);
    return;
  }

  const world = worlds[config.world];

  // Same world: fly the camera, blend the light, build/unbuild the fence
  if (shownWorld === config.world) {
    applyStopState(stop, false);
    flyCamera(config.camera, FLY_SECONDS);
    return;
  }

  // Different world: fade out, make sure it is built, swap, fade in
  await setFade(true);
  if (!world.ready) {
    statusEl.textContent = 'Building the scene…';
    await ensureWorld(config.world);
    statusEl.textContent = '';
  }
  if (token !== switchToken) return;

  showWorld(config.world);
  if (world.sunFocus) twoYards.setSunFocus(...world.sunFocus);
  applyStopState(stop, true);
  placeCamera(config.camera);

  // First time this world is drawn, the GPU has to upload it. Do that while the screen is still dark.
  if (!world.shown) {
    const t0 = performance.now();
    positionCamera(0, 0);
    renderer.render(scene, camera);
    timings[config.world].firstFrame = performance.now() - t0;
    world.shown = true;
    showTimings();
  }
  await setFade(false);
}

// Build the worlds of later stops in the background, one after another:
// from stop 1 that is prison, then house; from stop 2 just the house.
let buildingAhead = false;
function buildAheadAfter(stop) {
  if (buildingAhead) return;
  const ahead = stop <= 1 ? ['prison', 'house'] : stop === 2 ? ['house'] : [];
  if (!ahead.length) return;
  buildingAhead = true;
  setTimeout(async () => {
    for (const name of ahead) await ensureWorld(name);
    buildingAhead = false;
  }, 400);
}

document.addEventListener('fences:stopchange', event => {
  const stop = event.detail.stop;
  goToStop(stop).then(() => buildAheadAfter(stop));
});

// ---------- Size + render loop ----------
function resize() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  twoYards.setViewport(height, camera.fov);
}
new ResizeObserver(resize).observe(stage);
resize();

let stageOnScreen = true;
new IntersectionObserver(entries => { stageOnScreen = entries[0].isIntersecting; }).observe(stage);

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (document.hidden || !stageOnScreen || !shownWorld) return;
  const time = clock.elapsedTime;
  if (shownWorld === 'prison') prison.update(dt);
  else twoYards.update(dt, time);
  positionCamera(dt, time);
  prison.followCamera(camera.position);
  renderer.render(scene, camera);
}
frame();

// ---------- Start ----------
// main.js may have picked a stop before this module loaded
const startStop = Number(document.body.dataset.stop) || 1;
goToStop(startStop).then(() => buildAheadAfter(startStop));

// For checking from the console: FencesScene.timings
window.FencesScene = { timings, showTimings, goToStop };
