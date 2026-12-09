import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import './fonts.css';
import './style.css';
import { works, groups } from './data.js';
import { sound } from './sound.js';
import { createPilot } from './pilot.js';
import { createScribbler } from './scribbler.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

// X のプロフィールなど印つきの入口から来た人は、その印（utm_content）を自社サービスへのリンクへ引き継ぐ。
// 行き先の登録の記録で utm_source=rickorphen と入口（例：x-prof）の両方が読める（ROADMAP 80-3）。
const inbound = (() => {
  try {
    const c = new URLSearchParams(location.search).get('utm_content');
    if (c && /^[\w-]{1,40}$/.test(c)) {
      sessionStorage.setItem('ro_utm_content', c);
      return c;
    }
    return sessionStorage.getItem('ro_utm_content');
  } catch {
    return null;
  }
})();
function outbound(url) {
  if (!url || !inbound || !url.includes('utm_source=rickorphen')) return url;
  const u = new URL(url);
  u.searchParams.set('utm_content', inbound);
  return u.toString();
}
$$('a[href*="utm_source=rickorphen"]').forEach((a) => { a.href = outbound(a.href); });
if (/[?&]og\b/.test(location.search)) root.classList.add('og'); // tools/og.py photographs this for the share card

/* ---------- sigils: one generated mark per work ---------- */
function rng(seed) {
  let a = 0;
  for (const c of seed) a = (Math.imul(a, 31) + c.codePointAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sigil(seed, cls = '') {
  const r = rng(seed);
  const o = Math.floor(r() * 5);
  const k = Math.floor(r() * 4);
  let s = '';
  if (o === 0) s += '<path d="M4 50Q50 8 96 50Q50 92 4 50Z" fill="currentColor"/>';
  if (o === 1) s += '<circle cx="50" cy="50" r="44" fill="currentColor"/>';
  if (o === 2) s += '<path d="M50 4L96 50L50 96L4 50Z" fill="currentColor"/>';
  if (o === 3) s += '<rect x="6" y="22" width="88" height="56" rx="28" fill="currentColor"/>';
  if (o === 4) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const c = Math.cos(a);
      const d = Math.sin(a);
      s += `<line x1="${(50 + c * 31).toFixed(1)}" y1="${(50 + d * 31).toFixed(1)}" x2="${(50 + c * 47).toFixed(1)}" y2="${(50 + d * 47).toFixed(1)}" stroke="currentColor" stroke-width="3"/>`;
    }
    s += '<circle cx="50" cy="50" r="26" fill="currentColor"/>';
  }
  if (k === 0) s += '<circle cx="50" cy="50" r="19" fill="var(--paper)"/>';
  if (k === 1) s += '<circle cx="50" cy="50" r="21" fill="var(--paper)"/><circle cx="50" cy="50" r="14" fill="none" stroke="currentColor" stroke-width="2.5"/>';
  if (k === 2) s += '<circle cx="50" cy="50" r="20" fill="var(--paper)"/><path d="M30 44H70M30 56H70" stroke="currentColor" stroke-width="2.5"/>';
  if (k === 3) s += '<circle cx="50" cy="50" r="21" fill="var(--paper)"/><circle cx="50" cy="50" r="12" fill="currentColor"/>';
  const pr = k === 3 ? 5 : 7.5;
  s += `<g class="pupil"><circle cx="50" cy="50" r="${pr}" fill="var(--red)"/></g>`;
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true" focusable="false">${s}</svg>`;
}

/* ---------- hero title ---------- */
const DOTS = { R: [34, 33], C: [66, 50], O: [50, 50], P: [40, 33], N: [72, 66] };
const letters = [];
[['.line-a', 'RICK'], ['.line-b', 'ORPHEN']].forEach(([sel, word]) => {
  const line = $(sel);
  [...word].forEach((c, i) => {
    const ch = document.createElement('span');
    ch.className = 'ch';
    ch.textContent = c;
    let dot = null;
    const slot = word === 'ORPHEN' && c === 'O';
    if (slot) ch.classList.add('o-slot'); // the eye itself is this letter
    ch.style.setProperty('--i', letters.length);
    if (DOTS[c] && !slot && !(c === 'R' && word === 'ORPHEN')) {
      dot = document.createElement('i');
      dot.style.setProperty('--dx', DOTS[c][0] + '%');
      dot.style.setProperty('--dy', DOTS[c][1] + '%');
      ch.append(dot);
    }
    line.append(ch);
    letters.push({ ch, dot, slot, ph: letters.length * 1.7 + i });
  });
});

