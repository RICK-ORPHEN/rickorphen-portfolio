import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeSat } from './sats.js';

const PAPER = '#d9dad6';
const RED = '#f0231c';
const COBALT = '#1b2ce0';

// Simplex noise (Ian McEwan / Ashima Arts, MIT), prefixed to avoid clashing with three's chunks.
const NOISE = /* glsl */ `
vec3 ro_mod289(vec3 x){return x - floor(x * (1.0/289.0)) * 289.0;}
vec4 ro_mod289(vec4 x){return x - floor(x * (1.0/289.0)) * 289.0;}
vec4 ro_permute(vec4 x){return ro_mod289(((x*34.0)+1.0)*x);}
vec4 ro_tis(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float ro_snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;
  i = ro_mod289(i);
  vec4 p = ro_permute(ro_permute(ro_permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857; vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0; vec4 s1 = floor(b1)*2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy,h.x); vec3 p1 = vec3(a0.zw,h.y); vec3 p2 = vec3(a1.xy,h.z); vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = ro_tis(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0); m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}`;

const DISP = /* glsl */ `
uniform float uTime; uniform float uAmp; uniform float uSpike; uniform vec3 uEye; uniform vec3 uSeat; uniform float uPilot;
float roDisp(vec3 p){
  float t = uTime;
  float a = ro_snoise(p*1.15 + vec3(0.0, t*0.22, t*0.10)) * 0.62
          + ro_snoise(p*2.4 - vec3(t*0.18, 0.0, t*0.12)) * 0.26;
  float sp = pow(max(ro_snoise(p*3.6 + vec3(t*0.3)), 0.0), 2.5);
  float d = dot(p, uEye);
  float mask = 1.0 - smoothstep(0.66, 0.84, d);
  mask *= 1.0 - smoothstep(0.78, 0.93, dot(p, uSeat)) * uPilot; // a calm patch for the pilot to sit on
  float lid = smoothstep(0.70, 0.80, d) * (1.0 - smoothstep(0.80, 0.86, d));
  return (a * uAmp + sp * uSpike) * mask + lid * 0.05;
}`;

