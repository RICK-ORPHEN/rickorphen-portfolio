// 効果音。音源ファイルは持たず、その場で合成する。初期状態は無音で、押した人にだけ鳴る。
let ctx = null;
let out = null;
let noise = null;
let on = false;
let lastScratch = 0;

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  out = ctx.createGain();
  out.gain.value = 0.9; // measured: every effect peaks between −12 and −27 dBFS at this setting — present, never loud
  out.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}
const env = (g, t, peak, a, r) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + r);
};
function burst({ type = 'lowpass', freq = 800, q = 1, peak = 0.2, a = 0.005, r = 0.08, to = null }) {
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  src.loopStart = Math.random() * 0.5;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + a + r);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, peak, a, r);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random());
  src.stop(t + a + r + 0.02);
}
function tone({ type = 'sine', from = 440, to = 440, peak = 0.1, a = 0.004, r = 0.1 }) {
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + a + r);
  const g = ctx.createGain();
  env(g, t, peak, a, r);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + a + r + 0.02);
}
const play = (fn) => {
  if (!on || !ctx) return;
  try { fn(); } catch (e) { /* 音は鳴らなくても困らない */ }
};

export const sound = {
  get on() { return on; },
  toggle() {
    if (!on && !ensure()) return false;
    on = !on;
    if (on) {
      ctx.resume?.();
      tone({ from: 520, to: 780, peak: 0.08, r: 0.14 });
    }
    return on;
  },
  // まばたき: 濡れた、やわらかい一打
  blink() { play(() => { burst({ freq: 420, peak: 0.16, r: 0.07 }); tone({ from: 150, to: 70, peak: 0.1, r: 0.09 }); }); },
  // 裏返し: 低く沈む
  flip() { play(() => { tone({ from: 240, to: 42, peak: 0.22, r: 0.5 }); burst({ type: 'bandpass', freq: 1800, to: 200, q: 0.7, peak: 0.1, r: 0.45 }); }); },
  // ダイヤルの目盛り
  tick(v = 0.5) { play(() => tone({ type: 'square', from: 900 + v * 1500, to: 900 + v * 1500, peak: 0.03, a: 0.001, r: 0.014 })); },
  // ペン先
  scratch(long = false) {
    play(() => {
      const now = performance.now();
      if (!long && now - lastScratch < 55) return;
      lastScratch = now;
      burst({ type: 'bandpass', freq: 2600 + Math.random() * 1800, q: 2.2, peak: long ? 0.11 : 0.09, a: 0.004, r: long ? 0.38 : 0.05 });
    });
  },
  // 物体に触れた
  blip() { play(() => tone({ from: 620, to: 930, peak: 0.05, r: 0.07 })); },
  // 開く
  open() { play(() => { tone({ from: 300, to: 600, peak: 0.07, r: 0.16 }); burst({ type: 'highpass', freq: 3000, peak: 0.03, r: 0.12 }); }); },
  // 操縦士が飛び出す
  pop() { play(() => tone({ type: 'triangle', from: 260, to: 1040, peak: 0.12, r: 0.2 })); },
};