/* ---------- works list ---------- */
const OFF = [0.15, 0.7, 0.0, 1.0, 0.35, 0.8, 0.5, 0.05, 0.9, 0.25];
const groupsEl = $('#work-groups');
Object.entries(groups).forEach(([key, g]) => {
  const list = works.filter((w) => w.group === key);
  const sec = document.createElement('section');
  sec.className = 'group';
  sec.setAttribute('aria-labelledby', `g-${key}`);
  sec.innerHTML = `<header class="group-head"><h3 id="g-${key}">${g.label}</h3><p>${g.note}</p><span class="count" aria-label="${list.length} 件">${list.length}</span></header><ul></ul>`;
  const ul = $('ul', sec);
  list.forEach((w, k) => {
    const i = works.indexOf(w);
    const li = document.createElement('li');
    li.style.setProperty('--k', k);
    li.innerHTML = `<button type="button" class="row" data-id="${w.id}" aria-label="${w.name}、${w.kind}。くわしく見る">
      <span class="row-sigil">${sigil(w.id)}</span>
      <span class="row-name" data-scramble aria-hidden="true" style="--off:${OFF[i % OFF.length]}">${w.name}</span>
      <span class="row-kind" aria-hidden="true"><b class="row-lead">${w.lead}</b><span>${w.kind}</span></span>
      <span class="row-more" aria-hidden="true">
        ${w.num ? `<span class="row-num"><b>${w.num[0]}</b><span>${w.num[1]}</span><em>${w.num[2]}</em></span>` : `<span class="row-num lead-only"><em>${w.lead}</em></span>`}
        ${w.flow ? `<span class="chips">${w.flow.map((s) => `<span>${s}</span>`).join('')}</span>` : ''}
      </span>
    </button>`;
    ul.append(li);
  });
  groupsEl.append(sec);
});
const eyesEl = $('.eyes');
eyesEl.innerHTML = Array.from({ length: 8 }, (_, i) => sigil('eye' + i * 7)).join('');

/* ---------- 3D ---------- */
// three.js is the heavy part, so it arrives after the first paint; the closed lids of the opening cover the wait
let scene = null;
const sceneReady = import('./scene.js')
  .then(({ createScene }) => {
    scene = createScene($('#gl'), works, { reducedMotion: reduced });
    scene.setNonsense(n);
    scene.setTheme(root.dataset.theme);
    scene.onLabels(onLabels);
    scene.onBlink(() => sound.blink());
    window.rickEye = scene; // try rickEye.blink() in the console
  })
  .catch(() => root.classList.add('no-webgl'));

/* ---------- labels that ride the satellites ---------- */
const labelEls = {};
const labelsEl = $('.labels');
works.forEach((w) => {
  const s = document.createElement('span');
  s.textContent = w.name;
  labelsEl.append(s);
  labelEls[w.id] = s;
});
let zone = 0;
let hoverSat = null; // the orbiting object under the pointer
let rowHi = null; // the row being hovered or focused
let labelsUntil = 0;
function onLabels(list) {
  const base = zone < 0.35 && !$('#sheet').open;
  const roll = performance.now() < labelsUntil;
  for (const l of list) {
    const el = labelEls[l.id];
    const show = base && (hoverSat === l.id || (roll && l.front));
    el.style.opacity = show ? 1 : 0;
    if (show) el.style.transform = `translate(${l.x + 16}px, ${l.y - 5}px)`;
  }
}

/* ---------- 訳わからなさ dial ---------- */
const dial = $('#dial');
const dialOut = $('#dial-out');
const dialState = $('#dial-state');
let n = 0.35;
let lastPct = -1;
function setN(v, fromUser = true) {
  n = Math.max(0, Math.min(1, v));
  const pct = Math.round(n * 100);
  // the dial runs through the whole page: 0 is the tidy official version, 80 and up lets the honest scribbles out
  root.classList.toggle('sane', pct === 0 && !reduced);
  root.classList.toggle('honest', pct >= 80);
  if (pct !== lastPct && pct % 3 === 0) sound.tick(n);
  lastPct = pct;
  root.style.setProperty('--n', n.toFixed(3));
  dialOut.textContent = pct;
  dialState.textContent = pct === 0 ? 'Sane' : pct < 40 ? 'Still readable' : pct < 80 ? 'Getting weird' : pct < 100 ? 'Unreadable' : 'Pilot on deck';
  if (!fromUser) dial.value = pct;
  scene?.setNonsense(n);
  cvCheck();
}
dial.addEventListener('input', () => setN(dial.value / 100));
$('#calm').addEventListener('click', () => setN(0, false));
setN(reduced ? 0 : 0.35, false);

