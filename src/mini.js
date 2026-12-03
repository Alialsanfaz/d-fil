import * as THREE from 'three';
import { buildFilter } from './filter.js';
import { studio } from './studio.js';

const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

// The finished filter at the centre of the "where our filters work" hub.
// It turns with the scroll and drifts slowly while on screen.
export function createMini(canvas, { still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));

  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 7, 6);
  scene.add(key);
  const rim = new THREE.PointLight(0xf1b91a, 18, 12);
  rim.position.set(-3, -1, -2);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0, 9.4);

  const filter = buildFilter(innerWidth <= 760);
  for (const p of filter.parts) {
    p.solid = 1;
    p.group.position.y = 0;
  }
  filter.apply(1);
  const pose = new THREE.Group();
  pose.add(filter.root);
  pose.rotation.x = 0.4;
  scene.add(pose);

  let progress = 0;
  let spin = -0.6;
  let time = 0;
  let last = 0;
  let frame = 0;
  let active = false;

  function resize() {
    const w = canvas.clientWidth || 300;
    const h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function draw(dt) {
    time += dt;
    spin = damp(spin, -0.6 + progress * 2.6, 4, dt);
    pose.rotation.y = spin + (still ? 0 : Math.sin(time * 0.5) * 0.08);
    pose.position.y = still ? 0 : Math.sin(time * 0.8) * 0.06;
    renderer.render(scene, camera);
  }

  function tick(now) {
    frame = active ? requestAnimationFrame(tick) : 0;
    draw(Math.min(0.05, (now - last) / 1000 || 0.016));
    last = now;
  }

  resize();
  renderer.compile(scene, camera);
  draw(0);
  return {
    resize() {
      resize();
      draw(0);
    },
    setProgress(p) {
      progress = p;
      if (still) draw(0);
    },
    setActive(on) {
      if (still) return;
      active = on;
      if (on && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
  };
}
