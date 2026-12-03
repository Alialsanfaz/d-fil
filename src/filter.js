import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOGO_PATHS, LOGO_W, LOGO_H } from './logo-data.js';

// Proportions follow a heavy-duty radial-seal element: short and wide, with moulded black end caps
const H = 2.5;
const R = 1;
const R_INNER = 0.66;
const PLEATS = 64;
const WIRE_COLOR = 0xf1f1ec;

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// Expanded-metal lattice: strands in white, diamond openings in black
function meshMask(repeat) {
  const s = 128;
  return canvasTexture(s, s, (x) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, s, s);
    x.strokeStyle = '#fff';
    x.lineWidth = s * 0.15;
    x.beginPath();
    for (const o of [-s, 0, s]) {
      x.moveTo(o, s);
      x.lineTo(o + s, 0);
      x.moveTo(o, 0);
      x.lineTo(o + s, s);
    }
    x.stroke();
  }, repeat);
}

function logoDecal() {
  const s = 1024;
  const t = canvasTexture(s, s, (x) => {
    const w = s * 0.62;
    const k = w / LOGO_W;
    x.translate((s - w) / 2, (s - LOGO_H * k) / 2);
    x.scale(k, k);
    ['#f1f1ec', '#d4111d', '#f1b91a'].forEach((c, i) => {
      x.fillStyle = c;
      x.fill(new Path2D(LOGO_PATHS[i]));
    });
  });
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function pleatGeometry() {
  const n = PLEATS * 2;
  const pos = [];
  const shade = [];
  const pt = (i, y) => {
    const a = (i / n) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.965 : 0.79;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  const tone = (i) => (i % 2 === 0 ? 1 : 0.46);
  for (let i = 0; i < n; i++) {
    const a = pt(i, -H / 2);
    const b = pt(i + 1, -H / 2);
    const c = pt(i + 1, H / 2);
    const d = pt(i, H / 2);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const [s0, s1] = [tone(i), tone(i + 1)];
    shade.push(s0, s0, s0, s1, s1, s1, s1, s1, s1, s0, s0, s0, s1, s1, s1, s0, s0, s0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  g.computeVertexNormals();
  return g;
}

function lathe(points) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 96);
}

// Closed end: a dished cap with moulded lugs around the rim
function topCapGeometry() {
  const y = H / 2;
  const cap = lathe([
    [0, y + 0.06], [0.82, y + 0.06], [0.86, y + 0.02], [0.92, y + 0.02], [0.96, y + 0.09], [1.04, y + 0.09],
    [1.075, y + 0.06], [1.075, y - 0.13], [1.02, y - 0.13], [1.02, y - 0.02], [0, y - 0.02]
  ]);
  const lugs = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const lug = new THREE.BoxGeometry(0.2, 0.17, 0.05);
    lug.translate(0, y - 0.02, 1.085);
    lug.rotateY(a);
    lugs.push(lug.toNonIndexed());
  }
  return mergeGeometries([cap.toNonIndexed(), ...lugs]);
}

function bottomFlangeGeometry() {
  const y = -H / 2;
  return lathe([
    [R_INNER - 0.02, y + 0.02], [R_INNER - 0.02, y - 0.1], [R_INNER + 0.04, y - 0.16], [0.86, y - 0.16], [0.9, y - 0.1],
    [1.075, y - 0.1], [1.1, y - 0.07], [1.1, y + 0.1], [1.02, y + 0.12], [1.02, y + 0.02], [R_INNER - 0.02, y + 0.02]
  ]);
}

// Line drawing of each part; these are what the visitor sees before the filter is built
function wireFrom(rings, spokes, ys) {
  const pts = [];
  const seg = 72;
  for (const [r, y] of rings) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      const a1 = ((i + 1) / seg) * Math.PI * 2;
      pts.push(Math.sin(a0) * r, y, Math.cos(a0) * r, Math.sin(a1) * r, y, Math.cos(a1) * r);
    }
  }
  for (let i = 0; i < spokes.count; i++) {
    const a = (i / spokes.count) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    if (spokes.axial) pts.push(s * spokes.r, ys[0], c * spokes.r, s * spokes.r, ys[1], c * spokes.r);
    else pts.push(s * spokes.r0, ys[0], c * spokes.r0, s * spokes.r1, ys[0], c * spokes.r1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: WIRE_COLOR, transparent: true, opacity: 0.72, depthWrite: false }));
}