/* ---------- scramble ---------- */
const POOL_JA = 'アカサタナハマヤラワヰヱ〒※◎●○▲▽◆□';
const POOL_EN = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789&?';
const scr = $$('[data-scramble]');
scr.forEach((el) => {
  el.dataset.text = el.textContent;
  const h = el.closest('h2');
  if (h && !h.hasAttribute('aria-label')) h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ''));
  if (h) el.setAttribute('aria-hidden', 'true');
});
const junk = (c) => {
  if (c === ' ' || c === '.' || c === '-') return c;
  const pool = /[ -~]/.test(c) ? POOL_EN : POOL_JA;
  return pool[Math.floor(Math.random() * pool.length)];
};
function decode(el, ms = 650) {
  if (reduced) return;
  const text = el.dataset.text;
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min((now - t0) / ms, 1);
    const keep = Math.floor(p * text.length);
    el.textContent = text.slice(0, keep) + [...text.slice(keep)].map(junk).join('');
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = text;
  };
  requestAnimationFrame(step);
}
function glitch(el, count, ms = 240) {
  if (el.dataset.busy) return;
  const text = el.dataset.text;
  const arr = [...text];
  for (let i = 0; i < count; i++) {
    const k = Math.floor(Math.random() * arr.length);
    arr[k] = junk(arr[k]);
  }
  el.dataset.busy = '1';
  el.textContent = arr.join('');
  setTimeout(() => {
    el.textContent = text;
    delete el.dataset.busy;
  }, ms);
}
const visible = new Set();
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        if (!visible.has(e.target) && e.target.closest('h2')) decode(e.target);
        visible.add(e.target);
      } else visible.delete(e.target);
    }
  },
  { threshold: 0.4 }
);
scr.forEach((el) => io.observe(el));
if (!reduced) {
  setInterval(() => {
    if (document.hidden || $('#sheet').open || !visible.size || Math.random() > n * 0.75) return;
    const pool = [...visible];
    glitch(pool[Math.floor(Math.random() * pool.length)], Math.ceil(n * 4));
  }, 380);
}

/* ---------- work sheet ---------- */
const sheet = $('#sheet');
let current = 0;
function fill(i) {
  current = (i + works.length) % works.length;
  const w = works[current];
  const href = outbound(w.url);
  $('#sheet-group').textContent = `${groups[w.group].label} / ${groups[w.group].note}`;
  $('#sheet-name').textContent = w.name;
  $('#sheet-lead').textContent = w.lead;
  $('#sheet-body').textContent = w.body;
  $('#sheet-flow').innerHTML =
    (w.num && !w.cases ? `<p class="sheet-num"><b>${w.num[0]}</b><span>${w.num[1]}</span><em>${w.num[2]}</em></p>` : '') +
    (w.flow ? `<ol class="flow" aria-label="流れ">${w.flow.map((s) => `<li>${s}</li>`).join('')}</ol>` : '');
  $('#sheet-facts').innerHTML = w.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const act = $('#sheet-actions');
  act.innerHTML = w.url
    ? `<a class="btn" href="${href}" target="_blank" rel="noopener">${w.id === 'movie' ? '制作アーカイブを開く' : 'サイトを開く'}</a>`
    : '';
  const vis = $('#sheet-visual');
  if (w.shot) {
    vis.innerHTML = `<a class="shot" href="${href}" target="_blank" rel="noopener" aria-label="${w.name} の画面。サイトを開く">
      <img src="/shots/${w.shot}-ht.webp" alt="" />
      <img class="real" src="/shots/${w.shot}.webp" alt="${w.name} の画面" loading="lazy" />
    </a><p class="shot-note">${fine ? '網点にカーソルを乗せると、実際の画面になります。' : '画面を押すと、実際の画面になります。'}</p>`;
    if (!fine) {
      const a = $('.shot', vis);
      a.addEventListener('click', (e) => {
        if (!a.classList.contains('show')) {
          e.preventDefault();
          a.classList.add('show');
        }
      });
    }
  } else if (w.cases) {
    vis.innerHTML = `<span class="big-num" aria-hidden="true">${w.cases.length}</span>`;
  } else {
    vis.innerHTML = sigil(w.id, 'big-sigil');
  }
  $('#sheet-cases').innerHTML = w.cases
    ? `<header class="cases-head"><h3>事例</h3><p>${w.cases.length} 件</p></header>` +
      w.cases
        .map(
          (c) => `<article class="case${c.tall ? ' tall' : ''}">
        <video controls playsinline preload="none" poster="/video/${c.clips[0].src}.jpg" src="/video/${c.clips[0].src}.mp4" aria-label="${c.title}"></video>
        ${
          c.clips.length > 1
            ? `<div class="clips" role="group" aria-label="${c.title} の動画を選ぶ">${c.clips
                .map((k, n) => `<button type="button" data-src="${k.src}" aria-pressed="${n === 0}">${k.label}</button>`)
                .join('')}</div>`
            : ''
        }
        <span class="case-no">${c.no}</span>
        <h4>${c.title}</h4>
        <p class="case-spec">${c.spec}</p>
        <p class="case-note">${c.note}</p>
      </article>`
        )
        .join('')
    : '';
  history.replaceState(null, '', `#${w.id}`);
  sheet.scrollTop = 0;
}
function openSheet(i, ev) {
  if (ev && ev.clientX) {
    sheet.style.setProperty('--ox', `${ev.clientX}px`);
    sheet.style.setProperty('--oy', `${ev.clientY}px`);
  }
  fill(i);
  if (!sheet.open) { sheet.showModal(); sound.page(); }
  thumb.classList.remove('on');
}
// cases: one video plays at a time; clip buttons swap the source
const casesEl = $('#sheet-cases');
const stopVideos = (except) => $$('video', casesEl).forEach((v) => v !== except && v.pause());
casesEl.addEventListener('play', (e) => stopVideos(e.target), true);
casesEl.addEventListener('click', (e) => {
  const b = e.target.closest('.clips button');
  if (!b) return;
  const v = $('video', b.closest('.case'));
  $$('button', b.parentElement).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  v.poster = `/video/${b.dataset.src}.jpg`;
  v.src = `/video/${b.dataset.src}.mp4`;
  v.play().catch(() => {});
});
$('#sheet-close').addEventListener('click', () => sheet.close());
$('#sheet-prev').addEventListener('click', () => fill(current - 1));
$('#sheet-next').addEventListener('click', () => fill(current + 1));
sheet.addEventListener('close', () => {
  sound.pageBack();
  stopVideos();
  history.replaceState(null, '', location.pathname);
  $(`.row[data-id="${works[current].id}"]`)?.focus({ preventScroll: true });
});
sheet.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') fill(current + 1);
  if (e.key === 'ArrowLeft') fill(current - 1);
});

