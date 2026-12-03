import * as THREE from 'three';

// Neutral softbox room used as the reflection map for both 3D canvases
export function studio(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x0a0a0a);
  const panel = (w, h, power, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(10, 4, 7, [0, 8, 4]);
  panel(3, 9, 4, [9, 1, 5]);
  panel(2, 9, 2, [-9, 0, 3]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.05).texture;
  pmrem.dispose();
  return tex;
}
