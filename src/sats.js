// 軌道を回る物体。仕事ごとに、その仕事だと分かる形を一つずつ持たせる。
// 作りは彫金の小物: 磨いた銀と梨地の銀が主役。黒の七宝と象牙色の面を添え、赤は一つの物体に一か所だけ。角はすべて丸める。
// どれも半径 1 くらいに収めて作り、大きさと向きは scene.js が決める。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const HALF = Math.PI / 2;
const mesh = (g, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  return o;
};
const rbox = (m, w, h, d, r = 0.03, x = 0, y = 0, z = 0) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
const cyl = (m, rt, rb, h, seg = 32, x = 0, y = 0, z = 0) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
const torus = (m, r, tube, x = 0, y = 0, z = 0) => mesh(new THREE.TorusGeometry(r, tube, 16, 64), m, x, y, z);
const ball = (m, r, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 28, 18), m, x, y, z);
// a turned (lathe) part; drawn on both sides so the winding of the profile never hides it
const both = (m) => (m.userData.both ||= Object.assign(m.clone(), { side: THREE.DoubleSide }));
const lathe = (m, pts, seg = 56) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), both(m));
const faceZ = (o) => { o.rotation.x = HALF; return o; }; // turn a part made around Y to face the viewer
const group = (...kids) => {
  const g = new THREE.Group();
  if (kids.length) g.add(...kids);
  return g;
};
const tube = (m, pts, r) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 32, r, 10), m);