function stackedRings(r, count) {
  return Array.from({ length: count }, (_, i) => [r, -H / 2 + (H * i) / (count - 1)]);
}

export function buildFilter(coarse) {
  const black = () => new THREE.MeshStandardMaterial({ color: 0x141415, metalness: 0.1, roughness: 0.46, transparent: true, side: THREE.DoubleSide });
  const metal = (mask) => new THREE.MeshStandardMaterial({ color: 0x9c9fa2, metalness: 0.85, roughness: 0.42, alphaMap: mask, transparent: true, side: THREE.DoubleSide });

  const defs = [
    {
      name: 'flange',
      offset: -0.8,
      meshes: [new THREE.Mesh(bottomFlangeGeometry(), black())],
      wire: wireFrom([[R_INNER, -H / 2 - 0.1], [0.88, -H / 2 - 0.16], [1.1, -H / 2 - 0.08], [1.1, -H / 2 + 0.1]], { count: 24, r0: R_INNER, r1: 1.1 }, [-H / 2 - 0.1])
    },
    {
      name: 'inner',
      offset: -0.4,
      meshes: [new THREE.Mesh(new THREE.CylinderGeometry(R_INNER, R_INNER, H, 72, 1, true), metal(meshMask([26, 18])))],
      wire: wireFrom(stackedRings(R_INNER, 5), { count: 16, axial: true, r: R_INNER }, [-H / 2, H / 2])
    },
    {
      name: 'media',
      offset: 0,
      meshes: [new THREE.Mesh(pleatGeometry(), new THREE.MeshStandardMaterial({ color: 0xe9e1cb, roughness: 0.8, vertexColors: true, transparent: true, side: THREE.DoubleSide }))],
      wire: wireFrom(stackedRings(0.96, 3), { count: PLEATS, axial: true, r: 0.96 }, [-H / 2, H / 2])
    },
    {
      name: 'mesh',
      offset: 0.4,
      meshes: [new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true), metal(meshMask(coarse ? [26, 14] : [38, 20])))],
      wire: wireFrom(stackedRings(R, 7), { count: 28, axial: true, r: R }, [-H / 2, H / 2])
    },
    {
      name: 'cap',
      offset: 0.8,
      meshes: [
        new THREE.Mesh(topCapGeometry(), black()),
        new THREE.Mesh(new THREE.CircleGeometry(0.82, 64).rotateX(-Math.PI / 2).translate(0, H / 2 + 0.064, 0), new THREE.MeshBasicMaterial({ map: logoDecal(), transparent: true, depthWrite: false }))
      ],
      wire: wireFrom([[0.82, H / 2 + 0.06], [1.04, H / 2 + 0.09], [1.075, H / 2 - 0.13], [0.3, H / 2 + 0.06]], { count: 24, r0: 0.3, r1: 1.04 }, [H / 2 + 0.06])
    }
  ];

  const root = new THREE.Group();
  const parts = defs.map((d) => {
    const group = new THREE.Group();
    group.add(...d.meshes, d.wire);
    root.add(group);
    return { ...d, group, solid: 0 };
  });

  return {
    root,
    parts,
    // solid: 0 draws the part as lines, 1 as the finished part
    apply(fade = 1) {
      for (const p of parts) {
        for (const m of p.meshes) {
          m.visible = p.solid > 0.004;
          m.material.opacity = p.solid;
          if (m.material.isMeshStandardMaterial) m.material.depthWrite = p.solid > 0.5;
        }
        p.wire.material.opacity = (0.72 * (1 - p.solid) + 0.05 * p.solid) * fade;
      }
    }
  };
}
