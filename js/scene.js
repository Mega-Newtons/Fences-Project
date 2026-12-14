// Fences · scene.js
// The shell around the 3D scene. It is small on purpose and loads first:
//   - the loading bar (fence boards filling in)
//   - the "Skip 3D" / "Show 3D" button
//   - one still picture per stop, shown when 3D is off
//   - the automatic fallback to pictures (no WebGL, software rendering, GPU lost, too slow)
// The 3D itself lives in scene3d.js and is only downloaded and built when 3D is on.
//
// URL options:  ?3d  force 3D (skip the slow-device checks)   ?skip3d  start with pictures
//               ?debug  show build timings in the scene

const stage = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const content = window.FENCES_CONTENT;

const STORE_KEY = 'fences-3d';              // localStorage: 'off' = the user chose to skip 3D
const AUTO_KEY = 'fences-3d-auto';          // sessionStorage: 'off' = 3D was too slow in this tab

// Safe storage access (private mode / blocked storage must not break the page)
function store(area, key, value) {
  try {
    if (value === undefined) return window[area].getItem(key);
    if (value === null) window[area].removeItem(key); else window[area].setItem(key, value);
  } catch (error) { /* storage unavailable: choices just won't be remembered */ }
  return null;
}

const config = window.FencesConfig = { force3d: params.has('3d') };

// ---------- Loading bar ----------
// A row of fence boards that rise as the scene builds.
const BOARD_COUNT = 24;
const loaderEl = document.createElement('div');
loaderEl.className = 'loader';
loaderEl.setAttribute('role', 'progressbar');
loaderEl.setAttribute('aria-label', 'Building the 3D scene');
loaderEl.setAttribute('aria-valuemin', '0');
loaderEl.setAttribute('aria-valuemax', '100');
loaderEl.innerHTML =
  '<div class="loader-yard"><span class="loader-rail is-top"></span><span class="loader-rail is-bottom"></span>' +
  '<div class="loader-boards">' + '<span class="loader-board"></span>'.repeat(BOARD_COUNT) + '</div></div>' +
  '<p class="loader-text">Building the scene…</p>';
const boardEls = Array.from(loaderEl.querySelectorAll('.loader-board'));
let loaderFraction = -1;

const loader = {
  show() { this.set(0.02, true); loaderEl.classList.add('is-on'); },
  hide() { loaderEl.classList.remove('is-on'); },
  // fraction 0..1; board i is as tall as the progress has reached it
  set(fraction, force) {
    const f = Math.max(0, Math.min(1, fraction));
    if (!force && f <= loaderFraction + 0.004 && f < 1) return;
    loaderFraction = f;
    boardEls.forEach((el, i) => {
      el.style.transform = 'scaleY(' + Math.max(0, Math.min(1, f * BOARD_COUNT - i)).toFixed(2) + ')';
    });
    loaderEl.setAttribute('aria-valuenow', String(Math.round(f * 100)));
  }
};

// ---------- Pictures ----------
const stillEl = document.createElement('img');
stillEl.className = 'stage-still';
stillEl.hidden = true;
stillEl.addEventListener('error', () => { stillEl.hidden = true; });   // no picture: the plain placeholder shows through
stillEl.addEventListener('load', () => { if (picturesOn) stillEl.hidden = false; });

// The old picture stays up until the new one has loaded, so changing stops never flashes
function showStill(stop) {
  const info = content.stops[stop - 1];
  const src = 'images/stop-' + stop + '.jpg';
  stillEl.alt = info ? 'Picture of the scene: ' + info.scene : '';
  if (!stillEl.src.endsWith(src)) stillEl.src = src;
  else if (stillEl.complete && stillEl.naturalWidth) stillEl.hidden = false;
}

// ---------- Buttons and notice ----------
const skipButton = document.createElement('button');
skipButton.type = 'button';
skipButton.className = 'skip3d';

const noticeEl = document.createElement('p');
noticeEl.className = 'stage-notice';
noticeEl.setAttribute('role', 'status');
noticeEl.hidden = true;

stage.append(stillEl, loaderEl, noticeEl, skipButton);

// ---------- State ----------
let scene3d = null;          // the loaded scene3d.js module
let picturesOn = false;      // true = pictures instead of 3D
let enabling = false;        // 3D is loading
let loadFailed = false;      // the last attempt to load scene3d.js threw
let currentStop = Number(document.body.dataset.stop) || 1;

function setPictures(on, notice) {
  picturesOn = on;
  stage.classList.toggle('no-3d', on);
  document.body.classList.toggle('no-3d', on);
  if (on) showStill(currentStop); else stillEl.hidden = true;
  noticeEl.textContent = notice || '';
  noticeEl.hidden = !notice;
  skipButton.textContent = on ? 'Show 3D' : 'Skip 3D';
  skipButton.setAttribute('aria-label', on ? 'Show the 3D scene' : 'Skip the 3D scene and show pictures');
}

// Switch to pictures. `notice` explains why when it was not the user's choice.
function fallBack(notice, remember) {
  if (scene3d) scene3d.setActive(false);
  loader.hide();
  enabling = false;
  setPictures(true, notice);
  if (remember) store('sessionStorage', AUTO_KEY, 'off');
}

async function enable3D() {
  if (enabling) return;
  enabling = true;
  setPictures(false);
  loader.show();
  try {
    if (!scene3d) scene3d = await import('./scene3d.js' + (config.force3d ? '?force' : ''));
    loadFailed = false;
    if (!picturesOn) scene3d.setActive(true);
  } catch (error) {
    console.warn('[scene] 3D is not available:', error);
    loadFailed = true;
    fallBack('3D is not available on this device, so pictures are shown instead.');
  }
  enabling = false;
}

// What scene3d.js calls
window.FencesUI = {
  loader: loader,
  // 3D runs too slowly: pictures for the rest of this tab session
  slow() { fallBack('The 3D scene was running slowly, so pictures are shown instead. Tap Show 3D to try it again.', true); },
  // The graphics card was taken away (driver reset, too many tabs...)
  fail() { fallBack('The 3D scene stopped working, so pictures are shown instead. Tap Show 3D to try again.'); }
};

skipButton.addEventListener('click', event => {
  if (picturesOn) {
    // Show 3D: the user asked for it, so skip the slow-device checks too
    store('localStorage', STORE_KEY, null);
    store('sessionStorage', AUTO_KEY, null);
    config.force3d = true;
    if (loadFailed) scene3d = null;      // a failed load is cached by the browser: ask for a fresh copy
    enable3D();
  } else {
    store('localStorage', STORE_KEY, 'off');
    fallBack('');
  }
  if (event.detail > 0) skipButton.blur();   // keep Space = Next after a tap
});

document.addEventListener('fences:stopchange', event => {
  currentStop = event.detail.stop;
  if (picturesOn) showStill(currentStop);
});

// ---------- Start ----------
const savedOff = store('localStorage', STORE_KEY) === 'off';
const autoOff = store('sessionStorage', AUTO_KEY) === 'off' && !config.force3d;
if (params.has('skip3d') || savedOff) {
  setPictures(true);
} else if (autoOff) {
  setPictures(true, 'The 3D scene was running slowly, so pictures are shown instead. Tap Show 3D to try it again.');
} else {
  enable3D();
}