/* ---------- rows: hover thumbnail + satellite highlight ---------- */
const thumb = $('.thumb');
const thumbImg = $('img', thumb);
$$('.row').forEach((row) => {
  const i = works.findIndex((w) => w.id === row.dataset.id);
  const w = works[i];
  const on = () => {
    if (rowHi !== w.id) sound.hover();
    rowHi = w.id;
    scene?.highlight(w.id);
    if (fine && w.shot) {
      thumbImg.src = `/shots/${w.shot}-ht.webp`;
      thumb.classList.add('on');
    }
  };
  const off = () => {
    rowHi = null;
    scene?.highlight(actRow && actRow !== row ? actRow.dataset.id : null);
    thumb.classList.remove('on');
  };
  row.addEventListener('pointerenter', on);
  row.addEventListener('pointerleave', off);
  row.addEventListener('focus', on);
  row.addEventListener('blur', off);
  row.addEventListener('click', (e) => openSheet(i, e));
});

/* ---------- theme flip (the eye) ---------- */
let flipping = false;
function flip() {
  if (flipping) return;
  const next = root.dataset.theme === 'void' ? 'paper' : 'void';
  const apply = () => {
    root.dataset.theme = next;
    $('meta[name=theme-color]').content = next === 'void' ? '#000000' : '#D9DAD6';
    scene?.setTheme(next);
  };
  scene?.blink();
  sound.flip();
  if (reduced) return apply();
  flipping = true;
  root.classList.add('blink');
  setTimeout(apply, 170);
  setTimeout(() => {
    root.classList.remove('blink');
    flipping = false;
  }, 300);
}
$('#hint-flip').addEventListener('click', flip);

/* ---------- paper under the fingers: choosing a link turns a page, a button is a tap on the sheet ---------- */
addEventListener(
  'click',
  (e) => {
    const t = e.target instanceof Element && e.target.closest('a, button');
    if (!t || t.matches('.row, #hint-sound, #hint-flip, #sheet-close')) return; // these make their own sound
    if (t.matches('a, #sheet-prev, #sheet-next')) sound.page(t.matches('a[href^="#"], button') ? 1 : 0.8);
    else sound.tap();
  },
  true
);