const BUILD = {
  // 計器: 懐中時計のような縁、象牙の文字盤、赤い針
  cockpit(m) {
    const g = group(
      faceZ(lathe(m.chrome, [[0.72, -0.14], [0.9, -0.14], [0.97, -0.07], [0.97, 0.07], [0.9, 0.14], [0.72, 0.14], [0.7, 0.1], [0.7, -0.1], [0.72, -0.14]])),
      faceZ(cyl(m.paper, 0.71, 0.71, 0.13, 56)),
      cyl(m.chrome, 0.08, 0.08, 0.16, 20, 0, 1.03, 0),
      cyl(m.chrome, 0.15, 0.15, 0.11, 24, 0, 1.15, 0)
    );
    for (const s of [1, -1]) {
      const z = s * 0.068;
      for (let i = -4; i <= 4; i++) {
        const a = (i / 4) * 2.1;
        const major = i % 2 === 0;
        const t = rbox(m.ink, major ? 0.05 : 0.028, major ? 0.17 : 0.1, 0.012, 0.004, Math.sin(a) * 0.56 * s, Math.cos(a) * 0.56, z);
        t.rotation.z = -a * s;
        g.add(t);
      }
      const arm = group(mesh(new THREE.ConeGeometry(0.05, 0.58, 14), m.red, 0, 0.25, 0), cyl(m.red, 0.03, 0.03, 0.16, 10, 0, -0.1, 0));
      arm.position.z = z + s * 0.025;
      arm.rotation.z = -0.78 * s;
      g.add(arm, ball(m.chrome, 0.08, 0, 0, z + s * 0.02));
    }
    return g;
  },
  // 辞典: 黒い表紙、象牙の小口、背の金具、赤いしおり
  opdocs(m) {
    const spine = cyl(m.ink, 0.25, 0.25, 1.6, 28, -0.55, 0, 0);
    spine.scale.x = 0.42;
    const g = group(
      rbox(m.ink, 1.16, 1.6, 0.07, 0.03, 0.02, 0, 0.215),
      rbox(m.ink, 1.16, 1.6, 0.07, 0.03, 0.02, 0, -0.215),
      spine,
      rbox(m.paper, 1.06, 1.5, 0.37, 0.02, 0.05, 0, 0),
      rbox(m.red, 0.11, 0.6, 0.02, 0.008, 0.22, -1.0, 0.05),
      torus(m.chrome, 0.21, 0.035, 0.05, 0.28, 0.255),
      ball(m.red, 0.075, 0.05, 0.28, 0.25)
    );
    for (const y of [0.52, -0.52]) {
      const band = cyl(m.chrome, 0.262, 0.262, 0.06, 28, -0.55, y, 0);
      band.scale.x = 0.44;
      g.add(band);
    }
    return g;
  },
  // 企画書: ずれて重なった紙と、留め具
  studio(m) {
    const a = rbox(m.ink, 1.5, 1.05, 0.045, 0.02, -0.1, -0.1, -0.15);
    const b = rbox(m.satin, 1.5, 1.05, 0.045, 0.02, 0, 0, 0);
    const c = group(
      rbox(m.paper, 1.5, 1.05, 0.045, 0.02),
      rbox(m.red, 0.62, 0.13, 0.02, 0.008, -0.3, 0.3, 0.03),
      rbox(m.ink, 1.1, 0.045, 0.014, 0.004, -0.06, 0.06, 0.028),
      rbox(m.ink, 0.9, 0.045, 0.014, 0.004, -0.16, -0.12, 0.028),
      rbox(m.ink, 1.0, 0.045, 0.014, 0.004, -0.11, -0.3, 0.028)
    );
    c.position.set(0.1, 0.1, 0.15);
    a.rotation.z = -0.1;
    c.rotation.z = 0.08;
    const clip = torus(m.chrome, 0.1, 0.022, 0.62, 0.52, 0.19);
    clip.scale.y = 2.1;
    clip.rotation.z = 0.08;
    return group(a, b, c, clip);
  },
  // 鍵: 輪の中に赤い玉、軸に襟、歯は三つ
  keyless(m) {
    const g = group(
      torus(m.chrome, 0.4, 0.11, 0, 0.62, 0),
      cyl(m.chrome, 0.03, 0.03, 0.62, 12, 0, 0.62, 0),
      ball(m.red, 0.13, 0, 0.62, 0),
      cyl(m.chrome, 0.15, 0.15, 0.09, 24, 0, 0.14, 0),
      cyl(m.chrome, 0.12, 0.12, 0.05, 24, 0, 0.04, 0),
      cyl(m.chrome, 0.08, 0.08, 1.2, 20, 0, -0.5, 0),
      ball(m.chrome, 0.095, 0, -1.1, 0),
      rbox(m.chrome, 0.36, 0.12, 0.1, 0.025, 0.2, -0.94, 0),
      rbox(m.chrome, 0.24, 0.12, 0.1, 0.025, 0.15, -0.74, 0),
      rbox(m.chrome, 0.31, 0.12, 0.1, 0.025, 0.18, -0.54, 0)
    );
    const bar = cyl(m.chrome, 0.03, 0.03, 0.62, 12, 0, 0.62, 0);
    bar.rotation.z = HALF;
    g.add(bar);
    return g;
  },
  // スクエアワン: 金属の枠でできた立方体と、中の赤い 1 個
  corp(m) {
    const g = group(rbox(m.red, 0.54, 0.54, 0.54, 0.09));
    const s = 0.66;
    for (const a of [-s, s]) {
      for (const b of [-s, s]) {
        const ex = cyl(m.chrome, 0.045, 0.045, s * 2, 14, 0, a, b);
        ex.rotation.z = HALF;
        const ez = cyl(m.chrome, 0.045, 0.045, s * 2, 14, a, b, 0);
        ez.rotation.x = HALF;
        g.add(ex, cyl(m.chrome, 0.045, 0.045, s * 2, 14, a, 0, b), ez);
        for (const c of [-s, s]) g.add(ball(m.chrome, 0.085, a, b, c));
      }
    }
    return g;
  },
  // 映像: 金属の輪の中の、角の丸い再生ボタン
  movie(m) {
    const sh = new THREE.Shape();
    const R = 0.42;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      i ? sh.lineTo(Math.cos(a) * R, Math.sin(a) * R) : sh.moveTo(Math.cos(a) * R, Math.sin(a) * R);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.09, bevelSegments: 5 });
    geo.center();
    const ring = faceZ(lathe(m.chrome, [[0.84, -0.1], [0.95, -0.1], [1.0, -0.05], [1.0, 0.05], [0.95, 0.1], [0.84, 0.1], [0.8, 0.05], [0.8, -0.05], [0.84, -0.1]]));
    return group(ring, mesh(geo, m.red, 0.05, 0, 0), torus(m.ink, 0.7, 0.014));
  },
  // 神託: まだ中身を見せない、切子の石
  shintaku(m) {
    const gemMat = (m.cobalt.userData.gem ||= Object.assign(m.cobalt.clone(), { flatShading: true, side: THREE.DoubleSide, roughness: 0.12 }));
    const gem = mesh(new THREE.LatheGeometry([[0, -1.0], [0.72, 0.14], [0.47, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 8), gemMat);
    const girdle = torus(m.chrome, 0.74, 0.035, 0, 0.14, 0);
    girdle.rotation.x = HALF;
    const halo = torus(m.ink, 1.02, 0.018);
    halo.rotation.x = 1.2;
    const g = group(gem, girdle, halo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      g.add(ball(m.chrome, 0.06, Math.cos(a) * 0.74, 0.14, Math.sin(a) * 0.74));
    }
    return g;
  },
  // ボディコーチ: 黒い板のダンベル、両端に赤い玉
  body(m) {
    const g = group(cyl(m.chrome, 0.07, 0.07, 1.86, 20));
    for (const s of [-1, 1]) {
      const plate = lathe(m.ink, [[0.07, -0.1], [0.44, -0.1], [0.5, -0.04], [0.5, 0.04], [0.44, 0.1], [0.07, 0.1]]);
      plate.position.y = s * 0.52;
      const small = lathe(m.satin, [[0.07, -0.07], [0.3, -0.07], [0.35, -0.02], [0.35, 0.02], [0.3, 0.07], [0.07, 0.07]]);
      small.position.y = s * 0.7;
      g.add(plate, small, cyl(m.chrome, 0.13, 0.13, 0.1, 24, 0, s * 0.37, 0), ball(m.red, 0.1, 0, s * 0.93, 0));
    }
    g.rotation.z = HALF;
    return group(g);
  },
  // ジブンゴト: 自分の手で書く、銀の鉛筆
  jibungoto(m) {
    const bodyMat = (m.satin.userData.hex ||= Object.assign(m.satin.clone(), { flatShading: true }));
    const g = group(
      cyl(bodyMat, 0.2, 0.2, 1.15, 6, 0, 0.03, 0),
      cyl(m.chrome, 0.212, 0.212, 0.17, 24, 0, 0.69, 0),
      mesh(new THREE.CapsuleGeometry(0.19, 0.1, 6, 20), m.red, 0, 0.86, 0),
      cyl(m.paper, 0.2, 0.055, 0.36, 24, 0, -0.725, 0),
      cyl(m.ink, 0.055, 0.004, 0.13, 16, 0, -0.97, 0)
    );
    for (const y of [0.65, 0.73]) {
      const ridge = torus(m.chrome, 0.212, 0.014, 0, y, 0);
      ridge.rotation.x = HALF;
      g.add(ridge);
    }
    g.rotation.z = -0.6;
    return group(g);
  },
  // アカデミー: 角帽と、赤い房
  academy(m) {
    const board = rbox(m.ink, 1.5, 0.07, 1.5, 0.03, 0, 0.2, 0);
    board.rotation.y = Math.PI / 4;
    const rim = torus(m.chrome, 0.575, 0.022, 0, -0.22, 0);
    rim.rotation.x = HALF;
    const button = ball(m.chrome, 0.1, 0, 0.245, 0);
    button.scale.y = 0.55;
    return group(
      board,
      cyl(m.ink, 0.5, 0.57, 0.42, 36, 0, -0.03, 0),
      rim,
      button,
      tube(m.red, [[0, 0.27, 0], [0.5, 0.265, 0], [0.98, 0.25, 0], [1.07, 0.1, 0], [1.07, -0.22, 0]], 0.02),
      ball(m.chrome, 0.05, 1.07, -0.25, 0),
      cyl(m.red, 0.035, 0.1, 0.32, 16, 1.07, -0.43, 0)
    );
  },
};

export function makeSat(id, mats) {
  const build = BUILD[id];
  if (build) return build(mats);
  return new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), mats.chrome);
}
