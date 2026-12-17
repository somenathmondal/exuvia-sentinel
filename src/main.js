import './styles.css';
import * as THREE from 'three';
import { createEnvironment, TOD_PRESETS } from './scene/environment.js';
import { createSentinel, SPECIMENS } from './scene/sentinel.js';
import { createOpticalScan } from './scene/opticalScan.js';
import { createLiquidGlassWeather } from './overlay/liquidGlassWeather.js';

// ============================================================================
// 1. RENDERER, SCENE & CAMERA SETUP
// ============================================================================
const sceneCanvas = document.getElementById('scene-3d');
const weatherCanvas = document.getElementById('glass-weather');

const renderer = new THREE.WebGLRenderer({
  canvas: sceneCanvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 60);

// ============================================================================
// 2. SUBSYSTEMS
// ============================================================================
const env = createEnvironment(scene, renderer);
const sentinel = createSentinel(scene);
const opticalScan = createOpticalScan(scene);
const glassWeather = createLiquidGlassWeather(weatherCanvas);

// ============================================================================
// 3. CAMERA FRAMING & PORTRAIT <-> FULL FIGURE TRANSITION (ZERO PER-FRAME GC)
// ============================================================================
let viewMode = 'portrait'; // 'portrait' | 'full'
let isMobile = window.innerWidth <= 680;

const camPosCurrent = new THREE.Vector3();
const camPosTarget = new THREE.Vector3();
const camLookCurrent = new THREE.Vector3();
const camLookTarget = new THREE.Vector3();
let camFovTarget = 34;

function computeCameraTargets() {
  isMobile = window.innerWidth <= 680;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);

  if (isMobile) {
    if (viewMode === 'portrait') {
      camFovTarget = 42;
      // Frame bust + kabuto crest cleanly in center gap between title and bottom specimen rail
      camPosTarget.set(0.0, 2.02, 2.98);
      camLookTarget.set(0.0, 1.98, 0.0);
    } else {
      camFovTarget = 44;
      camPosTarget.set(0.0, 1.38, 5.15);
      camLookTarget.set(0.0, 1.32, 0.0);
    }
  } else {
    // Desktop / Tablet wide framing: compose Sentinel in golden right-center column
    const offsetScale = THREE.MathUtils.clamp((aspect - 1.0) / 0.65, 0.25, 1.0);
    if (viewMode === 'portrait') {
      camFovTarget = 34;
      camPosTarget.set(-0.28 * offsetScale, 1.95, 2.18);
      camLookTarget.set(-0.32 * offsetScale, 1.82, 0.0);
    } else {
      camFovTarget = 34;
      camPosTarget.set(-0.46 * offsetScale, 1.34, 4.72);
      camLookTarget.set(-0.52 * offsetScale, 1.18, 0.0);
    }
  }
}

computeCameraTargets();
camPosCurrent.copy(camPosTarget);
camLookCurrent.copy(camLookTarget);
camera.fov = camFovTarget;
camera.position.copy(camPosCurrent);
camera.lookAt(camLookCurrent);
camera.updateProjectionMatrix();

// ============================================================================
// 4. POINTER TRACKING (SMOOTH DESKTOP GAZE + ORGANIC MOBILE/IDLE SWEEP)
// ============================================================================
const pointer = { x: 0, y: 0 };
let pointerActive = false;
let pointerIdleTimer = 0;

window.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType === 'touch') return;
    pointer.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointer.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    pointerActive = true;
    pointerIdleTimer = 0;
  },
  { passive: true }
);

window.addEventListener('pointerleave', () => {
  pointerActive = false;
});

// ============================================================================
// 5. DOM REFERENCES & INTERACTIVE CONTROLS
// ============================================================================
const todButtons = Array.from(document.querySelectorAll('[data-tod]'));
const weatherButtons = Array.from(document.querySelectorAll('[data-weather]'));
const cardButtons = Array.from(document.querySelectorAll('.specimen-card'));
const btnView = document.getElementById('btn-view');
const viewLabel = document.getElementById('view-label');
const viewArrow = document.getElementById('view-arrow');
const btnScan = document.getElementById('btn-scan');

const telSpecimen = document.getElementById('tel-specimen');
const telTod = document.getElementById('tel-tod');
const telOptic = document.getElementById('tel-optic');