/* ---------- hints: one tap shows each trick ---------- */
const easeIO = (a) => 0.5 - Math.cos(Math.PI * a) / 2;
$('#hint-dial').addEventListener('click', () => {
  const from = n;
  const to = n >= 0.995 ? 0.35 : 1;
  const t0 = performance.now();
  const step = (now) => {
    const a = Math.min(1, (now - t0) / 1300);
    setN(from + (to - from) * easeIO(a), false);
    if (a < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});
const soundBtn = $('#hint-sound');
soundBtn.addEventListener('click', () => {
  const v = sound.toggle();
  soundBtn.setAttribute('aria-pressed', String(v));
  $('#sound-label').textContent = v ? '音を止める' : '音を出す';
});

/* ---------- pointer ---------- */
const pet = $('.pet');
const P = { x: innerWidth / 2, y: innerHeight / 2, px: innerWidth / 2, py: innerHeight / 2, down: null };
const interactive = (t) => t instanceof Element && t.closest('a, button, input, label, dialog, .bar');
addEventListener('pointermove', (e) => {
  P.x = e.clientX;
  P.y = e.clientY;
  P.moved = true;
  scene?.setPointer((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (P.down && !P.down.blocked) {
    scene?.spin(e.clientX - P.down.lx);
    P.down.lx = e.clientX;
    P.down.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
  }
  if (fine && scene) {
    const free = !interactive(e.target);
    const s = free && zone < 0.6 ? scene.hitSat(e.clientX, e.clientY) : null;
    if (s !== hoverSat) {
      hoverSat = s;
      if (!rowHi) scene.highlight(s);
      if (s) sound.hover();
    }
    root.style.cursor = free && (s || scene.hitEye(e.clientX, e.clientY)) ? 'pointer' : '';
  }
});
addEventListener('pointerdown', (e) => {
  P.down = { x: e.clientX, y: e.clientY, lx: e.clientX, moved: 0, t: performance.now(), blocked: !!interactive(e.target) || root.classList.contains('intro') }; // a tap during the opening only skips it
});
addEventListener('pointerup', (e) => {
  const d = P.down;
  P.down = null;
  if (!d || d.blocked || !scene) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 8 || performance.now() - d.t >= 500) return;
  const s = zone < 0.6 ? scene.hitSat(e.clientX, e.clientY) : null;
  if (s) openSheet(works.findIndex((w) => w.id === s), e);
  else if (scene.hitEye(e.clientX, e.clientY)) flip();
});

/* ---------- hero bars: stripes that bend around the eye ---------- */
const bars = $('.bars');
const NB = 9;
const barPaths = Array.from({ length: NB }, () => {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  bars.append(p);
  return p;
});
function drawBars(t) {
  const box = bars.getBoundingClientRect();
  if (box.bottom < 0 || !scene) return;
  const tb = title.getBoundingClientRect();
  const e = scene.eyeScreen();
  const ex = e.x - box.left;
  const ey = e.y - box.top;
  const R = e.r * 1.5;
  const top = tb.top - box.top;
  const floor = $('.hero-foot').getBoundingClientRect().top - box.top - 14;
  const period = tb.height / NB;
  // engraved hairlines at rest; the dial fattens them into op-art, and at 0 they are gone
  const thick = period * 0.52 * Math.pow(n, 1.35);
  if (thick < 0.6) {
    if (barPaths[0].hasAttribute('d')) barPaths.forEach((p) => p.removeAttribute('d'));
    return;
  }
  const W = box.width;
  // both edges of a line are pushed the same way (by where its middle lies), so a thin line stays thin as it bends round the eye
  const edge = (y0, i, mid) => {
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const x = (W * k) / 40;
      const dx = (x - ex) / R;
      const dy = (y0 - ey) / R;
      const push = Math.sign(mid - ey || 1) * R * 0.62 * Math.exp(-(dx * dx + dy * dy * 0.7));
      const wave = Math.sin(x * 0.006 + t * 0.8 + i * 0.9) * n * period * 0.45;
      pts.push(`${x.toFixed(1)} ${Math.min(y0 + push + wave, floor - (NB - i) * 3).toFixed(1)}`);
    }
    return pts;
  };
  for (let i = 0; i < NB; i++) {
    const y = top + period * i + (period - thick) / 2;
    const a = edge(y, i, y + thick / 2);
    const b = edge(y + thick, i, y + thick / 2).reverse();
    barPaths[i].setAttribute('d', `M${a.join('L')}L${b.join('L')}Z`);
  }
}

/* ---------- the pilot (hand-drawn, appears at 100, stays until the dial drops below 80) ---------- */
const pilot = createPilot();
const ptr = { x: 0, y: 0, px: -999, py: -999, speed: 0 };
let jolt = false;
let lastFlinch = 0;
addEventListener('pointermove', (e) => {
  ptr.x = (e.clientX / innerWidth) * 2 - 1;
  ptr.y = -(e.clientY / innerHeight) * 2 + 1;
  ptr.speed = ptr.speed * 0.6 + Math.hypot(e.clientX - ptr.px, e.clientY - ptr.py) * 0.4;
  ptr.px = e.clientX;
  ptr.py = e.clientY;
  // something rushing at an eye makes it blink
  if (fine && scene && ptr.speed > 70 && performance.now() - lastFlinch > 1400 && scene.hitEye(e.clientX, e.clientY)) {
    lastFlinch = performance.now();
    scene.blink();
  }
});
dial.addEventListener('input', () => (jolt = true));

/* ---------- telemetry ---------- */
const tPupil = $('#t-pupil');
const tGaze = $('#t-gaze');
const tTime = $('#t-time');
const tTime2 = $('#t-time2'); // the same count, once more, at the very end of the page
const t0 = performance.now();
const sgn = (v) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2);
function drawTele() {
  if (!scene) return;
  const g = scene.gaze();
  tPupil.textContent = `${(2 + g.pupil * 7).toFixed(1)} mm`;
  tGaze.textContent = `${sgn(g.x)} / ${sgn(g.y)}`;
  const s = Math.floor((performance.now() - t0) / 1000);
  tTime.textContent = tTime2.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/* ---------- frame loop ---------- */
const secs = ['.hero', '#works', '#about', '#career', '#contact'].map((s) => $(s));
const title = $('.hero-title');
let pupils = [];
const refreshPupils = () => (pupils = $$('.pupil'));
refreshPupils();
new MutationObserver(refreshPupils).observe($('#sheet-visual'), { childList: true });

function zoneNow() {
  const vh = innerHeight;
  let z = 0;
  for (let i = 1; i < secs.length; i++) {
    const top = secs[i].getBoundingClientRect().top;
    const u = Math.max(0, Math.min(1, (vh - top) / vh));
    z = Math.max(z, i - 1 + u * u * (3 - 2 * u));
    if (u < 1) break;
  }
  return z;
}

let tick = 0;
/* where the eye belongs in the hero: on a phone, the room the layout leaves (.hero-stage); otherwise the O of ORPHEN */
const stageEl = $('.hero-stage');
const slotEl = $('.o-slot');
let pilotOut = false;
function stageNow() {
  const b = stageEl.getBoundingClientRect();
  if (b.height >= 40) return { x: b.left + b.width / 2, y: b.top + b.height / 2, d: Math.min(b.width, b.height) };
  const s = slotEl.getBoundingClientRect();
  if (!s.width) return null;
  // the slot is one line tall (0.84em), so its height gives the type size without asking for computed style
  return { x: s.left + s.width / 2, y: s.top + s.height * 0.5, d: (s.height / 0.84) * 1.16 };
}

/* works: one row is always "being read" — the hovered one, or else the one nearest the reading line as the list scrolls */
const rowEls = $$('.row');
let actRow = null;
function readingRow() {
  let pick = null;
  if (zone > 0.55 && zone < 1.95) {
    const line = innerHeight * 0.46;
    let best = innerHeight * 0.32; // only rows near the line count
    for (const r of rowEls) {
      const b = r.getBoundingClientRect();
      if (b.bottom < 0 || b.top > innerHeight) continue;
      const d = Math.abs((b.top + b.bottom) / 2 - line) - (r === actRow ? 28 : 0); // a little stickiness, so it doesn't flicker between two
      if (d < best) { best = d; pick = r; }
    }
  }
  if (rowHi) pick = rowEls.find((r) => r.dataset.id === rowHi) || pick;
  if (pick === actRow) return;
  actRow?.classList.remove('act');
  pick?.classList.add('act');
  actRow = pick;
  if (!hoverSat) scene?.highlight(pick ? pick.dataset.id : null); // its object swells in orbit
}

/* scrolling: the eye glances the way the page is going, the paper rustles, and a new section turns a page */
let lastSY = scrollY;
let scrollAcc = 0;
let lastSec = -1;
function scrollFeel() {
  const dy = scrollY - lastSY;
  lastSY = scrollY;
  if (dy) {
    scene?.addScroll(dy / innerHeight);
    scrollAcc += Math.abs(dy);
    if (scrollAcc > 340) {
      sound.rustle(Math.min(1, Math.abs(dy) / 70));
      scrollAcc = 0;
    }
  }
  const sec = Math.round(zone);
  if (sec !== lastSec) {
    if (lastSec >= 0) sound.page(0.55);
    lastSec = sec;
  }
}

const progEl = $('.prog');
const navLinks = { 1: $('.bar nav a[href="#works"]'), 2: $('.bar nav a[href="#about"]'), 3: $('.bar nav a[href="#career"]'), 4: $('.bar nav a[href="#contact"]') };
let navOn = 0;
let progLast = -1;
function wayfinding() {
  // a red line under the bar for how far down the page we are, and a dot under the section we are in
  const max = document.documentElement.scrollHeight - innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
  if (Math.abs(p - progLast) > 0.0005) {
    progLast = p;
    progEl.style.transform = `scaleX(${p.toFixed(4)})`;
  }
  const idx = zone < 0.5 ? 0 : Math.min(4, Math.round(zone));
  if (idx !== navOn) {
    navLinks[navOn]?.classList.remove('on');
    navLinks[idx]?.classList.add('on');
    navOn = idx;
  }
}

function loop(now) {
  zone = zoneNow();
  wayfinding();
  scrollFeel();
  if (tick % 4 === 0) readingRow();
  scene?.setZone(zone);
  scene?.setStage(stageNow());
  if (!sheet.open) scene?.frame(now); // nothing of the 3D is visible behind a full-screen sheet

  const t = now / 1000;
  if (zone < 1 && !reduced) drawBars(t);
  if (tick % 6 === 0) drawTele();
  ptr.speed *= 0.9;
  // he stays out of the résumé section: his double is already at work there
  const out = pilot(now, scene ? scene.seatScreen() : null, ptr, { summon: n >= 0.995 && !reduced, keep: n >= 0.8, hide: sheet.open || (zone > 2.45 && zone < 3.8), quiet: zone > 0.12, jolt: jolt && n < 0.995 });
  if (out && !pilotOut) sound.pop();
  pilotOut = out;
  jolt = false;
  scene?.setPilot(out);
  // hero letters drift with the dial
  if (!reduced && zone < 1) {
    const fs = parseFloat(getComputedStyle(title).fontSize);
    for (const l of letters) {
      if (l.slot) continue; // the eye sits here, so this letter holds still
      const a = n * fs * 0.075;
      const x = Math.sin(t * 0.7 + l.ph) * a;
      const y = Math.cos(t * 0.55 + l.ph * 1.3) * a;
      const r = Math.sin(t * 0.4 + l.ph * 0.7) * 9 * n * n;
      l.ch.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
      if (l.dot) {
        const d = (0.02 + n * 0.3) * fs;
        l.dot.style.transform = `translate(-50%, -50%) translate(${(Math.cos(t * 1.1 + l.ph) * d).toFixed(1)}px, ${(Math.sin(t * 0.9 + l.ph * 2) * d).toFixed(1)}px)`;
      }
    }
  } else {
    for (const l of letters) if (l.dot) l.dot.style.transform = 'translate(-50%, -50%)';
  }

  // every generated mark watches the pointer
  if (++tick % 2 === 0) {
    for (const g of pupils) {
      const svg = g.ownerSVGElement;
      const b = svg.getBoundingClientRect();
      if (b.bottom < 0 || b.top > innerHeight || b.width === 0) continue;
      const dx = P.x - (b.left + b.width / 2);
      const dy = P.y - (b.top + b.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      const m = Math.min(9, d / 30);
      g.setAttribute('transform', `translate(${((dx / d) * m).toFixed(1)} ${((dy / d) * m).toFixed(1)})`);
    }
  }

  // followers
  P.px += (P.x - P.px) * 0.18;
  P.py += (P.y - P.py) * 0.18;
  if (fine) {
    pet.style.transform = `translate(${P.px.toFixed(1)}px, ${P.py.toFixed(1)}px)`;
    if (thumb.classList.contains('on')) {
      const w = thumb.offsetWidth;
      const h = thumb.offsetHeight;
      const x = Math.min(P.px + 28, innerWidth - w - 12);
      const y = Math.min(Math.max(P.py - h / 2, 70), innerHeight - h - 12);
      thumb.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(-3 + n * 8).toFixed(1)}deg)`;
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------- career: the résumé is part of the page; when it scrolls into view the pilot walks over it and scribbles ---------- */
var cv = null; // `var` on purpose: setN() runs before this line and must be able to ask
const careerEl = $('#career');
const scribbler = createScribbler(careerEl, {
  reduced,
  onWrite: (kind) => sound.scratch(kind === 'strike'),
  top: () => $('.bar').offsetHeight,
});
cv = { seen: false, started: false };
function cvCheck() {
  // at 0 the page shows the official version, so he waits until the dial moves
  if (!cv || cv.started || !cv.seen || (n === 0 && !reduced)) return;
  cv.started = true;
  scribbler.start();
}
new IntersectionObserver(
  (entries) => {
    if (entries.some((e) => e.isIntersecting)) cv.seen = true;
    cvCheck();
  },
  { rootMargin: '0px 0px -25% 0px' }
).observe($('.cv-head', careerEl));
$('#career-replay').addEventListener('click', () => {
  careerEl.scrollIntoView();
  cv.started = true;
  scribbler.start();
});

/* ---------- contact form ---------- */
const form = $('#contact-form');
const note = $('#form-note');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  if (d._honey) return;
  const btn = $('button', form);
  btn.disabled = true;
  btn.textContent = '送信中…';
  note.className = 'form-note';
  note.textContent = '';
  try {
    const r = await fetch('https://formsubmit.co/ajax/info@rickorphen.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name: d.name, email: d.email, message: d.message, _subject: `rickorphen.com からの相談（${d.name}）`, _template: 'table', _captcha: 'false' }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || String(j.success) !== 'true') throw new Error(j.message || String(r.status));
    form.reset();
    note.textContent = '送信しました。返信までお待ちください。';
  } catch (err) {
    note.className = 'form-note ng';
    note.textContent = '送信できませんでした。時間をおいてもう一度試すか、info@rickorphen.com へ直接メールしてください。';
  }
  btn.disabled = false;
  btn.textContent = '送信する';
});
/* ---------- deep link ---------- */
const fromHash = () => {
  const i = works.findIndex((w) => `#${w.id}` === location.hash);
  if (i >= 0) openSheet(i);
};
addEventListener('hashchange', fromHash);
fromHash();

/* ---------- rows arrive as they scroll into view ---------- */
const rowIO = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      rowIO.unobserve(e.target);
    }
  },
  { rootMargin: '0px 0px -8% 0px' }
);
$$('#work-groups li, .group-head').forEach((el) => (reduced ? el.classList.add('in') : rowIO.observe(el)));

