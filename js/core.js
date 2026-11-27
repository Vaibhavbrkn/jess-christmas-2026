"use strict";
/* ============================================================ basics */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const Q = location.search;
const flag = (n) => new RegExp(`[?&]${n}\\b`).test(Q);
const MUTE = flag("mute"), FAST = flag("fast"), NOCAM = flag("nocam"), NOGYRO = flag("nogyro");
const AT = +((Q.match(/[?&]at=(\d+)/) || [])[1] || 0);
const SPEED = FAST ? 5 : 1;
const stage = $("#stage");
function el(tag, cls, html){
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
const SR = () => stage.getBoundingClientRect();
const imgCache = new Map();
function img(name){
  if (!imgCache.has(name)) imgCache.set(name, new Promise((res) => {
    const i = new Image();
    i.decoding = "async";
    i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i));
    i.onerror = () => res(i);
    i.src = name.includes("/") ? name : `img/${name}.webp`;
  }));
  return imgCache.get(name);
}
const imgSrc = (name) => `img/${name}.webp`;

/* ============================================================ scenes can be abandoned (Android back) */
/* every wait in a scene goes through live(): when the scene changes, the old scene's waits reject with ABORT,
   so its remaining steps never run */
const ABORT = { abort: true };
let EP = 0;
const pend = new Set();
function live(p){
  const e = EP;
  return new Promise((res, rej) => {
    const k = () => rej(ABORT);
    pend.add(k);
    p.then((v) => { pend.delete(k); e === EP ? res(v) : rej(ABORT); }, (er) => { pend.delete(k); rej(er); });
  });
}
function newEpoch(){ EP++; const ks = [...pend]; pend.clear(); ks.forEach((k) => k()); }
const sleep = (ms) => live(wait(ms / SPEED));

/* ============================================================ in-app browsers → the real browser */
const UA = navigator.userAgent, ANDROID = /Android/i.test(UA), IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|Twitter/i.test(UA) && !flag("stay");
if (IN_APP){
  const here = location.host + location.pathname + Q, out = $("#eOut");
  out.href = ANDROID
    ? `intent://${here}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(`https://${here}${Q ? "&" : "?"}stay`)};end`
    : `x-safari-https://${here}`;
  out.textContent = ANDROID ? "Open in Chrome ›" : "Open in Safari ›";
  $("#eWhere").textContent = ANDROID ? "Chrome" : "Safari";
  $("#eIos").innerHTML = ANDROID
    ? "If nothing happens, tap <b>⋮</b> at the top right, then <b>Open in Chrome</b>."
    : "If nothing happens, tap <b>•••</b> at the top right, then <b>Open in external browser</b>.";
  $("#escape").hidden = false;
  $("#eStay").addEventListener("click", () => { $("#escape").hidden = true; quiet(); });
  setTimeout(() => out.click(), 250);
}

/* ============================================================ taps */
/* right after something opens or closes, ignore taps for a moment: the second half of a double-tap,
   or an impatient extra tap, would otherwise land on whatever just appeared under the finger */
let quietT = 0, tapT = -1e9;
const quiet = (ms = 450) => { quietT = Math.max(quietT, performance.now() + ms); };
document.addEventListener("click", (e) => {
  const t = performance.now();
  if (t < quietT || (e.isTrusted && t - tapT < 600)){ e.stopImmediatePropagation(); e.preventDefault(); }
}, true);

/* A phone only makes a click if the finger barely moves (about 8px) and lifts quickly. A tap that slips a little,
   or a slow press, is silently dropped. So taps are read from the touches here, far more forgivingly,
   and the phone's own click is cancelled so nothing fires twice. */
