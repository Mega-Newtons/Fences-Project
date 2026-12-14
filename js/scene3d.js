// Fences · scene3d.js
// The 3D scene. Loaded on demand by scene.js (the shell), so a device that skips 3D never downloads
// or builds any of it. Talks to the shell through window.FencesUI (loading bar, fallbacks).
//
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
  house1965: { target: [0.3, 2.6, 1.8],  radius: 20,   azimuth: 0.36,  elevation: 0.2 },
  // The fence-toggle card (4.1) (exact: the camera really sits there, no aspect-ratio pull-back)
  // fov = wider lens than the usual 40 so the fence fits in the shot
  roseView:  { target: [-3.6, 2.0, 1.5],  radius: 9.3,  azimuth: 0.924, elevation: -0.043, exact: true, fov: 60 },   // inside the yard, looking at the house
  troyView:  { target: [-2.0, 1.6, 3.0],  radius: 9.8,  azimuth: -0.05, elevation: -0.01, exact: true, fov: 55 },   // on the street, looking in
  // Close-ups for the hotspots (house world)
  porchClose: { target: [1.2, 1.6, 1.8],   radius: 8,   azimuth: 0.35,  elevation: 0.18 },
  stepsClose: { target: [0, 0.45, 2.9],    radius: 4.1, azimuth: 0.25,  elevation: 0.32 },  // camera inside the fence
  fenceClose: { target: [-4.0, 1.0, 7.4],  radius: 9,   azimuth: -0.6,  elevation: 0.22 },
  gateClose:  { target: [-0.9, 0.8, 8.0],  radius: 6.5, azimuth: 0.15,  elevation: 0.28 },  // shut gate + Cory's bag
  treeClose:  { target: [-3.4, 1.4, 5.6],  radius: 4.5, azimuth: 1.25,  elevation: 0.12 }   // from inside the yard; target = rag ball once built
};

// ---------- Hotspots ----------
// Keys match "Scene link:" in content.md. A pin shows only while the current card links to it.
const HOTSPOTS = {
  Porch: { world: 'house', label: 'The porch',              position: [2.4, 2.0, 2.2],   camera: 'porchClose' },
  Steps: { world: 'house', label: 'The front steps',        position: [0, 0.55, 2.85],   camera: 'stepsClose' },
  Fence: { world: 'house', label: 'The fence',              position: [-4.2, 1.1, 7.62], camera: 'fenceClose' },
  Gate:  { world: 'house', label: "The gate, Cory's things", position: [-0.6, 1.3, 7.7],  camera: 'gateClose' },
  Tree:  { world: 'house', label: 'The tree and rag ball',  position: [-3.4, 1.4, 5.6],  camera: 'treeClose' }   // moved onto the rag ball once built
};

// The fence-toggle card's two views of the half-built fence: which camera and light each uses
const FENCE_VIEWS = {
  rose: { camera: 'roseView', look: 'act2Rose' },
  troy: { camera: 'troyView', look: 'act2Troy' }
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

// Camera moves must finish on time even when a slow laptop drops frames
if (window.gsap) gsap.ticker.lagSmoothing(0);
const debug = new URLSearchParams(location.search).has('debug');
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Renderer ----------
// Unless ?3d forces it, refuse software rendering (a "major performance caveat"): the shell shows pictures instead.
// If WebGL is missing or refused altogether this throws, and the shell shows pictures too.
const config = window.FencesConfig || {};
const ui = window.FencesUI;
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  failIfMajorPerformanceCaveat: !config.force3d
});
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
// "Wide view": appears after any camera move away from the stop's shot, so nobody gets stuck zoomed in
const wideButton = document.createElement('button');
wideButton.type = 'button';
wideButton.className = 'stage-wide';
wideButton.textContent = 'Wide view';
stage.append(fadeEl, wideButton);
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
// How many `await step()` calls each builder makes (approximate: only used to fill the loading bar)
const STEP_COUNTS = { shared: 1, farm: 115, prison: 257, house: 161 };
let loaderShare = null;   // { world, base, span } while the loading bar is showing that world's progress

