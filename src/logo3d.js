import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { LOGO_PATHS, LOGO_W, LOGO_H } from './logo-data.js';
import { studio } from './studio.js';

const COLORS = [0xf1f1ec, 0xd4111d, 0xf1b91a];
const DEPTH = 30;
const LINE = 0xe8e4da;
// Timeline in seconds: the letters' own edges are drawn left→right, with two soft points riding
// the top and bottom of the letters; from the last letter they run back right→left laying down colour.
const OUT = [0, 1.7];
const BACK = [1.95, 1.5];
const FADE = 0.5;
const DONE = BACK[0] + BACK[1] + FADE;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const phase = (t, [start, length]) => clamp01((t - start) / length);
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

function shapesOf(d) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`;
  return new SVGLoader().parse(svg).paths.flatMap((p) => SVGLoader.createShapes(p));
}

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export function createLogo(canvas, { still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.7;
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(-200, 300, 900);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(24, 2.5, 10, 6000);

  // The letters' edges show left of wireEdge; the colour shows right of fillEdge
  const wireEdge = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const fillEdge = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  const wireMat = new THREE.LineBasicMaterial({ color: LINE, transparent: true, clippingPlanes: [wireEdge] });
  const root = new THREE.Group();
  // Every point on the letters' front contours, in the logo's own coordinates, for the tracing points
  const contour = [];
  LOGO_PATHS.forEach((d, i) => {
    const shapes = shapesOf(d);
    const color = new THREE.Color(COLORS[i]);
    const face = new THREE.MeshStandardMaterial({ color, metalness: 0.18, roughness: 0.4, clippingPlanes: [fillEdge] });
    const side = new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(0.42), metalness: 0.5, roughness: 0.4, clippingPlanes: [fillEdge] });
    const mesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shapes, { depth: DEPTH, curveSegments: 10, bevelEnabled: true, bevelSize: 1.4, bevelThickness: 2, bevelSegments: 2 }),
      [face, side]
    );
    mesh.position.set(-LOGO_W / 2, -LOGO_H / 2, -DEPTH / 2);
    const plain = new THREE.ExtrudeGeometry(shapes, { depth: DEPTH, curveSegments: 10, bevelEnabled: false });
    const wire = new THREE.LineSegments(new THREE.EdgesGeometry(plain, 28), wireMat);
    wire.position.copy(mesh.position);
    root.add(mesh, wire);
    for (const shape of shapes) {
      for (const loop of [shape.getSpacedPoints(400), ...shape.holes.map((h) => h.getSpacedPoints(120))]) {
        for (const p of loop) contour.push([p.x - LOGO_W / 2, p.y - LOGO_H / 2]);
      }
    }
  });

  // Two soft points that ride the top and bottom edges of whatever letter the drawing has reached
  const tipMat = new THREE.PointsMaterial({ color: LINE, map: dotTexture(), size: 8, sizeAttenuation: false, transparent: true, depthWrite: false });
  const tipGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const tips = new THREE.Points(tipGeo, tipMat);
  root.add(tips);

  root.scale.y = -1; // SVG's y axis points down
  scene.add(root);

  const minX = -LOGO_W / 2;
  const maxX = LOGO_W / 2;
  const band = LOGO_W * 0.012;
  let topY = 0;
  let bottomY = 0;

  // Highest and lowest point of the letters at this x; keeps the last values across gaps between letters
  function edgesAt(x) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const [px, py] of contour) {
      if (Math.abs(px - x) > band) continue;
      if (py < lo) lo = py;
      if (py > hi) hi = py;
    }
    return lo === Infinity ? null : [lo, hi];
  }

  function resize() {
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 240;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const distance = (LOGO_W * 0.62) / (Math.tan(THREE.MathUtils.degToRad(12)) * camera.aspect);
    camera.position.set(0, 0, distance);
    camera.updateProjectionMatrix();
  }

  let since = still ? DONE : 0;
  let last = 0;
  let frame = 0;
  let active = false;

  function draw(dt = 1) {
    const goingBack = since >= BACK[0];
    const k = goingBack ? 1 - easeInOut(phase(since, BACK)) : easeInOut(phase(since, OUT));
    const x = minX + (maxX - minX) * k;

    wireEdge.constant = x;
    fillEdge.constant = goingBack ? -x : -LOGO_W * 2;

    const edges = edgesAt(x);
    if (edges) {
      topY = damp(topY, edges[0], 30, dt);
      bottomY = damp(bottomY, edges[1], 30, dt);
    }
    const pos = tipGeo.attributes.position;
    pos.setXYZ(0, x, topY, DEPTH / 2 + 3);
    pos.setXYZ(1, x, bottomY, DEPTH / 2 + 3);
    pos.needsUpdate = true;

    // Kept faint on purpose: the drawing should whisper, the colours should land
    const fade = clamp01((since - BACK[0] - BACK[1]) / FADE);
    tipMat.opacity = 0.75 * clamp01(since / 0.2) * (1 - fade);
    wireMat.opacity = 0.5 * (1 - fade);
    renderer.render(scene, camera);
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    since += dt;
    last = now;
    draw(dt);
    // Once finished the picture never changes, so stop asking for frames
    frame = active && since < DONE ? requestAnimationFrame(tick) : 0;
  }

  resize();
  renderer.compile(scene, camera);
  return {
    resize() {
      resize();
      draw();
    },
    setActive(on) {
      if (still) {
        if (on) draw();
        return;
      }
      // Every return to the logo draws it again
      if (on && !active) {
        since = 0;
        draw();
      }
      active = on;
      if (on && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
  };
}