const TAP = "button, [data-tap]";
const LAYER = ".layer, #stage";
const NEAR = [[0, -10], [0, 10], [-10, 0], [10, 0], [-9, -9], [9, -9], [-9, 9], [9, 9]];
const fingers = new Map();
function aim(x, y, n){
  if (n.closest(TAP)) return n;
  for (const [dx, dy] of NEAR){
    const m = document.elementFromPoint(x + dx, y + dy);
    if (m && m.closest(TAP)) return m;
  }
  return n;
}
document.addEventListener("touchstart", (e) => {
  if (e.touches.length === e.changedTouches.length) fingers.clear();
  for (const t of e.changedTouches){
    const n = t.target.closest ? t.target : t.target.parentElement;
    if (!n || n.closest("a[href]")) continue;
    const m = aim(t.clientX, t.clientY, n);
    fingers.set(t.identifier, { n: m, a: m.closest(TAP) || m, x: t.clientX, y: t.clientY, t0: performance.now(), slop: 30, far: false, long: false });
  }
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  for (const t of e.changedTouches){
    const f = fingers.get(t.identifier);
    if (f && Math.hypot(t.clientX - f.x, t.clientY - f.y) > f.slop) f.far = true;
  }
}, { passive: true });
document.addEventListener("touchend", (e) => {
  for (const t of e.changedTouches){
    const f = fingers.get(t.identifier);
    fingers.delete(t.identifier);
    if (!f || f.far || performance.now() - f.t0 > 2000) continue;
    if (e.cancelable) e.preventDefault();
    tap(f);
  }
}, { passive: false });
document.addEventListener("touchcancel", (e) => {
  for (const t of e.changedTouches){
    const f = fingers.get(t.identifier);
    fingers.delete(t.identifier);
    if (f && f.long && !f.far) tap(f);
  }
}, { passive: true });
/* a slow press turns into a long press: no menu, and it still counts as the tap she meant */
document.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  fingers.forEach((f) => (f.long = true));
});
function tap(f){
  tapT = performance.now();
  const a = f.a, n = f.n.isConnected ? f.n : a;
  if (!a.isConnected) return;
  const r = a.getBoundingClientRect();
  const x = Math.min(Math.max(f.x, r.left + 1), r.right - 1), y = Math.min(Math.max(f.y, r.top + 1), r.bottom - 1);
  const top = document.elementFromPoint(x, y);
  /* something that opened over it while the finger was down wasn't what she pressed */
  if (!top || !(a.contains(top) || (top.contains(a) && top.closest(LAYER) === a.closest(LAYER)))) return;
  n.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1, clientX: x, clientY: y }));
}
/* a button that appears where the last one was waits a moment, so a double tap can't hit it */
function holdBack(b, ms = 800){
  if (!b) return b;
  b.classList.add("wait");
  setTimeout(() => b.classList.remove("wait"), ms);
  return b;
}
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".wait"); if (b){ e.stopImmediatePropagation(); e.preventDefault(); } }, true);

/* ============================================================ tap coach: one clear "tap here" at a time */
const coach = $("#coach"), cLbl = $("#coachLbl"), cHand = $("#coachHand"), ringEl = $("#ring");
let cueT = null, cueText = "", cueOpt = {}, cueRaf = 0, cueAt = 0;
function cue(t, text, opt = {}){
  if (!t) return uncue();
  if (t !== cueT) cueAt = performance.now() + (opt.delay || 0);
  cueT = t; cueText = text; cueOpt = opt;
  if (!cueRaf) cueRaf = requestAnimationFrame(coachLoop);
}
function uncue(){
  cueT = null;
  coach.classList.remove("on"); ringEl.classList.remove("on");
  cancelAnimationFrame(cueRaf); cueRaf = 0;
}
function targetRect(t){
  if (typeof t === "function") t = t();
  if (!t) return null;
  if (t.getBoundingClientRect){
    if (!t.isConnected || !t.getClientRects().length) return null;
    const r = t.getBoundingClientRect();
    const cs = getComputedStyle(t);
    if (cs.visibility === "hidden" || +cs.opacity === 0) return null;
    return r;
  }
  const s = SR(), x = s.left + t.x, y = s.top + t.y, h = t.r || 24;
  return { left: x - h, right: x + h, top: y - h, bottom: y + h, width: 2 * h, height: 2 * h };
}
function coachLoop(){
  cueRaf = requestAnimationFrame(coachLoop);
  const r = cueT && performance.now() >= cueAt ? targetRect(cueT) : null;
  if (!r){ coach.classList.remove("on"); ringEl.classList.remove("on"); return; }
  if (cLbl.textContent !== cueText) cLbl.textContent = cueText;
  const s = SR(), w = coach.offsetWidth, h = coach.offsetHeight;
  const cx = r.left + r.width / 2 - s.left, cy = r.top + r.height / 2 - s.top;
  let place = cueOpt.place || "below";
  if (place === "below" && r.bottom - s.top + h + 6 > s.height - 8) place = "above";
  if (place === "above" && r.top - s.top - h - 6 < 8) place = "below";
  let y = place === "below" ? r.bottom - s.top + 4 : place === "center" ? r.top - s.top + r.height / 2 - h / 2 : r.top - s.top - h - 4;
  y = clamp(y, 8, s.height - h - 8);
  const x = clamp(cx - w / 2, 8, s.width - w - 8);
  coach.classList.toggle("above", place === "above");
  cHand.textContent = place === "above" ? "👇" : "👆";
  coach.style.transform = `translate(${x}px, ${y}px)`;
  coach.classList.add("on");
  if (cueOpt.ring){ ringEl.style.left = `${cx}px`; ringEl.style.top = `${cy}px`; ringEl.classList.add("on"); }
  else ringEl.classList.remove("on");
}