/* ---------- opening: the lids part, the eye wakes, looks around, finds you; then the page arrives ---------- */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function opening() {
  if (!root.classList.contains('intro')) {
    labelsUntil = performance.now() + 2600;
    return;
  }
  await Promise.race([sceneReady, wait(2500)]); // slow line: open anyway, the eye joins when it arrives
  await Promise.race([document.fonts ? document.fonts.ready : null, wait(450)]);
  if (!root.classList.contains('intro')) return; // the 10-second safety in index.html got there first
  // The whole scene plays on every load — the fright is the point, and anyone in a hurry can skip it.
  const quick = false;

  let done = false;
  const skipOn = ['wheel', 'touchmove', 'keydown', 'pointerdown']; // anyone in a hurry can scroll, tap or press a key to skip it
  const finish = () => {
    if (done) return;
    done = true;
    skipOn.forEach((ev) => removeEventListener(ev, finish));
    scene?.holdLid(null);
    scene?.setIntro(0);
    root.classList.remove('intro', 'intro-open');
    labelsUntil = performance.now() + 3400; // roll call: each object says what it is, once
  };
  skipOn.forEach((ev) => addEventListener(ev, finish, { passive: true }));
  const beat = async (ms) => {
    await wait(ms);
    if (done) throw finish;
  };
  try {
    if (scene) {
      scene.setIntro(1, true);
      scene.holdLid(1);
      scene.setPointer(0, 0);
    }
    // let the scene draw the shut eye before the page's lids part — two frames, however slow the device
    // (frames do not come at all in a background tab, so a timer backs each wait up — the opening must never hang on black)
    await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), wait(250)]);
    await beat(60);
    root.classList.add('intro-open');
    if (!scene) {
      await beat(1150); // no 3D: just let the lids finish parting
      return finish();
    }
    // The opening is a small scene: the eye wakes up half asleep, blinks twice, checks left and right,
    // finds you — and gets a fright. Then it blinks once more and the page arrives.
    const lidTo = (from, to, ms) =>
      Promise.race([
        new Promise((res) => {
          const t0 = performance.now();
          const step = (now) => {
            const a = Math.min(1, (now - t0) / ms);
            if (!done) scene.holdLid(from + (to - from) * easeIO(a));
            a < 1 && !done ? requestAnimationFrame(step) : res();
          };
          requestAnimationFrame(step);
        }),
        wait(ms + 400),
      ]);
    await beat(quick ? 480 : 620);
    await lidTo(1, 0.5, 380); // half open: still sleepy
    if (done) return;
    await beat(quick ? 160 : 300);
    await lidTo(0.5, 0, 200);
    if (done) return;
    scene.holdLid(null);
    await beat(160);
    scene.blink(true); // pachi
    await beat(290);
    scene.blink(true); // pachi
    await beat(quick ? 380 : 420);
    if (!quick) {
      scene.setPointer(-0.85, 0.06); // left…
      await beat(440);
      scene.setPointer(0.85, 0.14); // …right…
      await beat(480);
    }
    // …and there you are: the real pointer if it has moved, otherwise straight ahead
    scene.setPointer(P.moved ? (P.x / innerWidth) * 2 - 1 : 0, P.moved ? -(P.y / innerHeight) * 2 + 1 : 0);
    if (!quick) {
      await beat(230);
      scene.surprise(); // !
      sound.pop();
      await beat(820);
    } else await beat(320);
    scene.blink();
    await beat(430);
    finish();
  } catch (e) {
    if (e !== finish) throw e;
  }
}
opening();