function setTodUI(tod) {
  env.setTimeOfDay(tod);
  glassWeather.setTimeOfDay(tod);
  for (let i = 0; i < todButtons.length; i++) {
    const active = todButtons[i].dataset.tod === tod;
    todButtons[i].classList.toggle('active', active);
    todButtons[i].setAttribute('aria-pressed', String(active));
  }
  if (telTod && TOD_PRESETS[tod]) {
    telTod.textContent = TOD_PRESETS[tod].label;
  }
}

function setWeatherUI(mode) {
  glassWeather.setWeather(mode);
  sentinel.setWeatherWind(mode);
  for (let i = 0; i < weatherButtons.length; i++) {
    const active = weatherButtons[i].dataset.weather === mode;
    weatherButtons[i].classList.toggle('active', active);
    weatherButtons[i].setAttribute('aria-pressed', String(active));
  }
}

function setViewMode(mode) {
  viewMode = mode === 'full' ? 'full' : 'portrait';
  computeCameraTargets();
  const isFull = viewMode === 'full';
  btnView.classList.toggle('is-active', isFull);
  viewLabel.textContent = isFull ? 'Portrait' : 'Full Figure';
  viewArrow.textContent = isFull ? '↙' : '↗';
}

function setSpecimenUI(index) {
  const idx = Number(index);
  if (Number.isNaN(idx) || !SPECIMENS[idx]) return;
  sentinel.setSpecimen(idx);
  for (let i = 0; i < cardButtons.length; i++) {
    const isAct = i === idx;
    cardButtons[i].classList.toggle('active', isAct);
    cardButtons[i].setAttribute('aria-pressed', String(isAct));
    const statusEl = cardButtons[i].querySelector('.card-status');
    if (statusEl && !cardButtons[i].classList.contains('is-scanned')) {
      statusEl.textContent = isAct ? 'ACTIVE' : 'STANDBY';
    }
  }
  if (telSpecimen) {
    telSpecimen.textContent = SPECIMENS[idx].code;
  }
}

function triggerScanUI() {
  opticalScan.trigger();
}

// Button Listeners
for (const btn of todButtons) {
  btn.addEventListener('click', () => setTodUI(btn.dataset.tod));
}
for (const btn of weatherButtons) {
  btn.addEventListener('click', () => setWeatherUI(btn.dataset.weather));
}
for (const card of cardButtons) {
  card.addEventListener('click', () => setSpecimenUI(card.dataset.specimen));
}
btnView.addEventListener('click', () => {
  setViewMode(viewMode === 'portrait' ? 'full' : 'portrait');
});
btnScan.addEventListener('click', triggerScanUI);

// Keyboard Shortcuts (F = Full Figure, S = Optical Scan, 1/2/3 = Specimens)
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === 'f') {
    setViewMode(viewMode === 'portrait' ? 'full' : 'portrait');
  } else if (key === 's') {
    triggerScanUI();
  } else if (key === '1' || key === '2' || key === '3') {
    setSpecimenUI(Number(key) - 1);
  }
});

// Resize Handler
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  computeCameraTargets();
  camera.updateProjectionMatrix();
  glassWeather.resize();
}
window.addEventListener('resize', onResize);

// ============================================================================
// 6. TELEMETRY & AUTOMATED VERIFICATION STATE
// ============================================================================
const exuviaState = {
  weather: 'rain',
  tod: 'night',
  view: 'portrait',
  scanning: false,
  specimen: 0,
  droplets: 0,
  calls: 0,
  tris: 0,
  fps: 60,
};
window.__EXUVIA_STATE__ = exuviaState;

// ============================================================================
// 7. MAIN ANIMATION LOOP (LOCKED 60 FPS, ZERO PER-FRAME ALLOCATIONS)
// ============================================================================
let lastTime = performance.now();
let elapsed = 0;
let lastScannedCard = -1;
let wasScanning = false;
let fpsAccum = 0;
let fpsFrames = 0;
const _parallaxPos = new THREE.Vector3();

