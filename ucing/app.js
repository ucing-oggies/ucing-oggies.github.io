import { Brain } from './brain.js';
const $ = id => document.getElementById(id), cat = $('cat'), bubble = $('bubble'), floorEl = $('floor');
const COATS = ['oyen', 'mujair', 'telon'], skin = $('skin');
/** The body's share of the drawing's square, and how far down the paws are. */
const BODY = .56, FEET = .78;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const debug = location.hash === '#debug';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const brain = new Brain({ hour: () => new Date().getHours(), calm: reduced.matches });

const sheet = await (await fetch('cat/sheets.json')).json();
if (debug) window.brain = brain;
let W = 100, H = 100, C = 180, raf = 0, timer = 0, last = 0, bubbleEnd = 0;

function setFrame(el, i, w, h) { el.style.backgroundPosition = `${-(i % sheet.cols) * w}px ${-Math.floor(i / sheet.cols) * h}px`; }

function pickCoat(coat) {
  if (!COATS.includes(coat)) coat = coat === 'hitam' ? 'mujair' : 'oyen';
  const url = `url(cat/${coat}.webp)`, img = new Image();
  img.onload = () => { skin.style.backgroundImage = url; cat.style.visibility = 'visible'; document.querySelectorAll('.pose').forEach(p => p.style.backgroundImage = url); };
  img.src = `cat/${coat}.webp`;
  document.querySelectorAll('[data-coat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.coat === coat));
  store.set('coat', coat);
}

function layout() {
  C = innerWidth < 760 ? 176 : 232; W = H = C * BODY;
  cat.style.width = W + 'px'; cat.style.height = H + 'px';
  Object.assign(skin.style, { width: C + 'px', height: C + 'px', left: (W - C) / 2 + 'px', top: H - C * FEET + 'px' });
  brain.setBounds(document.documentElement.clientWidth, floorEl.getBoundingClientRect().top + 6 - H, W);
  draw();
}

function draw() {
  const a = sheet.anims[brain.anim];
  setFrame(skin, a.start + (brain.calm ? 0 : Math.floor(brain.time * a.fps) % a.count), C, C);
  cat.style.transform = `translate3d(${brain.x}px,${brain.y}px,0) scaleX(${brain.right ? 1 : -1})`;
  cat.classList.toggle('held', brain.state === 'held');
  if (bubbleEnd) placeBubble();
}
function placeBubble() {
  const bw = bubble.offsetWidth, x = Math.min(Math.max(brain.x + W / 2 - bw / 2, 6), document.documentElement.clientWidth - bw - 6);
  bubble.style.transform = `translate3d(${x}px,${Math.max(4, brain.y - bubble.offsetHeight - 4)}px,0)`;
}
function say(s, now) { bubble.textContent = s; bubble.style.visibility = 'visible'; bubbleEnd = now + 2200; placeBubble(); }

function step(now) {
  brain.tick(Math.min((now - last) / 1000, brain.moving ? .05 : 1)); last = now;
  const s = brain.takeSpeech(); if (s) say(s, now);
  if (bubbleEnd && now > bubbleEnd) { bubbleEnd = 0; bubble.style.visibility = 'hidden'; }
  draw(); plan();
}
/** Every frame while moving, otherwise just often enough for the next drawing. */
function plan() {
  cancelAnimationFrame(raf); clearTimeout(timer);
  if (document.hidden) return;
  if (brain.moving) raf = requestAnimationFrame(step);
  else timer = setTimeout(() => step(performance.now()), brain.calm ? 250 : 1000 / sheet.anims[brain.anim].fps);
}
/** Input happened: react now rather than at the next slow tick. */
function wake() { cancelAnimationFrame(raf); clearTimeout(timer); raf = requestAnimationFrame(step); }

// ---- the page: the cat follows the pointer or finger ----
let lastPoint = 0;
function point(e) { if (drag) return; brain.point(e.clientX, e.clientY); const n = performance.now(); if (!brain.moving && n - lastPoint > 60) { lastPoint = n; wake(); } }
addEventListener('pointermove', point, { passive: true });
addEventListener('pointerdown', e => { if (e.target !== cat) point(e); }, { passive: true });
addEventListener('touchmove', e => { const t = e.touches[0]; if (t) point(t); }, { passive: true });

// ---- the cat itself: tap, double-tap, drag, throw ----
let drag = null, lastTap = 0;
cat.addEventListener('pointerdown', e => {
  if (e.button || drag) return;
  cat.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, on: false, trail: [] };
  e.preventDefault();
});
cat.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.on && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) { drag.on = true; drag.ox = brain.x - e.clientX; drag.oy = brain.y - e.clientY; brain.grab(); }
  if (!drag.on) return;
  drag.trail.push([e.timeStamp, e.clientX, e.clientY]); while (e.timeStamp - drag.trail[0][0] > 100) drag.trail.shift();
  brain.drag(e.clientX + drag.ox, e.clientY + drag.oy); draw();
});
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (d.on) {
    const [a, b] = [d.trail[0], d.trail.at(-1)], dt = (b[0] - a[0]) / 1000, fresh = e.timeStamp - b[0] < 80 && dt > .01;
    brain.release(fresh ? (b[1] - a[1]) / dt : 0, fresh ? (b[2] - a[2]) / dt : 0);
  } else if (e.type === 'pointerup') {
    if (e.timeStamp - lastTap < 320) { lastTap = 0; brain.shoo(); } else { lastTap = e.timeStamp; brain.tap(); }
  }
  last = performance.now(); wake();
}
cat.addEventListener('pointerup', drop); cat.addEventListener('pointercancel', drop);

// ---- buttons ----
const told = s => { $('live').textContent = ''; requestAnimationFrame(() => $('live').textContent = s); };
document.querySelectorAll('[data-coat]').forEach(b => b.onclick = () => pickCoat(b.dataset.coat));
$('pet').onclick = () => { brain.tap(); told('Kucingnya senang.'); wake(); };
$('shoo').onclick = () => { brain.shoo(); told('Kucingnya minggir satu menit.'); wake(); };
function calm(on) { brain.setCalm(on); $('calm').textContent = on ? 'Ajak main' : 'Suruh diam'; wake(); }
$('calm').onclick = () => calm(!brain.calm);
reduced.addEventListener('change', () => calm(reduced.matches));

// ---- start ----
document.querySelectorAll('.pose').forEach(p => setFrame(p, sheet.anims[p.dataset.anim].start + +p.dataset.frame, 150, 150));
pickCoat(store.get('coat')); layout(); calm(reduced.matches);
addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => { last = performance.now(); plan(); });

let prompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; $('install').hidden = false; });
$('install').onclick = async () => { const p = prompt; prompt = null; $('install').hidden = true; await p?.prompt(); };
if (/iPhone|iPad/.test(navigator.userAgent)) $('install-text').textContent = 'Halaman ini bisa dipasang seperti aplikasi dan tetap jalan tanpa internet. Di Safari, ketuk Bagikan, lalu “Tambah ke Layar Utama”.';
if (matchMedia('(display-mode: standalone)').matches) $('install-text').textContent = 'Sudah terpasang. Kucingnya bisa diajak main tanpa internet.';
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