let toastT = 0;
function toast(msg, ms = 2600){
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), ms);
}

/* ============================================================ Android: back button */
const backStack = [];
let guard = 0, leaveT = 0, backDefault = null;
document.addEventListener("click", () => {
  if (guard >= 2) return;
  try { history.pushState({ cc: guard + 1 }, ""); guard++; } catch (e) {}
}, true);
addEventListener("popstate", () => {
  guard = Math.max(0, guard - 1);
  const f = backStack.pop();
  if (f){ quiet(); f(); return; }
  if (backDefault && backDefault()){ quiet(); return; }
  if (performance.now() - leaveT < 2500) return history.go(-(guard + 1));
  leaveT = performance.now();
  toast("Press back again to leave", 2400);
});
const onBack = (f) => { backStack.push(f); return () => { const i = backStack.lastIndexOf(f); if (i >= 0) backStack.splice(i, 1); }; };

/* ============================================================ particles over everything */
const fxc = $("#fx"), fx = { ctx: fxc.getContext("2d"), W: 0, H: 0, dpr: 1, parts: [], stars: null, motes: 0, mote: [], raf: 0 };
function fxResize(){
  const r = SR();
  fx.dpr = Math.min(2, devicePixelRatio || 1);
  fx.W = r.width; fx.H = r.height;
  fxc.width = Math.round(r.width * fx.dpr); fxc.height = Math.round(r.height * fx.dpr);
  fx.ctx.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
}
fxResize();
addEventListener("resize", () => { fxResize(); fxKick(); });
function sprite(size, draw){
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  return c;
}
const STAR4 = sprite(64, (g, s) => {
  const c = s / 2, gr = g.createRadialGradient(c, c, 0, c, c, c * .5);
  gr.addColorStop(0, "rgba(255,246,220,.9)"); gr.addColorStop(1, "rgba(255,220,150,0)");
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
  g.fillStyle = "#fff8e6"; g.beginPath();
  for (let i = 0; i < 8; i++){ const a = Math.PI / 4 * i - Math.PI / 2, r = i % 2 ? s * .07 : s * .5; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
  g.closePath(); g.fill();
});
const DOT = sprite(32, (g, s) => {
  const c = s / 2, gr = g.createRadialGradient(c, c, 0, c, c, c);
  gr.addColorStop(0, "rgba(255,250,235,1)"); gr.addColorStop(.35, "rgba(255,226,160,.7)"); gr.addColorStop(1, "rgba(255,200,120,0)");
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
const CONF = ["#ff4f7b", "#ffd23f", "#3ec7ff", "#7cf07a", "#ff9a3c", "#c77dff", "#ffffff"];
function fxKick(){ if (!fx.raf) fx.raf = requestAnimationFrame(fxLoop); }
let fxLast = 0;
function fxLoop(ts){
  fx.raf = 0;
  const dt = Math.min(.05, (ts - (fxLast || ts)) / 1000);
  fxLast = ts;
  const g = fx.ctx, W = fx.W, H = fx.H;
  g.clearRect(0, 0, W, H);
  let alive = false;
  if (fx.stars){
    alive = true;
    const t = ts / 1000;
    for (const s of fx.stars){
      const a = .35 + .65 * Math.pow(.5 + .5 * Math.sin(t * s.f + s.p), 3);
      g.globalAlpha = a * s.a;
      g.drawImage(s.big ? STAR4 : DOT, s.x * W - s.r, s.y * H - s.r, s.r * 2, s.r * 2);
    }
    g.globalAlpha = 1;
  }
  /* slow golden motes drifting up while fx.motes > 0 */
  const want = Math.round(fx.motes * (W * H) / 9000);
  while (fx.mote.length < want) fx.mote.push(newMote(true));
  if (fx.mote.length){
    alive = true;
    for (let i = fx.mote.length - 1; i >= 0; i--){
      const m = fx.mote[i];
      m.t += dt; m.y -= m.vy * dt; m.x += Math.sin(m.t * m.w + m.p) * m.sway * dt;
      if (m.y < -20){ if (fx.mote.length > want) fx.mote.splice(i, 1); else Object.assign(m, newMote(false)); continue; }
      g.globalAlpha = m.a * (.55 + .45 * Math.sin(m.t * 2.3 + m.p)) * Math.min(1, m.t / 1.5);
      g.drawImage(DOT, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
    }
    g.globalAlpha = 1;
  }
  for (let i = fx.parts.length - 1; i >= 0; i--){
    const p = fx.parts[i];
    p.t += dt;
    if (p.t >= p.life){ fx.parts.splice(i, 1); continue; }
    alive = true;
    if (p.t < 0) continue;
    p.vy += (p.g || 0) * dt; p.vx *= Math.pow(p.drag || 1, dt * 60); p.vy *= Math.pow(p.drag || 1, dt * 60);
    p.x += p.vx * dt; p.y += p.vy * dt;
    const k = p.t / p.life, a = p.fade === "in-out" ? Math.sin(Math.PI * k) : 1 - k * k;
    g.globalAlpha = clamp(a, 0, 1) * (p.a || 1);
    const r = p.r * (p.grow ? 1 + k * p.grow : 1);
    if (p.conf){
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot + p.spin * p.t); g.scale(1, Math.cos(p.t * p.flip));
      g.fillStyle = p.color; g.fillRect(-r, -r * .6, r * 2, r * 1.2); g.restore();
    } else if (p.text){
      g.font = p.font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = p.color || "#fff";
      g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 6; g.fillText(p.text, p.x, p.y); g.shadowBlur = 0; g.shadowColor = "transparent";
    } else if (p.img){
      g.save(); g.translate(p.x, p.y); g.rotate((p.spin || 0) * p.t); g.drawImage(p.img, -r, -r, r * 2, r * 2); g.restore();
    } else {
      g.fillStyle = p.color || "#fff"; g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;
  if (alive) fx.raf = requestAnimationFrame(fxLoop);
  else fxLast = 0;
}
function newMote(anywhere){
  const z = Math.random();
  return { x: rnd(0, fx.W), y: anywhere ? rnd(0, fx.H) : fx.H + rnd(5, 30), r: 2 + z * 5, vy: 8 + z * 22, sway: 6 + z * 10, w: rnd(.4, 1.1), p: rnd(0, 6.3), t: 0, a: .3 + z * .55 };
}
function fxMotes(level){ fx.motes = level; fxKick(); }
function fxSparkle(x, y, n = 14, { spread = 1, big = 1, up = 0 } = {}){
  for (let i = 0; i < n; i++){
    const a = rnd(0, Math.PI * 2), v = rnd(60, 220) * spread;
    fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: 40, drag: .94, r: rnd(6, 15) * big, life: rnd(.6, 1.3), t: 0, img: STAR4, spin: rnd(-2, 2) });
    if (i % 2) fx.parts.push({ x, y, vx: Math.cos(a) * v * .6, vy: Math.sin(a) * v * .6 - up, g: 30, drag: .95, r: rnd(1.2, 2.6), life: rnd(.7, 1.5), t: 0, color: "#ffe9b0" });
  }
  fxKick();
}
function fxConfetti(x, y, n = 70){
  for (let i = 0; i < n; i++){
    const a = rnd(-Math.PI, 0), v = rnd(120, 420);
    fx.parts.push({ conf: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, drag: .955, r: rnd(3, 6), life: rnd(1.8, 3), t: 0, color: pick(CONF), rot: rnd(0, 6), spin: rnd(-6, 6), flip: rnd(4, 12) });
  }
  fxKick();
}
/* lights coming on one after another across an area: [x0, y0, x1, y1] in stage px */
function fxTwinkles(box, n, over = 2.5, big = 1){
  for (let i = 0; i < n; i++){
    fx.parts.push({ x: rnd(box[0], box[2]), y: rnd(box[1], box[3]), vx: 0, vy: 0, r: rnd(4, 11) * big, life: rnd(.8, 1.6), t: -rnd(0, over), img: STAR4, fade: "in-out", spin: 0 });
  }
  fxKick();
}
/* sparks rising from a line, for a light that lifts away */
function fxRise(x, y, n = 30, w = 40){
  for (let i = 0; i < n; i++){
    fx.parts.push({ x: x + rnd(-w, w), y: y + rnd(-10, 10), vx: rnd(-14, 14), vy: rnd(-160, -60), g: -20, drag: .99, r: rnd(1.5, 4), life: rnd(1.2, 2.4), t: -rnd(0, .8), img: DOT, fade: "in-out" });
  }
  fxKick();
}
function fxStars(on, top = .8){
  fx.stars = on ? Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.pow(Math.random(), 1.4) * top, r: rnd(1, 3.2), big: Math.random() < .1, a: rnd(.4, 1), f: rnd(.6, 2.2), p: rnd(0, 6.3) })) : null;
  if (on) fx.stars.forEach((s) => { if (s.big) s.r = rnd(5, 9); });
  fxKick();
}
function fxClear(){ fx.parts.length = 0; fx.stars = null; fx.motes = 0; fx.mote.length = 0; fxKick(); }