function animate(now) {
  requestAnimationFrame(animate);

  const rawDt = (now - lastTime) * 0.001;
  lastTime = now;
  const dt = Math.min(rawDt, 0.05);
  elapsed += dt;

  // Smoothed FPS counter
  fpsAccum += rawDt;
  fpsFrames++;
  if (fpsAccum >= 0.4) {
    exuviaState.fps = Math.round(fpsFrames / fpsAccum);
    fpsAccum = 0;
    fpsFrames = 0;
  }

  // Return to gentle organic gaze sweep after 5s of pointer inactivity
  if (pointerActive) {
    pointerIdleTimer += dt;
    if (pointerIdleTimer > 5.0) {
      pointerActive = false;
    }
  }

  // 1. Update Environment & Time-of-Day lighting
  env.update(dt, elapsed);

  // 2. Smooth Damped Camera Transition (Portrait <-> Full Figure + Subtle Pointer Parallax)
  const ck = 1 - Math.exp(-4.6 * dt);
  camPosCurrent.lerp(camPosTarget, ck);
  camLookCurrent.lerp(camLookTarget, ck);

  const px = pointerActive ? pointer.x : Math.sin(elapsed * 0.35) * 0.25;
  const py = pointerActive ? pointer.y : Math.cos(elapsed * 0.28) * 0.15;
  const parallaxAmt = viewMode === 'portrait' ? 0.075 : 0.13;

  _parallaxPos.set(
    camPosCurrent.x + px * parallaxAmt,
    camPosCurrent.y + py * parallaxAmt * 0.55 + Math.sin(elapsed * 0.9) * 0.008,
    camPosCurrent.z
  );
  camera.position.copy(_parallaxPos);
  camera.lookAt(camLookCurrent);

  if (Math.abs(camera.fov - camFovTarget) > 0.02) {
    camera.fov += (camFovTarget - camera.fov) * ck;
    camera.updateProjectionMatrix();
  }

  // 3. Update Optical Laser Scan Projection (reads world visor pos & sweeps across DOM cards)
  const scanState = opticalScan.update(
    dt,
    elapsed,
    camera,
    sentinel,
    cardButtons,
    window.innerWidth,
    window.innerHeight,
    true
  );

  // Update DOM card scan highlight only when index changes (zero unnecessary DOM writes)
  if (scanState.activeCardIndex !== lastScannedCard || scanState.active !== wasScanning) {
    lastScannedCard = scanState.activeCardIndex;
    wasScanning = scanState.active;
    btnScan.classList.toggle('is-scanning', scanState.active);
    if (telOptic) {
      telOptic.textContent = scanState.active ? 'SCANNING' : 'TRACKING';
    }
    const activeSpecimen = sentinel.getSpecimenIndex();
    for (let i = 0; i < cardButtons.length; i++) {
      const scanned = scanState.active && i === scanState.activeCardIndex;
      cardButtons[i].classList.toggle('is-scanned', scanned);
      const statusEl = cardButtons[i].querySelector('.card-status');
      if (statusEl) {
        statusEl.textContent = scanned ? 'SCANNED' : i === activeSpecimen ? 'ACTIVE' : 'STANDBY';
      }
    }
  }

  // 4. Update Sentinel Sculpted Automaton (Gaze, Breathing, Cloak Sway, Specimen Finish)
  sentinel.update(dt, elapsed, pointer, pointerActive, env.getVisorBoost(), scanState);

  // 5. Render 3D Scene
  renderer.render(scene, camera);

  // 6. Update & Render Synchronized 2D Rain-on-Liquid-Glass UI Overlay
  glassWeather.update(dt, elapsed, scanState);

  // 7. Update Verification State
  exuviaState.weather = glassWeather.getWeather();
  exuviaState.tod = env.getTimeOfDay();
  exuviaState.view = viewMode;
  exuviaState.scanning = scanState.active;
  exuviaState.specimen = sentinel.getSpecimenIndex();
  exuviaState.droplets = glassWeather.getActiveDropletCount();
  exuviaState.calls = renderer.info.render.calls;
  exuviaState.tris = renderer.info.render.triangles;
}

// About Dev menu tap toggle (clean toggle on touch, zero sticky focus/hover!)
const devMenuWrap = document.getElementById('dev-menu-wrap');
const devBadgeBtn = document.getElementById('dev-badge-btn');
if (devMenuWrap && devBadgeBtn) {
  const closeDevMenu = () => {
    devMenuWrap.classList.remove('open');
    devBadgeBtn.setAttribute('aria-expanded', 'false');
    devBadgeBtn.blur();
  };
  devBadgeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const isOpen = devMenuWrap.classList.toggle('open');
    devBadgeBtn.setAttribute('aria-expanded', String(isOpen));
    if (!isOpen) devBadgeBtn.blur();
  });
  document.addEventListener('pointerdown', (e) => {
    if (devMenuWrap.classList.contains('open') && !devMenuWrap.contains(e.target)) {
      closeDevMenu();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && devMenuWrap.classList.contains('open')) closeDevMenu();
  });
}

requestAnimationFrame(animate);