function makeStepper(name) {
  const record = timings[name] = { work: 0, wall: 0, longest: 0, longestLabel: '', firstFrame: 0 };
  let steps = 0;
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
    steps++;
    if (loaderShare && loaderShare.world === name) {
      ui.loader.set(loaderShare.base + loaderShare.span * Math.min(0.97, steps / (STEP_COUNTS[name] || 100)));
    }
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
ui.loader.set(0.1);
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
const view = { target: new THREE.Vector3(), radius: 20, azimuth: 0, elevation: 0.15, exact: false, fov: 40 };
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
  view.exact = !!p.exact;
  view.fov = p.fov || 40;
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
  if (presetName === 'treeClose' && twoYards.ragBall) CAMERA_PRESETS.treeClose.target = twoYards.ragBall.toArray();
  const p = CAMERA_PRESETS[presetName];
  view.exact = !!p.exact;
  userTurn.goalAzimuth = 0;
  userTurn.goalElevation = 0;
  if (prefersReducedMotion || !window.gsap) { placeCameraInstant(p); return; }
  killCameraTweens();
  const ease = 'power2.inOut';
  gsap.to(view, { radius: p.radius, azimuth: p.azimuth, elevation: p.elevation, fov: p.fov || 40, duration: seconds, ease });
  gsap.to(view.target, { x: p.target[0], y: p.target[1], z: p.target[2], duration: seconds, ease });
}

