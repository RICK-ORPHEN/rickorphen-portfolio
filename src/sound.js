// 効果音。音源ファイルは持たず、その場で合成する。初期状態は無音で、押した人にだけ鳴る。
// 主役は紙の音（めくる・こすれる・軽く叩く）と、まぶたの音。小さなスピーカーでも聞こえるよう、中音域で作る。
let ctx = null;
let out = null;
let noise = null;
let on = false;
let lastScratch = 0;
let lastRustle = 0;
let lastHover = 0;

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  out = ctx.createGain();
  out.gain.value = 0.9;
  // a gentle limiter, so stacked sounds (fast scrolling) never clip
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  comp.attack.value = 0.003;
  comp.release.value = 0.12;
  out.connect(comp).connect(ctx.destination);
  // a small room, so the paper is not bone dry
  const len = Math.floor(ctx.sampleRate * 0.32);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const room = ctx.createConvolver();
  room.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.16;
  out.connect(room).connect(wet).connect(comp);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}

// one filtered burst of noise. `at` is seconds from now; `to` sweeps the filter
function burst({ at = 0, type = 'bandpass', freq = 1500, to = null, q = 1, peak = 0.1, a = 0.004, hold = 0, r = 0.05 }) {
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + a + hold + r);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  if (hold) g.gain.setValueAtTime(peak, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 1.5);
  src.stop(t + a + hold + r + 0.03);
}
function tone({ at = 0, type = 'sine', from = 440, to = 440, peak = 0.1, a = 0.004, r = 0.1 }) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + a + r);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + r);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + a + r + 0.03);
}
const rnd = (a, b) => a + Math.random() * (b - a);
const play = (fn) => {
  if (!on || !ctx) return;
  try { fn(); } catch (e) { /* 音は鳴らなくても困らない */ }
};

// 紙を一枚めくる: 持ち上がる擦れ → 空気を切る → 小さくはじける → 着地
function pageTurn(v = 1, back = false) {
  const lo = rnd(480, 680);
  const hi = rnd(2500, 3300);
  burst({ freq: back ? hi : lo, to: back ? lo : hi, q: 0.9, peak: 0.3 * v, a: 0.05, hold: 0.05, r: 0.2 });
  burst({ type: 'bandpass', freq: 4200, q: 0.6, peak: 0.03 * v, a: 0.08, hold: 0.03, r: 0.14 }); // the thin hiss of the sheet's edge
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) burst({ at: rnd(0.12, 0.27), type: 'bandpass', freq: rnd(1600, 3200), q: 1.1, peak: rnd(0.07, 0.14) * v, a: 0.001, r: rnd(0.008, 0.016) });
  burst({ at: 0.27, type: 'bandpass', freq: 520, q: 0.8, peak: 0.1 * v, a: 0.002, r: 0.06 });
}

export const sound = {
  get on() { return on; },
  toggle() {
    if (!on && !ensure()) return false;
    on = !on;
    if (on) {
      ctx.resume?.();
      pageTurn(0.9);
    }
    return on;
  },
  // ページをめくる: リンク先を選んだとき、仕事を開いたとき、節が変わったとき
  page(v = 1) { play(() => pageTurn(v)); },
  // めくり戻す: 閉じるとき
  pageBack(v = 0.85) { play(() => pageTurn(v, true)); },
  // 紙がこすれる: スクロール中。速いほど大きく
  rustle(v = 0.5) {
    play(() => {
      const now = performance.now();
      if (now - lastRustle < 110) return;
      lastRustle = now;
      const f = rnd(1300, 2500);
      burst({ freq: f, to: f * rnd(1.25, 1.7), q: 0.8, peak: 0.035 + 0.07 * v, a: 0.012, r: rnd(0.06, 0.11) });
      if (Math.random() < 0.6) burst({ at: rnd(0.02, 0.07), type: 'bandpass', freq: rnd(2000, 3400), q: 1.1, peak: 0.04 + 0.05 * v, a: 0.001, r: 0.01 });
    });
  },
  // 指先で紙を叩く: ボタン
  tap() { play(() => { burst({ freq: 1700, q: 1.3, peak: 0.16, a: 0.001, r: 0.022 }); tone({ from: 440, to: 300, peak: 0.035, a: 0.001, r: 0.035 }); }); },
  // 触れた: 行や物体にカーソルが乗った
  hover() {
    play(() => {
      const now = performance.now();
      if (now - lastHover < 70) return;
      lastHover = now;
      burst({ freq: rnd(2200, 2900), q: 1.4, peak: 0.13, a: 0.001, r: 0.02 });
    });
  },
  // まばたき: 閉じる音と、少し遅れて開く音。濡れた小さな音を添える
  blink() {
    play(() => {
      burst({ freq: 1500, q: 0.9, peak: 0.13, a: 0.003, r: 0.03 });
      tone({ from: 640, to: 380, peak: 0.03, a: 0.002, r: 0.05 });
      burst({ at: 0.11, freq: 2200, q: 1.0, peak: 0.075, a: 0.002, r: 0.022 });
    });
  },
  // 裏返し: 大きな紙が翻って、低く沈む
  flip() {
    play(() => {
      burst({ freq: 3200, to: 320, q: 0.7, peak: 0.2, a: 0.03, hold: 0.05, r: 0.42 });
      tone({ from: 260, to: 62, peak: 0.2, a: 0.01, r: 0.5 });
      tone({ at: 0.02, type: 'triangle', from: 520, to: 180, peak: 0.06, a: 0.01, r: 0.3 });
    });
  },
  // ダイヤルの目盛り: 歯車がひとつ進む
  tick(v = 0.5) { play(() => { burst({ type: 'highpass', freq: 2600 + v * 1800, q: 0.8, peak: 0.1, a: 0.001, r: 0.006 }); tone({ type: 'square', from: 1100 + v * 900, to: 1100 + v * 900, peak: 0.018, a: 0.001, r: 0.01 }); }); },
  // ペン先
  scratch(long = false) {
    play(() => {
      const now = performance.now();
      if (!long && now - lastScratch < 55) return;
      lastScratch = now;
      burst({ freq: rnd(2600, 4400), q: 2.2, peak: long ? 0.11 : 0.09, a: 0.004, r: long ? 0.38 : 0.05 });
    });
  },
  // 操縦士が飛び出す
  pop() { play(() => { tone({ type: 'triangle', from: 300, to: 1100, peak: 0.12, a: 0.004, r: 0.18 }); burst({ at: 0.12, type: 'highpass', freq: 3000, peak: 0.06, a: 0.001, r: 0.03 }); }); },
};