const HALFTONE = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uHalf: { value: 0 },
    uCell: { value: 8 },
    uInk: { value: new THREE.Color(COBALT) },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uHalf; uniform float uCell; uniform vec3 uInk;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      if (uHalf < 0.001) { gl_FragColor = c; return; }
      vec2 p = vUv * uRes;
      float a = 0.7853981634; float cs = cos(a); float sn = sin(a);
      vec2 q = vec2(p.x*cs + p.y*sn, -p.x*sn + p.y*cs);
      vec2 cell = (floor(q / uCell) + 0.5) * uCell;
      vec2 cp = vec2(cell.x*cs - cell.y*sn, cell.x*sn + cell.y*cs);
      vec4 s = texture2D(tDiffuse, cp / uRes);
      float lum = dot(s.rgb, vec3(0.299, 0.587, 0.114)) / max(s.a, 0.001);
      float ink = s.a * max(1.0 - smoothstep(0.0, 0.85, lum), 0.10);
      float r = sqrt(ink) * uCell * 0.72;
      float d = distance(q, cell);
      float dotA = smoothstep(r + 0.8, r - 0.8, d) * step(0.004, ink);
      vec4 h = vec4(uInk * dotA, dotA);
      gl_FragColor = mix(c, h, uHalf);
    }`,
};

// [x, y, scale, halftone, terrain] — hero, works, about, career, contact
const KF_LAND = [
  [0.0, 0.0, 1.4, 0, 0.0],
  [4.2, -1.95, 0.72, 0, 0.0],
  [-2.7, 0.0, 1.65, 1, 0.1],
  [4.75, 0.35, 1.5, 0, 0.0],
  [3.0, 0.75, 0.9, 0, 1.0],
];
const KF_PORT = [
  [0.0, 0.4, 0.7, 0, 0.0],
  [1.05, -2.45, 0.3, 0, 0.0],
  [0.0, -2.0, 0.85, 1, 0.1],
  [1.0, -2.55, 0.42, 0, 0.0],
  [0.85, -1.25, 0.36, 0, 1.0],
];

export function createScene(canvas, works, { reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  // filmic tone mapping: highlights roll off the way they do in a photograph instead of clipping to flat white
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 9);
  camera.updateMatrixWorld(); // the gaze projects points through this camera before the first render; without this the eye at the origin projects to NaN

  // A small photo studio for the chrome to reflect: grey walls, white softboxes, black flags.
  const studio = new THREE.Scene();
  // the room: dark floor, a soft horizon, a bright ceiling — a gradient, so every curve of the metal shades smoothly
  studio.add(new THREE.Mesh(
    new THREE.SphereGeometry(30, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec3 vDir; void main(){ float y = normalize(vDir).y; vec3 c = mix(vec3(0.035), vec3(0.3), smoothstep(-0.45, 0.02, y)); c = mix(c, vec3(0.62), smoothstep(0.05, 0.85, y)); gl_FragColor = vec4(c, 1.0); }`,
    })
  ));
  // softboxes with feathered edges (a hard-edged rectangle is what makes a reflection look computer-made), and black flags for contrast
  const panel = (w, h, v, pos, feather = 0.18) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      v < 0.1
        ? new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })
        : new THREE.ShaderMaterial({
            side: THREE.DoubleSide,
            transparent: true,
            uniforms: { uV: { value: v }, uF: { value: feather } },
            vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: /* glsl */ `uniform float uV; uniform float uF; varying vec2 vUv; void main(){ vec2 e = smoothstep(vec2(0.0), vec2(uF), vUv) * smoothstep(vec2(0.0), vec2(uF), 1.0 - vUv); float a = e.x * e.y; gl_FragColor = vec4(vec3(uV), a); }`,
          })
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  panel(18, 8, 7, [0, 12, 8]); // the big overhead softbox
  panel(3.2, 18, 9, [-13, 2, 7], 0.3); // key strip, left
  panel(1.6, 16, 11, [13.5, 0, 4], 0.35); // rim strip, right: the thin bright line down the edge of the metal
  panel(12, 5, 3, [0, 3, -14]); // behind
  panel(22, 3, 1.4, [0, -7, 12], 0.4); // a low fill, so the underside is not dead
  panel(2.2, 6, 5, [6, -3, 13], 0.4); // a small catchlight
  panel(20, 9, 0.012, [0, -11, 6]);
  panel(7, 9, 0.012, [8, 6, 12]);
  panel(6, 12, 0.012, [-9, -2, -11]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  try {
    // photograph the studio at four times the usual resolution, so the mirror finish shows crisp light shapes instead of soft blobs
    const cubeRT = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType });
    new THREE.CubeCamera(0.1, 100, cubeRT).update(renderer, studio);
    scene.environment = pmrem.fromCubemap(cubeRT.texture).texture;
    cubeRT.dispose();
  } catch (e) {
    scene.environment = pmrem.fromScene(studio, 0.02).texture;
  }

  const ink = new THREE.Color('#000000');
  const U = {
    time: { value: 0 },
    amp: { value: 0.12 },
    spike: { value: 0 },
    eye: { value: new THREE.Vector3(0, 0, 1) },
    seat: { value: new THREE.Vector3(0, 0.94, 0.34).normalize() },
    pilot: { value: 0 },
  };

  // ---------- the eye ----------
  const eye = new THREE.Group();
  scene.add(eye);

  const blobMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.06, envMapIntensity: 1.2 });
  blobMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = U.time;
    shader.uniforms.uAmp = U.amp;
    shader.uniforms.uSpike = U.spike;
    shader.uniforms.uEye = U.eye;
    shader.uniforms.uSeat = U.seat;
    shader.uniforms.uPilot = U.pilot;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${NOISE}\n${DISP}`)
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        vec3 roN = normalize(position);
        vec3 roUp = abs(roN.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 roT1 = normalize(cross(roN, roUp));
        vec3 roT2 = normalize(cross(roN, roT1));
        float roE = 0.012;
        vec3 roP0 = roN * (1.0 + roDisp(roN));
        vec3 roA = normalize(roN + roT1 * roE); roA *= (1.0 + roDisp(roA));
        vec3 roB = normalize(roN + roT2 * roE); roB *= (1.0 + roDisp(roB));
        vec3 objectNormal = normalize(cross(roA - roP0, roB - roP0));
        `
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = roP0;');
  };
  const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 40), blobMat);
  eye.add(blob);

  // a wet, realistic eyeball that sits in a socket of the chrome and rolls to follow the pointer
  const look = new THREE.Group();
  eye.add(look);
  const LIGHT = new THREE.Vector3(-0.45, 0.75, 0.6).normalize();
  const EU = {
    uPupil: { value: 0.34 },
    uTime: U.time,
    uLight: { value: LIGHT },
    uLightObj: { value: new THREE.Vector3(0, 0, 1) },
    uLidUp: { value: new THREE.Vector3(0, 0, -1) },
    uLidLow: { value: new THREE.Vector3(0, 0, -1) },
  };
  const eyeballMat = new THREE.ShaderMaterial({
    uniforms: EU,
    vertexShader: /* glsl */ `
      varying vec3 vObjPos; varying vec3 vObjCam; varying vec3 vWorldN;
      void main(){
        vObjPos = position;
        vObjCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        vWorldN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform float uPupil; uniform float uTime; uniform vec3 uLight; uniform vec3 uLightObj; uniform vec3 uLidUp; uniform vec3 uLidLow;
      varying vec3 vObjPos; varying vec3 vObjCam; varying vec3 vWorldN;
      const float IRIS = 0.60;
      void main(){
        vec3 N = normalize(vObjPos);
        vec3 V = normalize(vObjCam - vObjPos);
        float ang = acos(clamp(N.y, -1.0, 1.0));
        // the iris lies behind the cornea: refract the view ray and intersect the iris plane
        vec3 rd = refract(-V, N, 1.0 / 1.38);
        float planeY = cos(IRIS) - 0.05;
        float t = (planeY - N.y) / min(rd.y, -0.08);
        vec3 hit = N + rd * t;
        vec2 ic = hit.xz / sin(IRIS);
        float inCornea = smoothstep(IRIS + 0.05, IRIS - 0.04, ang);
        float r = mix(ang / IRIS, length(ic), inCornea);
        vec2 dir = ic / max(length(ic), 1e-4);

        // iris: radial fibres, crypts, an amber collarette and a dark limbal ring
        float f1 = ro_snoise(vec3(dir * 4.0, r * 1.1));
        float f2 = ro_snoise(vec3(dir * 15.0, r * 2.6 + 5.0));
        float f3 = ro_snoise(vec3(dir * 46.0, r * 3.5 + 11.0));
        float fib = f1 * 0.35 + f2 * 0.4 + f3 * 0.3;
        vec3 deep = vec3(0.05, 0.13, 0.24);
        vec3 lightC = vec3(0.46, 0.66, 0.78);
        vec3 iris = mix(deep, lightC, smoothstep(-0.35, 0.55, fib));
        float crypt = smoothstep(0.45, 0.8, ro_snoise(vec3(ic * 5.0, 2.0)));
        iris *= 1.0 - crypt * 0.45 * smoothstep(0.35, 0.6, r) * (1.0 - smoothstep(0.75, 0.95, r));
        float col = smoothstep(uPupil + 0.26, uPupil + 0.02, r);
        iris = mix(iris, vec3(0.70, 0.46, 0.16), col * (0.55 + 0.35 * f2));
        iris *= mix(1.0, 0.16, smoothstep(0.80, 1.0, r));
        float caustic = clamp(dot(dir, -normalize(uLightObj.xz + 1e-4)) * 0.5 + 0.5, 0.0, 1.0);
        iris *= 0.7 + caustic * 0.9;
        float pup = smoothstep(uPupil, uPupil - 0.04, r + f3 * 0.012);
        iris = mix(iris, vec3(0.004), pup);

        // sclera: off-white, pinker and veined toward the back
        vec3 q = N * 3.0;
        float w = ro_snoise(q * 1.3);
        float v1 = pow(1.0 - abs(ro_snoise(q * 2.1 + w * 0.9)), 11.0);
        float v2 = pow(1.0 - abs(ro_snoise(q * 5.2 + w * 1.6 + 7.0)), 14.0);
        float back = smoothstep(IRIS + 0.03, IRIS + 0.45, ang);
        vec3 scl = mix(vec3(0.95, 0.93, 0.90), vec3(0.90, 0.70, 0.66), back * 0.45);
        scl = mix(scl, vec3(0.52, 0.06, 0.05), clamp(v1 * 0.85 + v2 * 0.55, 0.0, 1.0) * (0.2 + back) * 0.9);

        vec3 base = mix(scl, iris, smoothstep(1.04, 0.96, r));
        base *= mix(0.72, 1.0, smoothstep(1.0, 1.12, r) + step(r, 1.0)); // soft shadow ring just outside the limbus

        // lighting: wrapped diffuse, plus occlusion where the chrome lid closes in
        float ndl = dot(normalize(vWorldN), normalize(uLight));
        float diff = 0.38 + 0.72 * pow(clamp(ndl * 0.5 + 0.5, 0.0, 1.0), 1.4);
        float ao = mix(0.22, 1.0, smoothstep(0.54, 0.84, N.y));
        // the lids cast a soft shadow on the eye instead of drawing a hard line
        float shUp = smoothstep(-0.26, 0.02, dot(N, uLidUp));
        float shLow = smoothstep(-0.12, 0.02, dot(N, uLidLow));
        vec3 c = base * diff * ao * (1.0 - 0.6 * shUp * shUp) * (1.0 - 0.3 * shLow);
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
      }`,
  });
  const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.66, 72, 48), eyeballMat);
  // the wet film: reflections only, added on top
  const wet = new THREE.Mesh(
    new THREE.SphereGeometry(0.664, 72, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, metalness: 0, envMapIntensity: 2.6, clearcoat: 1, clearcoatRoughness: 0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
  );
  look.add(eyeball, wet);

  // ---------- orbits & satellites ----------
  const rig = new THREE.Group();
  scene.add(rig);
  const lineMat = new THREE.LineBasicMaterial({ color: ink });
  const ringOf = (r) => {
    const pts = [];
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
  };
  // One orbit for all ten objects. Its radius is worked out every frame from how far the chrome is bulging,
  // so an object can never cut into the eye; its plane is chosen so the near side passes under the iris
  // and flat enough to stay off the copy underneath.
  const rings = {
    b2b: Object.assign(ringOf(2.05), { userData: { r: 2.05, speed: 0.11 } }),
    b2c: Object.assign(new THREE.Group(), { userData: { r: 2.05, speed: 0.11 } }), // same circle; only the first draws the line
  };
  const Z = new THREE.Vector3(0, 0, 1);
  // The near side of the orbit passes over the brow, above the eye's opening; the far side goes round behind the chrome.
  // So nothing ever sits in front of the eye itself, and nothing comes down onto the copy underneath.
  const N_LAND = new THREE.Vector3(0, -0.866, 0.5).normalize();
  const N_PORT = new THREE.Vector3(0, -0.898, 0.44).normalize(); // a little flatter on a phone, where the copy sits right under the eye. The orbit is wider than the screen there: objects swing out of frame and come back
  rig.add(rings.b2b, rings.b2c);

  const mats = {
    // enamel: colour under a clear glaze, so the small objects catch the studio lights like the chrome does
    ink: new THREE.MeshPhysicalMaterial({ color: ink, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }),
    red: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(RED), roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    cobalt: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(COBALT), roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 1, envMapIntensity: 1.3 }),
    paper: new THREE.MeshPhysicalMaterial({ color: 0xf4f4ef, roughness: 0.45, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    satin: new THREE.MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.32, metalness: 1, envMapIntensity: 1.2 }), // brushed silver
  };
  const sats = [];
  const perGroup = { b2b: works.filter((w) => w.group === 'b2b').length, b2c: works.filter((w) => w.group === 'b2c').length };
  const seen = { b2b: 0, b2c: 0 };
  works.forEach((w, i) => {
    const mesh = makeSat(w.id, mats); // one recognisable object per work (src/sats.js)
    seen[w.group]++;
    // how far the object reaches from its own centre, at scale 1 — the orbit keeps at least this much air around the eye
    const reach = new THREE.Box3().setFromObject(mesh).getBoundingSphere(new THREE.Sphere());
    mesh.userData = { id: w.id, base: (i / works.length) * Math.PI * 2, rad: reach.center.length() + reach.radius, grow: 0, gv: 0, spin: i * 1.3, i };
    rings[w.group].add(mesh);
    sats.push(mesh);
  });

  // ---------- eyelids: chrome shells hinged at the corners of the eye ----------
  const maxRadOfSats = () => Math.max(...sats.map((m) => m.userData.rad));
  const LID_R = 0.676;
  const lidMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.2, envMapIntensity: 1.15, side: THREE.DoubleSide }); // satin, so the lid reads as its own surface against the mirror chrome
  const lidRimMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.06, envMapIntensity: 1.25 });
  const lids = new THREE.Group();
  eye.add(lids);
  const makeLid = (upper) => {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(LID_R, 56, 20, 0, Math.PI * 2, upper ? 0 : Math.PI / 2, Math.PI / 2), lidMat);
    // the lid's edge: a rounded, polished rim thick enough to read as an eyelid…
    shell.add(new THREE.Mesh(new THREE.TorusGeometry(LID_R + 0.004, 0.034, 14, 72, Math.PI).rotateX(Math.PI / 2), lidRimMat));
    // …and the fold of skin behind it (the upper lid has a deeper one)
    const fold = new THREE.Mesh(new THREE.TorusGeometry(LID_R + 0.006, upper ? 0.016 : 0.01, 10, 72, Math.PI).rotateX(Math.PI / 2), lidRimMat);
    fold.rotation.x = upper ? -0.3 : 0.2;
    shell.add(fold);
    lids.add(shell);
    return shell;
  };
  const lidUp = makeLid(true);
  const lidLow = makeLid(false);
  const DEG = Math.PI / 180;
  const vRight = new THREE.Vector3();
  const vUp = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  const SEAT = U.seat.value; // where the hand-drawn pilot (src/pilot.js) sits; the chrome stays calm there

  // ---------- wireframe ground ----------
  const NX = 64;
  const NZ = 34;
  const X0 = -15;
  const X1 = 15;
  const Z0 = -13;
  const Z1 = 3;
  const tp = [];
  const P = (i, j) => [X0 + ((X1 - X0) * i) / NX, 0, Z0 + ((Z1 - Z0) * j) / NZ];
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) tp.push(...P(i, j), ...P(i + 1, j));
  for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) tp.push(...P(i, j), ...P(i, j + 1));
  const terrGeo = new THREE.BufferGeometry();
  terrGeo.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
  const TU = { uTime: U.time, uAmp: { value: 0.5 }, uOpacity: { value: 0 }, uInk: { value: ink } };
  const terrain = new THREE.LineSegments(
    terrGeo,
    new THREE.ShaderMaterial({
      uniforms: TU,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        ${NOISE}
        uniform float uTime; uniform float uAmp; varying float vFade;
        void main(){
          vec3 p = position;
          float h = ro_snoise(vec3(p.x*0.16, p.z*0.16 + uTime*0.12, uTime*0.05)) + 0.45 * ro_snoise(vec3(p.x*0.42, p.z*0.42 - uTime*0.1, 3.0));
          p.y = -2.7 + h * uAmp;
          vFade = smoothstep(-13.0, -6.0, p.z) * (1.0 - smoothstep(9.0, 15.0, abs(p.x)));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uInk; uniform float uOpacity; varying float vFade;
        void main(){ gl_FragColor = vec4(uInk, uOpacity * vFade); }`,
    })
  );
  terrain.frustumCulled = false;
  scene.add(terrain);

  // ---------- post ----------
  let composer = null;
  let halfPass = null;
  try {
    const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    const rp = new RenderPass(scene, camera);
    rp.clearColor = new THREE.Color(0x000000);
    rp.clearAlpha = 0;
    composer.addPass(rp);
    halfPass = new ShaderPass(HALFTONE);
    composer.addPass(halfPass);
    composer.addPass(new OutputPass());
  } catch (e) {
    composer = null;
  }

  // ---------- state ----------
  const S = {
    n: 0.35,
    zone: 0,
    pointer: new THREE.Vector2(0, 0),
    hi: null,
    spin: 0,
    spinVel: 0,
    blinkT: -1,
    w: 1,
    h: 1,
    half: 0,
    terr: 0,
    scale: 1,
    onLabels: null,
    pointerAt: -1e9,
    pupilBase: 0.34,
    sacT: 0,
    nextBlink: 2.5,
    blinkDur: 0.34,
    shock: 0, // surprise: 1 at the moment it is startled, fading over a second or so
    pop: 0, // the first, sharper part of it
    spikeBase: 0,
    scrollV: 0,
    flash: 0,
    near: 0,
    lid: 0,
    lidHold: null,
    again: false,
    pilot: 0,
    pilotOn: false,
    stage: null, // where the hero layout leaves room for the eye, in screen px {x, y, d}
    ring: 1,
    sat: 0.28, // size of an orbiting object, in eye radii
    orbit: 0,
    maxRad: 1.25,
    intro: 0, // 1 while the opening plays: the eye waits, large, in the middle of the screen
    introTo: 0,
    first: true,
  };
  S.maxRad = maxRadOfSats();
  const eul = new THREE.Euler();
  const satQ = new THREE.Quaternion();
  const sac = new THREE.Vector3();
  // gaze: where it wants to look (aim), where it is fixating (fix), and the jump in progress
  const aim = new THREE.Vector3(0, 0, 1);
  const G = { fix: new THREE.Vector3(0, 0, 1), from: new THREE.Vector3(), to: new THREE.Vector3(), p: -1, dur: 0.05, cool: 0 };
  // attention, when nobody is steering it: the viewer, an object going past, or nothing in particular
  const A = { kind: 'viewer', until: 0, sat: null, off: new THREE.Vector3() };
  const tmp2 = new THREE.Vector3();
  function startBlink() {
    S.blinkT = 0;
    S.blinkDur = 0.27 + Math.random() * 0.14;
    if (S.onBlink) S.onBlink();
  }
  const tmpQ = new THREE.Quaternion();
  const target = new THREE.Vector3();
  const eyeTarget = new THREE.Vector3(0, 0, 1);
  const tmp = new THREE.Vector3();
  const ray = new THREE.Ray();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.6);
  const UP = new THREE.Vector3(0, 1, 0);
  const lerp = (a, b, t) => a + (b - a) * t;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    S.w = w;
    S.h = h;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      halfPass.uniforms.uRes.value.set(w * pr, h * pr);
      halfPass.uniforms.uCell.value = 7 * pr;
    }
  }

  // world units per screen pixel at the eye's depth
  const unit = () => (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / S.h;
  function pose(i, port, f) {
    const a = (port ? KF_PORT : KF_LAND)[i];
    let p = [a[0] * f, a[1], a[2] * (port ? 1 : Math.min(f, 1)), a[3], a[4]];
    if (i === 0) {
      const u = unit();
      // the page says where the eye belongs (the O of ORPHEN, or the stage on a phone)
      if (S.stage) p = [(S.stage.x - S.w / 2) * u, (S.h / 2 - S.stage.y) * u, ((S.stage.d / 2) * u) / 1.12, 0, 0];
      if (S.intro > 0.001) {
        const s = (0.3 * Math.min(S.w, S.h) * u) / 1.12;
        p = [lerp(p[0], 0, S.intro), lerp(p[1], 0, S.intro), lerp(p[2], s, S.intro), 0, 0];
      }
    }
    return p;
  }
  function keyframe() {
    const aspect = S.w / S.h;
    const port = aspect < 0.82;
    const f = port ? 1 : THREE.MathUtils.clamp(aspect / 1.6, 0.62, 1.08);
    const i = Math.min(Math.floor(S.zone), KF_LAND.length - 2);
    const t = THREE.MathUtils.clamp(S.zone - i, 0, 1);
    const a = pose(i, port, f);
    const b = pose(i + 1, port, f);
    return a.map((v, j) => lerp(v, b[j], t));
  }

  let last = performance.now();
  function frame(now) {
    // rAF can hand back a timestamp older than `last` after a long first task; never step backwards
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    const n = S.n;
    const speed = reducedMotion ? 0.12 : 0.6 + n * 1.5;
    U.time.value += dt * speed;
    const k = 1 - Math.exp(-dt * 4.5);

    S.intro += (S.introTo - S.intro) * (1 - Math.exp(-dt * 2.3)); // an unhurried glide from the middle of the screen to its place
    const [kx, ky, ks0, kh, kt] = keyframe();
    const port = S.w / S.h < 0.82;
    const hero = S.zone < 1 ? 1 - S.zone : 0;
    // make headroom for the pilot under the top bar; on a phone the eye also shrinks a little for him
    target.set(kx, ky - (port ? 0.5 : S.stage ? 0.12 : 0.8) * S.pilot * hero, 0); // as the O of ORPHEN the eye already has open sky above it
    const ks = ks0 * (1 - (port ? 0.3 : 0) * S.pilot * hero);
    if (S.first) { eye.position.copy(target); S.scale = ks; S.first = false; }
    eye.position.lerp(target, k);
    S.scale = lerp(S.scale, ks, k);
    S.half = lerp(S.half, kh, k);
    S.terr = lerp(S.terr, kt, k);

    // blink: quick close, slower open, now and then a double blink
    S.nextBlink -= dt;
    if (S.nextBlink < 0 && S.blinkT < 0) {
      startBlink();
      S.again = !S.again && Math.random() < 0.18;
      S.nextBlink = S.again ? 0.16 : 2.2 + Math.random() * 4.5;
    }
    let shut = 0;
    if (S.blinkT >= 0) {
      S.blinkT += dt / S.blinkDur;
      if (S.blinkT >= 1) S.blinkT = -1;
      else if (S.blinkT < 0.3) shut = Math.pow(S.blinkT / 0.3, 1.8);
      else shut = Math.pow(1 - (S.blinkT - 0.3) / 0.7, 2.4);
    }
    if (S.lidHold !== null) shut = S.lidHold;
    S.lid = shut;
    const prot = 0.47 - shut * 0.025;
    eyeball.position.y = wet.position.y = prot;
    // startled: the whole eye jolts a little larger for an instant
    S.shock *= Math.exp(-dt * 1.9);
    S.pop *= Math.exp(-dt * 6.5);
    eye.scale.setScalar(S.scale * (1 + 0.08 * S.pop));
    rig.position.copy(eye.position);
    // on a phone the big eye would push the orbits off screen, so they stay tighter while the hero shows
    rig.scale.setScalar(S.scale);

    // the eye follows the pointer; with no pointer (touch, or an idle mouse) it looks around on its own
    // ---------- gaze ----------
    // While the pointer moves, attention is on it. Left alone, the eye chooses for itself: the person in front of it,
    // one of the objects going past (it follows it for a moment), or nothing in particular.
    const steered = now - S.pointerAt <= 3500;
    if (steered) {
      ray.origin.copy(camera.position);
      ray.direction.set(S.pointer.x, S.pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
      if (ray.intersectPlane(plane, tmp)) aim.copy(tmp).sub(eye.position).normalize();
      A.until = 0;
    } else {
      A.until -= dt;
      if (A.until <= 0) {
        const r = Math.random();
        A.sat = null;
        if (r < 0.42) { A.kind = 'viewer'; A.until = 1.2 + Math.random() * 2.2; A.off.set((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.08, 0); }
        else if (r < 0.8 && rig.visible && S.zone < 1.5) { A.kind = 'sat'; A.sat = sats[Math.floor(Math.random() * sats.length)]; A.until = 0.9 + Math.random() * 1.5; }
        else { A.kind = 'away'; A.until = 0.6 + Math.random() * 1.2; A.off.set((Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 0.7, 0); }
      }
      if (A.kind === 'sat' && A.sat) {
        A.sat.getWorldPosition(tmp);
        if (tmp.z < eye.position.z + 0.15 * S.scale) A.until = 0; // it went round the back: lose interest
        else aim.copy(tmp).sub(eye.position).normalize();
      } else if (A.kind === 'viewer') aim.copy(tmp2.copy(camera.position).sub(eye.position).normalize()).add(A.off).normalize();
      else aim.set(A.off.x, A.off.y, 1).normalize();
    }
    // scrolling pulls the gaze the way the page is going
    S.scrollV *= Math.exp(-dt * 5);
    aim.y -= S.scrollV;
    aim.normalize();
    // how far it may turn: a long way to follow the pointer, less when it is only looking around — the iris stays in view
    const maxA = steered ? 0.95 : 0.6;
    if (aim.z < Math.cos(maxA)) {
      const s = Math.sin(maxA) / (Math.hypot(aim.x, aim.y) || 1);
      aim.set(aim.x * s, aim.y * s, Math.cos(maxA));
    }

    if (reducedMotion) G.fix.lerp(aim, 1 - Math.exp(-dt * 4)).normalize();
    else if (G.p >= 0) {
      // a saccade: ballistic, a few hundredths of a second, with a touch of overshoot. It does not re-aim on the way.
      G.p = Math.min(1, G.p + dt / G.dur);
      const e = 1 - Math.pow(1 - G.p, 3) + 0.08 * Math.sin(Math.PI * G.p) * G.p;
      G.fix.copy(G.from).lerp(G.to, e).normalize();
      if (G.p >= 1) { G.p = -1; G.cool = 0.1 + Math.random() * 0.14; }
    } else {
      G.cool -= dt;
      const err = G.fix.angleTo(aim);
      if (err > 0.085 && G.cool <= 0) {
        G.from.copy(G.fix);
        G.to.copy(aim);
        G.dur = 0.03 + Math.min(err, 1.2) * 0.055; // longer jumps take a little longer
        G.p = 0;
        if (err > 0.55 && S.blinkT < 0 && Math.random() < 0.4) startBlink(); // a big change of gaze often comes with a blink
      } else {
        G.fix.lerp(aim, 1 - Math.exp(-dt * 11)).normalize(); // between jumps: smooth pursuit
      }
    }
    // fixational micro-movements: the eye is never perfectly still
    S.sacT -= dt;
    if (S.sacT < 0) { S.sacT = 0.3 + Math.random() * 1.1; sac.set((Math.random() - 0.5) * 0.034, (Math.random() - 0.5) * 0.034, 0); }
    if (S.shock > 0.35) { S.sacT = Math.min(S.sacT, 0.05); sac.multiplyScalar(1.6); } // and it trembles
    U.eye.value.copy(G.fix);
    if (!reducedMotion) U.eye.value.add(sac).normalize();
    // interest: how close the pointer is to the eye itself
    tmp.copy(eye.position).project(camera);
    const nearTo = steered ? 1 - THREE.MathUtils.smoothstep(Math.hypot((S.pointer.x - tmp.x) * (S.w / S.h), S.pointer.y - tmp.y), 0.12, 0.75) : 0;
    S.near += (nearTo - S.near) * (1 - Math.exp(-dt * 5));
    look.quaternion.setFromUnitVectors(UP, U.eye.value);
    // lids ride with the gaze, hinge on a level axis; the upper lid does most of the travel
    vRight.crossVectors(UP, U.eye.value);
    if (vRight.lengthSq() < 1e-4) vRight.set(1, 0, 0);
    vRight.normalize();
    vUp.crossVectors(U.eye.value, vRight);
    lids.quaternion.setFromRotationMatrix(basis.makeBasis(vRight, vUp, U.eye.value));
    lids.position.copy(U.eye.value).multiplyScalar(0.47 - S.lid * 0.025);
    const rest = 33 + U.eye.value.y * 10 + S.near * 4 + S.shock * 24; // looking down lowers the upper lid a little; interest opens it; a fright flings it wide
    lidUp.rotation.x = -lerp(rest, -15, S.lid) * DEG;
    lidLow.rotation.x = -lerp(-44 + S.near * 4 - S.shock * 16, -15, Math.min(1, S.lid * 1.05)) * DEG;
    // lid edge planes, expressed in the eyeball's own space, for the shadow
    tmpQ.copy(look.quaternion).invert();
    EU.uLidUp.value.set(0, Math.cos(lidUp.rotation.x), Math.sin(lidUp.rotation.x)).applyQuaternion(lids.quaternion).applyQuaternion(tmpQ);
    EU.uLidLow.value.set(0, -Math.cos(lidLow.rotation.x), -Math.sin(lidLow.rotation.x)).applyQuaternion(lids.quaternion).applyQuaternion(tmpQ);
    EU.uLightObj.value.copy(LIGHT).applyQuaternion(tmpQ.copy(look.quaternion).invert());
    // pupil: wider in the dark, wider for something interesting or close, a breath of its own;
    // it shuts down fast for light and opens again slowly, as real ones do
    S.flash *= Math.exp(-dt * 1.5);
    const pupilTo = Math.max(0.2, S.pupilBase + (S.hi ? 0.08 : 0) + S.near * 0.07 + Math.sin(U.time.value * 1.9) * 0.012 + Math.sin(U.time.value * 0.63) * 0.012 + (S.blinkT >= 0 ? 0.05 : 0) - S.flash - S.shock * 0.15); // startled: the pupil shrinks to a point
    EU.uPupil.value = lerp(EU.uPupil.value, pupilTo, 1 - Math.exp(-dt * (pupilTo < EU.uPupil.value ? 6.5 : 2.2)));
    // safety net: a non-finite value anywhere in the gaze would otherwise stick for good; heal it on the next frame and say so once
    if (!Number.isFinite(EU.uPupil.value) || !Number.isFinite(S.near) || !Number.isFinite(S.flash) || !Number.isFinite(G.fix.x + G.fix.y + G.fix.z)) {
      if (!S.warned) { S.warned = true; console.warn('rickEye: healed a non-finite gaze value', JSON.stringify({ pupil: EU.uPupil.value, near: S.near, flash: S.flash, fix: G.fix.toArray(), ptr: S.pointer.toArray(), dt, w: S.w, h: S.h })); }
      if (!Number.isFinite(S.near)) S.near = 0;
      if (!Number.isFinite(S.flash)) S.flash = 0;
      if (!Number.isFinite(G.fix.x + G.fix.y + G.fix.z)) { G.fix.set(0, 0, 1); G.p = -1; }
      EU.uPupil.value = S.pupilBase;
    }

    U.amp.value = lerp(U.amp.value, 0.05 + n * 0.42, k);
    // the chrome bristles for a moment when the eye is startled
    S.spikeBase = lerp(S.spikeBase, Math.max(0, n - 0.45) * 1.5, k);
    U.spike.value = S.spikeBase + 0.5 * S.pop;
    blobMat.roughness = 0.05 + Math.max(0, n - 0.8) * 0.3;

    // the pilot's seat: smooth the chrome under him while he is out
    const pTo = S.pilotOn ? 1 : 0;
    S.pilot += (pTo - S.pilot) * (1 - Math.exp(-dt * (pTo ? 6 : 4)));
    U.pilot.value = S.pilot;

    // orbits
    S.spinVel *= Math.exp(-dt * 2.2);
    S.spin += S.spinVel * dt + dt * 0.05 * speed;
    // dragging spins the objects along their orbits; the orbits themselves keep their tilt, so nothing swings in front of the eye
    rig.rotation.z = Math.sin(U.time.value * 0.21) * 0.08 * (0.3 + n);
    const t = U.time.value;
    // the orbit's radius, in eye radii: the furthest the chrome can reach right now (bulges, spikes, the eyeball itself),
    // plus the biggest object's own reach, plus a little air
    S.sat = port ? 0.21 : 0.28;
    const blobMax = Math.max(1.16, 1 + 0.88 * U.amp.value + 0.85 * U.spike.value);
    const orbitTo = blobMax + S.maxRad * S.sat + 0.1;
    // outward at once (the objects recoil with the bristling, and never get caught inside it), back in gently
    S.orbit = !S.orbit || orbitTo > S.orbit ? orbitTo : lerp(S.orbit, orbitTo, 1 - Math.exp(-dt * 3));
    for (const key in rings) {
      const ring = rings[key];
      const ud = ring.userData;
      ring.quaternion.setFromUnitVectors(Z, port ? N_PORT : N_LAND);
      ring.scale.setScalar(S.orbit / ud.r);
      ring.getWorldQuaternion((ud.inv ||= new THREE.Quaternion())).invert();
    }
    for (const m of sats) {
      const ring = m.parent;
      const d = m.userData;
      const a = d.base + t * ring.userData.speed * 2.2 + S.spin;
      // a spring, so a touched object swells with a small overshoot
      d.gv += (((S.hi === d.id ? 1 : 0) - d.grow) * 120 - d.gv * 14) * dt;
      d.grow += d.gv * dt;
      const grown = Math.max(0, d.grow);
      const local = ring.userData.r / S.orbit; // one eye radius, in the ring's own units
      // steady at rest; the dial makes it wander — outward only, and a swollen object steps back by as much as it grew
      const r = ring.userData.r + (0.3 * n * n * (0.5 + 0.5 * Math.sin(3 * a + d.i)) + grown * d.rad * S.sat) * local;
      m.position.set(Math.cos(a) * r, Math.sin(a) * r, n * n * 0.55 * Math.sin(t * 1.3 + d.i * 1.7));
      m.scale.setScalar(S.sat * (1 + d.grow) * local);
      // stay upright and turn slowly so the shape reads; the dial makes them tumble
      d.spin += dt * (0.24 * (1 - 0.75 * Math.min(1, Math.max(0, d.grow))) + n * n * 1.6); // a slow turntable; it nearly stops to be looked at
      eul.set(0.3 + Math.sin(t * 0.5 + d.i) * 0.07 + n * n * Math.sin(t * 1.9 + d.i) * 1.1, d.spin, Math.sin(t * 0.4 + d.i * 2) * 0.05 + n * n * Math.sin(t * 1.3 + d.i) * 0.8);
      m.quaternion.copy(ring.userData.inv).multiply(satQ.setFromEuler(eul));
    }

    TU.uAmp.value = lerp(TU.uAmp.value, 0.22 + n * 1.2, k);
    TU.uOpacity.value = S.terr * 0.9;
    terrain.visible = S.terr > 0.01;

    if (S.onLabels) {
      const out = [];
      for (const m of sats) {
        m.getWorldPosition(tmp);
        const depth = tmp.z - eye.position.z;
        tmp.project(camera);
        out.push({ id: m.userData.id, x: (tmp.x * 0.5 + 0.5) * S.w, y: (-tmp.y * 0.5 + 0.5) * S.h, front: depth > -0.6 * S.scale });
      }
      S.onLabels(out);
    }

    if (composer) {
      halfPass.uniforms.uHalf.value = S.half < 0.004 ? 0 : S.half;
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    frame,
    setNonsense(v) { S.n = v; },
    setZone(v) { S.zone = v; },
    setStage(st) { S.stage = st; },
    setIntro(v, now = false) { S.introTo = v; if (now) S.intro = v; },
    satScreen(id) {
      const m = sats.find((s) => s.userData.id === id);
      if (!m) return null;
      m.getWorldPosition(tmp);
      const front = tmp.z > eye.position.z;
      tmp.project(camera);
      return { x: (tmp.x * 0.5 + 0.5) * S.w, y: (-tmp.y * 0.5 + 0.5) * S.h, front, r: (m.userData.rad * S.sat * (1 + Math.max(0, m.userData.grow)) * S.scale) / unit() };
    },
    hitSat(cx, cy) {
      let best = null;
      let bd = 1e9;
      const px = 1 / unit();
      for (const m of sats) {
        m.getWorldPosition(tmp);
        tmp.project(camera);
        const d = Math.hypot(cx - (tmp.x * 0.5 + 0.5) * S.w, cy - (-tmp.y * 0.5 + 0.5) * S.h);
        const r = Math.max(24, m.userData.rad * S.sat * S.scale * 0.95 * px);
        if (d < r && d < bd) { bd = d; best = m.userData.id; }
      }
      return best;
    },
    setPointer(x, y) { S.pointer.set(x, y); S.pointerAt = performance.now(); },
    highlight(id) { S.hi = id; },
    spin(dx) { S.spinVel += dx * 0.012; },
    blink(quick = false) { if (S.blinkT < 0) { startBlink(); if (quick) S.blinkDur = 0.19; } },
    surprise() { S.shock = 1; S.pop = 1; S.nextBlink = Math.max(S.nextBlink, 1.1); },
    addScroll(v) { S.scrollV = THREE.MathUtils.clamp(S.scrollV + v * 2.4, -0.7, 0.7); },
    holdLid(v) { S.lidHold = v; },
    setPilot(on) { S.pilotOn = on; },
    onLabels(fn) { S.onLabels = fn; },
    onBlink(fn) { S.onBlink = fn; },
    // for checking: the nearest any object comes to the chrome, in eye radii (must stay above zero)
    clearance() {
      const blobMax = Math.max(1.16, 1 + 0.88 * U.amp.value + 0.85 * U.spike.value);
      let min = 1e9;
      for (const m of sats) { m.getWorldPosition(tmp); const d = tmp.distanceTo(eye.position) / S.scale - m.userData.rad * S.sat * (1 + Math.max(0, m.userData.grow)) - blobMax; if (d < min) min = d; }
      return min;
    },
    _debug() { return { near: S.near, flash: S.flash, base: S.pupilBase, pupil: EU.uPupil.value, px: S.pointer.x, py: S.pointer.y, fix: G.fix.toArray(), aim: aim.toArray(), eye: U.eye.value.toArray(), pos: eye.position.toArray(), scale: S.scale, scrollV: S.scrollV, w: S.w, h: S.h }; },
    setSats(on) { rig.visible = on; }, // the share card is taken without the orbit
    setTheme(theme) {
      ink.set(theme === 'void' ? PAPER : '#000000');
      // materials copy their colour on construction, so update each one
      for (const m of [lineMat, mats.ink, mats.ink.userData.both]) m?.color.copy(ink);
      if (theme !== 'void' && S.pupilBase > 0.4) S.flash = 0.16; // the lights come on: it clamps down past its resting size, then eases
      S.pupilBase = theme === 'void' ? 0.55 : 0.34; // the pupil opens in the dark
    },
    eyeScreen() {
      tmp.copy(eye.position).project(camera);
      const worldH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      return { x: (tmp.x * 0.5 + 0.5) * S.w, y: (-tmp.y * 0.5 + 0.5) * S.h, r: (S.scale * S.h) / worldH };
    },
    seatScreen() {
      tmp.copy(SEAT).multiplyScalar(S.scale).add(eye.position).project(camera);
      const worldH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      return { x: (tmp.x * 0.5 + 0.5) * S.w, y: (-tmp.y * 0.5 + 0.5) * S.h, r: (S.scale * S.h) / worldH };
    },
    gaze() { return { x: U.eye.value.x, y: U.eye.value.y, pupil: EU.uPupil.value }; },
    hitEye(cx, cy) {
      tmp.copy(eye.position).project(camera);
      const sx = (tmp.x * 0.5 + 0.5) * S.w;
      const sy = (-tmp.y * 0.5 + 0.5) * S.h;
      const worldH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const rpx = (S.scale * 1.08 * S.h) / worldH;
      return Math.hypot(cx - sx, cy - sy) < rpx;
    },
  };
}
