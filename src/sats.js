// 軌道を回る物体。仕事ごとに、その仕事だと分かる形を一つずつ持たせる。
// どれも半径 1 くらいに収めて作り、大きさは scene.js が決める。
import * as THREE from 'three';

const box = (m, w, h, d, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
};
const cyl = (m, rt, rb, h, seg = 24, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  o.position.set(x, y, z);
  return o;
};
const torus = (m, r, tube, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 14, 48), m);
  o.position.set(x, y, z);
  return o;
};
const group = (...kids) => {
  const g = new THREE.Group();
  g.add(...kids);
  return g;
};

const BUILD = {
  // 計器: 会社の状態を一目で見る
  cockpit(m) {
    const face = cyl(m.paper, 0.8, 0.8, 0.1, 40);
    face.rotation.x = Math.PI / 2;
    const g = group(torus(m.chrome, 0.84, 0.12), face);
    for (const z of [0.08, -0.08]) {
      const needle = box(m.red, 0.09, 0.66, 0.04, 0, 0.26, z);
      const arm = group(needle);
      arm.rotation.z = z > 0 ? -0.7 : 0.7;
      const hub = cyl(m.ink, 0.11, 0.11, 0.06, 20, 0, 0, z);
      hub.rotation.x = Math.PI / 2;
      g.add(arm, hub);
      for (let i = -3; i <= 3; i++) {
        const a = (i / 3) * 1.9;
        const tick = box(m.ink, 0.04, 0.14, 0.02, Math.sin(a) * 0.62, Math.cos(a) * 0.62, z * 0.8);
        tick.rotation.z = -a;
        g.add(tick);
      }
    }
    return g;
  },
  // 辞典: 厚い本と、赤いしおり
  opdocs(m) {
    return group(
      box(m.ink, 1.2, 1.6, 0.06, 0, 0, 0.2),
      box(m.ink, 1.2, 1.6, 0.06, 0, 0, -0.2),
      box(m.ink, 0.06, 1.6, 0.46, -0.6, 0, 0),
      box(m.paper, 1.1, 1.5, 0.34, 0.03, 0, 0),
      box(m.red, 0.12, 0.5, 0.02, 0.2, -0.98, 0.05)
    );
  },
  // 企画書: ずれて重なった紙
  studio(m) {
    const a = box(m.ink, 1.5, 1.05, 0.05, -0.1, -0.1, -0.14);
    const b = box(m.cobalt, 1.5, 1.05, 0.05, 0, 0, 0);
    const c = group(box(m.paper, 1.5, 1.05, 0.05), box(m.red, 0.62, 0.12, 0.02, -0.3, 0.3, 0.035), box(m.ink, 1.1, 0.05, 0.02, -0.06, 0.05, 0.035), box(m.ink, 0.9, 0.05, 0.02, -0.16, -0.13, 0.035), box(m.ink, 1.0, 0.05, 0.02, -0.11, -0.31, 0.035));
    c.position.set(0.1, 0.1, 0.14);
    a.rotation.z = -0.1;
    c.rotation.z = 0.08;
    return group(a, b, c);
  },
  // 鍵
  keyless(m) {
    return group(torus(m.chrome, 0.42, 0.13, 0, 0.58, 0), cyl(m.chrome, 0.09, 0.09, 1.25, 16, 0, -0.42, 0), box(m.chrome, 0.3, 0.13, 0.1, 0.2, -0.9, 0), box(m.chrome, 0.22, 0.13, 0.1, 0.16, -0.62, 0), torus(m.red, 0.12, 0.05, 0, 0.58, 0));
  },
  // スクエアワン: 枠だけの立方体と、中の赤い 1 個
  corp(m) {
    const g = group(box(m.red, 0.5, 0.5, 0.5));
    const s = 0.65;
    const t = 0.07;
    for (const a of [-s, s]) {
      for (const b of [-s, s]) {
        g.add(box(m.ink, s * 2 + t, t, t, 0, a, b), box(m.ink, t, s * 2 + t, t, a, 0, b), box(m.ink, t, t, s * 2 + t, a, b, 0));
      }
    }
    return g;
  },
  // 映像: 再生ボタン
  movie(m) {
    const tri = cyl(m.red, 0.6, 0.6, 0.3, 3);
    tri.rotation.set(Math.PI / 2, -Math.PI / 2, 0);
    tri.position.x = 0.06;
    return group(torus(m.chrome, 0.92, 0.09), tri);
  },
  // 神託: まだ中身を見せない結晶
  shintaku(m) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), m.cobalt);
    gem.scale.y = 1.45;
    const halo = torus(m.ink, 0.95, 0.025);
    halo.rotation.x = 1.25;
    return group(gem, halo);
  },
  // ボディコーチ: ダンベル
  body(m) {
    const g = group(cyl(m.chrome, 0.09, 0.09, 1.7, 16));
    for (const s of [-1, 1]) g.add(cyl(m.red, 0.46, 0.46, 0.22, 28, 0, s * 0.52, 0), cyl(m.ink, 0.34, 0.34, 0.16, 28, 0, s * 0.73, 0));
    g.rotation.z = Math.PI / 2;
    return group(g);
  },
  // ジブンゴト: 自分の手で書く鉛筆
  jibungoto(m) {
    const g = group(cyl(m.cobalt, 0.2, 0.2, 1.2, 6, 0, 0.05, 0), cyl(m.chrome, 0.215, 0.215, 0.14, 16, 0, 0.72, 0), cyl(m.red, 0.2, 0.2, 0.2, 16, 0, 0.89, 0));
    const wood = cyl(m.paper, 0.2, 0.05, 0.36, 6, 0, -0.73, 0);
    const lead = cyl(m.ink, 0.05, 0.0, 0.12, 6, 0, -0.97, 0);
    g.add(wood, lead);
    g.rotation.z = -0.6;
    return group(g);
  },
  // アカデミー: 角帽
  academy(m) {
    const board = box(m.ink, 1.5, 0.07, 1.5, 0, 0.2, 0);
    board.rotation.y = Math.PI / 4;
    return group(board, cyl(m.ink, 0.5, 0.56, 0.42, 28, 0, -0.03, 0), cyl(m.red, 0.09, 0.09, 0.06, 16, 0, 0.26, 0), box(m.red, 0.04, 0.62, 0.04, 0.78, -0.1, 0), box(m.red, 0.1, 0.16, 0.1, 0.78, -0.46, 0));
  },
};

export function makeSat(id, mats) {
  const build = BUILD[id];
  if (build) return build(mats);
  return new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), mats.chrome);
}