/* ============================================================ captions, big words, waiting for taps */
const capEl = $("#cap"), capTxt = $(".txt", capEl), capBar = $(".bar", capEl);
let skipFn = null, anyTap = null, sayT0 = 0;
const readMs = (text) => clamp(1700 + text.replace(/<[^>]+>/g, "").length * 46, 2400, 6600);
function say(text, ms){
  ms = (ms || readMs(text)) / SPEED;
  capEl.classList.add("on");
  capTxt.innerHTML = text;
  sayT0 = performance.now();
  capBar.style.setProperty("--p", 0);
  return live(new Promise((res) => {
    let raf = 0;
    const done = () => { cancelAnimationFrame(raf); if (skipFn === skip) skipFn = null; res(); };
    const step = () => {
      const k = (performance.now() - sayT0) / ms;
      capBar.style.setProperty("--p", Math.min(1, k));
      if (k >= 1) return done();
      raf = requestAnimationFrame(step);
    };
    const skip = () => { if (performance.now() - sayT0 > 400) done(); };
    raf = requestAnimationFrame(step);
    skipFn = skip;
  }));
}
function hideCap(){ capEl.classList.remove("on"); }
async function lines(list){
  for (const l of list){
    if (typeof l === "function"){ await l(); continue; }
    const [text, ms] = Array.isArray(l) ? l : [l];
    await say(text, ms);
  }
  hideCap();
}
const wordsEl = $("#words");
/* a line in big serif in the middle of the screen; returns the element so it can be faded out later */
function words(html, cls = ""){
  const p = el("p", cls, html);
  wordsEl.append(p);
  requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add("on")));
  return p;
}
function clearWords(ms = 900){
  const ps = $$("p", wordsEl);
  ps.forEach((p) => p.classList.remove("on"));
  return wait(ms).then(() => ps.forEach((p) => p.remove()));
}
const whereEl = $("#where"), topEl = $("#top");
const where = (s) => { whereEl.textContent = s || ""; topEl.classList.toggle("on", !!s); };
/* wait for a tap on `target` (or anywhere on the screen if `anywhere`) with the yellow cue on it */
function waitTap(target, label, { anywhere = false, place, delay = 0, cueOn, ring = false } = {}){
  let done;
  const p = new Promise((res) => {
    const armT = performance.now() + delay;
    done = (e) => {
      if (performance.now() < armT) return;
      if (target) target.removeEventListener("click", done);
      if (anyTap === done) anyTap = null;
      uncue(); res(e);
    };
    if (target) target.addEventListener("click", done);
    if (anywhere) anyTap = done;
    cue(cueOn || target, label, { place, delay, ring });
  });
  return live(p);
}
/* taps on the open screen: skip the caption, or do the one thing the screen is waiting for */
stage.addEventListener("click", (e) => {
  if (e.target.closest("#panel, #start, #escape, #top")) return;
  if (anyTap) return anyTap(e);
  if (skipFn) skipFn();
});
const stagePt = (e) => { const s = SR(); return { x: e.clientX - s.left, y: e.clientY - s.top }; };

