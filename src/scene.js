import * as THREE from 'three';
import { buildFilter } from './filter.js';
import { studio } from './studio.js';
import { createLogo } from './logo3d.js';
import { createMini } from './mini.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (t) => t * t * (3 - 2 * t);
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

// Which parts stay solid while each reason in the "why" list is active: flange, inner, media, mesh, cap
const FOCUS = [
  { solid: [0, 0, 1, 0, 0], rotX: 0.34, rotY: 0.5 }, // efficiency: the pleats
  { solid: [1, 0, 0, 1, 1], rotX: 0.34, rotY: 1.6 }, // durability: the shell
  { solid: [1, 0, 0, 0, 0], rotX: 2.5, rotY: 2.4 }, // fit: the sealing end
  { solid: [1, 1, 1, 1, 1], rotX: 0.4, rotY: 0.1 } // standards: the whole element
];

function floorLines() {
  const pts = [];
  for (let i = -6; i <= 6; i++) {
    pts.push(i * 2.4 - 6, 0, -24, i * 2.4 + 6, 0, 14);
    pts.push(-30, 0, i * 3.4, 30, 0, i * 3.4 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xf1f1ec, transparent: true, opacity: 0.09 }));
}

function createScene(canvas, { still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.5 : 1.75));

  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 7, 6);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  camera.position.set(0, 0, 11);

  const pose = new THREE.Group();
  const filter = buildFilter(innerWidth <= 760);
  pose.add(filter.root);
  scene.add(pose);

  const floor = floorLines();
  floor.position.y = -2.4;
  scene.add(floor);

  const state = {
    build: still ? 1 : 0,
    buildS: still ? 1 : 0,
    focus: -1,
    pointer: [0, 0],
    pointerS: [0, 0],
    rotX: 0.42,
    rotY: 0,
    hidden: false,
    intro: still ? 1 : 0,
    introStarted: still
  };
  let placement = { x: 0, y: 0, scale: 1 };
  let phone = false;
  let frame = 0;
  let last = 0;

  function resize() {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const narrow = innerWidth <= 760;
    phone = narrow;
    placement = narrow ? { x: 0, y: 0, scale: 0.92 } : { x: -2.4 * Math.min(1, camera.aspect / 1.6), y: -0.05, scale: Math.min(1, camera.aspect * 0.62) };
    floor.visible = !narrow;
    invalidate();
  }

  function targets() {
    const f = FOCUS[state.focus];
    const b = state.buildS;
    return {
      solid: filter.parts.map((_, i) => (f ? f.solid[i] : smooth(clamp01(b * 5.6 - i * 1.15)))),
      offset: filter.parts.map((p, i) => p.offset * (f ? 0 : 1 - smooth(clamp01(b * 5.6 - i * 1.15)))),
      rotX: f ? f.rotX : 0.42 - b * 0.08,
      rotY: f ? f.rotY : -0.3 + b * 0.4
    };
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (state.hidden) return;

    state.buildS = damp(state.buildS, state.build, 8, dt);
    state.pointerS = state.pointerS.map((v, i) => damp(v, state.pointer[i], 4, dt));
    if (state.introStarted) state.intro = Math.min(1, state.intro + dt / 1.5);
    const k = 1 - (1 - state.intro) ** 3;
    const t = targets();
    let moving = state.intro < 1 || Math.abs(state.build - state.buildS) > 0.0006 || state.pointerS.some((v, i) => Math.abs(v - state.pointer[i]) > 0.002);

    filter.parts.forEach((p, i) => {
      p.solid = damp(p.solid, t.solid[i], 7, dt);
      const y = t.offset[i] + p.offset * 2.4 * (1 - k);
      p.group.position.y = damp(p.group.position.y, y, 7, dt);
      if (Math.abs(p.solid - t.solid[i]) > 0.003 || Math.abs(p.group.position.y - y) > 0.002) moving = true;
    });
    state.rotX = damp(state.rotX, t.rotX, 5, dt);
    state.rotY = damp(state.rotY, t.rotY, 5, dt);
    if (Math.abs(state.rotX - t.rotX) > 0.002 || Math.abs(state.rotY - t.rotY) > 0.002) moving = true;

    filter.apply(k);
    // On a phone the filter starts above the headline and settles at screen centre
    const settle = smooth(clamp01(state.buildS * 2.4));
    const y = phone ? 1.48 * (1 - settle) : placement.y;
    pose.position.set(placement.x, y, 0);
    pose.scale.setScalar(phone ? 0.43 + 0.45 * settle : placement.scale);
    pose.rotation.set(state.rotX + state.pointerS[1] * 0.06, state.rotY + state.pointerS[0] * 0.12, 0);
    renderer.render(scene, camera);

    if (moving) invalidate();
  }

  // Frames are drawn only while something is moving, so an idle page costs no GPU time
  function invalidate() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  resize();
  // Start already at the pose for the current scroll position instead of easing into it
  const start = targets();
  filter.parts.forEach((p, i) => {
    p.solid = start.solid[i];
    p.group.position.y = start.offset[i];
  });
  state.rotX = start.rotX;
  state.rotY = start.rotY;
  invalidate();

  return {
    resize,
    intro() {
      state.introStarted = true;
      invalidate();
    },
    setBuild(v) {
      if (still) return;
      state.build = v;
      invalidate();
    },
    setFocus(i) {
      state.focus = i;
      invalidate();
    },
    setPointer(x, y) {
      if (still) return;
      state.pointer = [x, y];
      invalidate();
    },
    setHidden(v) {
      if (v === state.hidden) return;
      state.hidden = v;
      canvas.style.visibility = v ? 'hidden' : '';
      if (!v) invalidate();
    }
  };
}

window.DFIL_createScene = createScene;
window.DFIL_createLogo = createLogo;
window.DFIL_createMini = createMini;