function placeCameraInstant(p) {
  killCameraTweens();
  view.exact = !!p.exact;
  view.fov = p.fov || 40;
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
  // (not while showing a hotspot: the pin and its label should hold still)
  const idle = prefersReducedMotion || zoomedTo ? 0 : THREE.MathUtils.clamp((performance.now() - lastTouched - 2500) / 4000, 0, 1);

  // Narrow or tall stage: back the camera off so the set still fits
  const aspect = camera.aspect;
  if (Math.abs(camera.fov - view.fov) > 0.01) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
  const fit = aspect < 1.3 && !view.exact ? Math.pow(1.3 / aspect, 0.5) : 1;
  const lookY = view.target.y + (aspect < 1 && !view.exact ? (1 - aspect) * 4.5 : 0);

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

let fading = false;
function setFade(on) {
  fading = on;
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

// The fence-toggle card (4.1) swaps stop 4's camera and light for Rose's or Troy's view
function stopCamera(stop) { return fenceOn && stop === 4 ? FENCE_VIEWS[fenceView].camera : STOPS[stop].camera; }
function stopLook(stop) { return fenceOn && stop === 4 ? FENCE_VIEWS[fenceView].look : STOPS[stop].look; }

function applyStopState(stop, instant) {
  const config = STOPS[stop];
  canvas.classList.remove('is-memory', 'is-faded');
  if (config.filter) canvas.classList.add(config.filter);
  if (config.world === 'prison') { prison.applyLook(); return; }
  if (config.house) twoYards.setHouseState(config.house, instant);
  twoYards.setLook(stopLook(stop), instant ? 0 : LOOK_SECONDS);
}

async function goToStop(stop) {
  if (stop === currentStop) return;
  currentStop = stop;
  zoomedTo = null;
  hidePinLabels();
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
    flyCamera(stopCamera(stop), FLY_SECONDS);
    return;
  }

  // Different world: fade out, make sure it is built, swap, fade in
  await setFade(true);
  if (!world.ready) {
    // First load: the farm fills the last 90% of the bar (the shared parts were the first 10%)
    const firstLoad = config.world === 'farm' && !worlds.farm.promise;
    loaderShare = { world: config.world, base: firstLoad ? 0.1 : 0, span: firstLoad ? 0.9 : 1 };
    ui.loader.show();
    await ensureWorld(config.world);
    loaderShare = null;
  }
  if (token !== switchToken) { ui.loader.hide(); return; }

  showWorld(config.world);
  if (world.sunFocus) twoYards.setSunFocus(...world.sunFocus);
  applyStopState(stop, true);
  placeCamera(stopCamera(stop));

  // First time this world is drawn, the GPU has to upload it. Do that while the screen is still dark.
  if (!world.shown) {
    const t0 = performance.now();
    positionCamera(0, 0);
    renderer.render(scene, camera);
    timings[config.world].firstFrame = performance.now() - t0;
    world.shown = true;
    showTimings();
  }
  ui.loader.set(1);
  ui.loader.hide();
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

// ---------- Pins + close-ups ----------
let activeLink = document.body.dataset.sceneLink || null;   // hotspot the current card links to
let zoomedTo = null;                                          // hotspot the camera is showing, if any

const pins = {};
const pinLayer = document.createElement('div');
pinLayer.className = 'pin-layer';
stage.append(pinLayer);
Object.entries(HOTSPOTS).forEach(([id, spot]) => {
  const pin = document.createElement('button');
  pin.type = 'button';
  pin.className = 'pin';
  pin.setAttribute('aria-label', 'Show in the scene: ' + spot.label);
  pin.innerHTML = '<span class="pin-dot"></span><span class="pin-label">' + spot.label + '</span>';
  pin.addEventListener('click', event => {
    focusHotspot(id);
    if (event.detail > 0) pin.blur();   // keep Space = Next after a mouse/touch click
  });
  pinLayer.append(pin);
  pins[id] = { el: pin, spot, point: new THREE.Vector3(), shown: false };
});

// Restart the burst animation (pins pulse harder when they appear or are pointed at)
function burstPin(pin) {
  pin.el.classList.remove('is-burst');
  void pin.el.offsetWidth;
  pin.el.classList.add('is-burst');
}

function hidePinLabels() {
  Object.values(pins).forEach(pin => pin.el.classList.remove('is-labeled'));
}

function focusHotspot(id) {
  const pin = pins[id];
  if (!pin || pin.spot.world !== shownWorld || fading) return;
  zoomedTo = id;
  flyCamera(pin.spot.camera, FLY_SECONDS);
  hidePinLabels();
  pin.el.classList.add('is-labeled');
  burstPin(pin);
}

function goWide() {
  if (!currentStop || !STOPS[currentStop].camera) return;
  zoomedTo = null;
  hidePinLabels();
  flyCamera(stopCamera(currentStop), 1.2);   // on the fence-toggle card that is whichever view is active
}

wideButton.addEventListener('click', event => {
  goWide();
  if (event.detail > 0) wideButton.blur();
});

// ---------- Fence-toggle card (4.1): Rose's view / Troy's view ----------
let fenceOn = false;          // the current card has the Rose / Troy toggle
let fenceView = 'rose';       // which view is active
let fenceUiShown = false;

const toggle = document.createElement('div');
toggle.className = 'led-board fence-toggle';
toggle.setAttribute('role', 'group');
toggle.setAttribute('aria-label', 'Fence view');
toggle.innerHTML = [['rose', "ROSE'S VIEW"], ['troy', "TROY'S VIEW"]].map(([id, label], i) =>
  '<button type="button" class="led-col led-cell fence-view" data-view="' + id + '" style="--i:' + i + '" aria-pressed="false">' +
  '<span class="led-head">' + label + '</span></button>').join('');
stage.append(toggle);
toggle.addEventListener('click', event => {
  const button = event.target.closest('.fence-view');
  if (!button) return;
  setFenceView(button.dataset.view);
  if (event.detail > 0) button.blur();   // keep Space = Next
});

// Move the camera and light to the active view (only while stop 4's house is on screen)
function applyFenceView() {
  if (currentStop !== 4 || shownWorld !== 'house') return;
  zoomedTo = null;
  hidePinLabels();
  flyCamera(stopCamera(4), FLY_SECONDS);
  twoYards.setLook(stopLook(4), LOOK_SECONDS);
}

function setFenceView(view) {
  if (!FENCE_VIEWS[view] || !fenceOn) return;
  fenceView = view;
  applyFenceView();
}

// Each frame: the toggle and the signs exist only while the fence-toggle card is showing stop 4's house
function updateFenceUi() {
  const show = fenceOn && currentStop === 4 && shownWorld === 'house' && !fading;
  twoYards.showFenceSign(show ? fenceView : null);
  toggle.querySelectorAll('.fence-view').forEach(button => {
    const on = button.dataset.view === fenceView;
    button.classList.toggle('is-active', on);
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  if (show !== fenceUiShown) {
    fenceUiShown = show;
    toggle.classList.toggle('is-visible', show);
    if (show && window.Boards) Boards.powerOn(toggle);
  }
}

document.addEventListener('fences:fenceview', event => setFenceView(event.detail.view));

document.addEventListener('fences:cardchange', event => {
  activeLink = event.detail.sceneLink;
  if (zoomedTo && zoomedTo !== activeLink) goWide();

  // Arriving on the toggle card starts in Rose's view; leaving it restores stop 4's own camera and light
  const onFenceCard = !!event.detail.fenceToggle;
  if (onFenceCard !== fenceOn) {
    fenceOn = onFenceCard;
    if (fenceOn) fenceView = 'rose';
    applyFenceView();
  }
});
document.addEventListener('fences:navigate', () => { if (zoomedTo || cameraTurned()) goWide(); });
document.addEventListener('fences:focus', event => focusHotspot(event.detail.hotspot));

function cameraTurned() {
  return Math.abs(userTurn.goalAzimuth) > 0.05 || Math.abs(userTurn.goalElevation) > 0.03;
}

// Each frame: put the active pin over its 3D point, hide the others, show/hide "Wide view"
let wideShown = false;
function updatePins() {
  for (const [id, pin] of Object.entries(pins)) {
    let show = id === activeLink && pin.spot.world === shownWorld && !fading && !fenceOn;
    if (show) {
      if (id === 'Tree' && twoYards.ragBall) pin.point.copy(twoYards.ragBall);
      else pin.point.fromArray(pin.spot.position);
      pin.point.project(camera);
      show = pin.point.z < 1 && Math.abs(pin.point.x) < 0.98 && Math.abs(pin.point.y) < 0.98;
      if (show) {
        const x = (pin.point.x * 0.5 + 0.5) * stage.clientWidth;
        const y = (-pin.point.y * 0.5 + 0.5) * stage.clientHeight;
        pin.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    }
    if (show !== pin.shown) {
      pin.shown = show;
      pin.el.classList.toggle('is-visible', show);
      if (show) burstPin(pin);
      else pin.el.classList.remove('is-labeled');
    }
  }
  updateFenceUi();
  const wantWide = !fading && !!shownWorld && (zoomedTo !== null || cameraTurned());
  if (wantWide !== wideShown) {
    wideShown = wantWide;
    wideButton.classList.toggle('is-visible', wantWide);
  }
}

document.addEventListener('fences:stopchange', event => {
  if (!active) return;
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

// Slow-device check: once everything is built and drawn, if the scene runs under ~8 frames a second
// for 5 seconds, the shell switches to pictures (the user can switch 3D back on).
// Not used with ?3d (forced). Frames are only counted while nothing else is going on.
const watch = { time: 0, frames: 0, done: false };
function watchFrameRate(rawDt) {
  if (watch.done || config.force3d || fading || buildingAhead || !shownWorld || document.hidden) return;
  watch.time += Math.min(rawDt, 0.5);
  watch.frames++;
  if (watch.time < 5) return;
  watch.done = true;
  if (watch.frames / watch.time < 8) ui.slow();
}

let active = false;
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  if (!active || document.hidden || !stageOnScreen || !shownWorld) return;
  watchFrameRate(rawDt);
  const time = clock.elapsedTime;
  if (shownWorld === 'prison') prison.update(dt);
  else twoYards.update(dt, time);
  positionCamera(dt, time);
  prison.followCamera(camera.position);
  renderer.render(scene, camera);
  updatePins();
}
frame();

// If the browser drops the GPU, the shell switches to pictures
canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); ui.fail('lost'); });

// ---------- On / off (called by the shell) ----------
// On: show the stop main.js is on and start building. Off: stop drawing and hide the scene.
export function setActive(on) {
  if (on === active) return;
  active = on;
  if (on) {
    clock.getDelta();
    watch.time = 0; watch.frames = 0; watch.done = false;
    currentStop = null;
    showWorld(null);
    const stop = Number(document.body.dataset.stop) || 1;
    goToStop(stop).then(() => buildAheadAfter(stop));
  } else {
    switchToken++;          // cancel a stop change that is still waiting
    currentStop = null;
    zoomedTo = null;
    hidePinLabels();
    showWorld(null);
    fading = false;
    fadeEl.classList.remove('is-on');
  }
}

// For checking from the console: FencesScene.timings
window.FencesScene = { timings, showTimings, goToStop, focusHotspot, goWide, setFenceView };