/* ============================================================ panels */
const panel = $("#panel");
function openPanel(node){
  panel.replaceChildren(node);
  panel.classList.add("on");
  quiet();
  return node;
}
function closePanel(){
  panel.classList.remove("on");
  quiet();
  return wait(500).then(() => { if (!panel.classList.contains("on")) panel.replaceChildren(); });
}

/* ============================================================ the phone's orientation, shared by paintings and camera */
const ori = { ok: false, a: 0, b: 0, g: 0, yaw: 0, pitch: 0, roll: 0, t: 0, abs: false };
let oriAsked = false;
function oriListen(){
  if (NOGYRO || oriAsked) return;
  oriAsked = true;
  const h = (e) => {
    if (e.alpha == null && e.beta == null) return;
    ori.a = e.alpha || 0; ori.b = e.beta || 0; ori.g = e.gamma || 0; ori.t = performance.now(); ori.ok = true;
  };
  addEventListener("deviceorientation", h);
}
/* must be called inside a tap on iPhone */
function oriPermission(){
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === "function"){
    return D.requestPermission().then((s) => { if (s === "granted") oriListen(); }).catch(() => {});
  }
  oriListen();
  return Promise.resolve();
}
const oriLive = () => ori.ok && performance.now() - ori.t < 1500;
