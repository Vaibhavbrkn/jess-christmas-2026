"use strict";
/* ============================================================ living paintings: square scenes that pan with tilt or a drag */
const LAY = {
  bell: [.590, .000, .410, 1.000], drum: [.000, .090, .770, .910], group: [.129, .443, .771, .551], family: [.127, .086, .734, .826],
  pinata: [.418, .139, .219, .311], singers: [.111, .254, .617, .547],
};
const paintEl = $("#paint");
let view = null;

/* where the phone points, as a heading and an elevation in radians (from the rotation matrix, stable at any tilt) */
function oriMatrix(){
  const d = Math.PI / 180, a = ori.a * d, b = ori.b * d, g = ori.g * d;
  const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  /* device → world (x east, y north, z up), columns are the device axes */
  return [
    cA * cG - sA * sB * sG, -cB * sA, cA * sG + cG * sA * sB,
    cG * sA + cA * sB * sG, cA * cB, sA * sG - cA * cG * sB,
    -cB * sG, sB, cB * cG,
  ];
}
function screenAngle(){ const o = screen.orientation; return ((o && o.angle) || window.orientation || 0) * Math.PI / 180; }
function heading(){
  const R = oriMatrix(), s = screenAngle(), c = Math.cos(s), n = Math.sin(s);
  /* screen axes in world: right = X cos + Y sin, up = −X sin + Y cos (rotated by the screen angle) */
  const up = [-R[0] * n + R[1] * c, -R[3] * n + R[4] * c, -R[6] * n + R[7] * c];
  const fw = [-R[2], -R[5], -R[8]];
  const hx = fw[0] + up[0] * .9, hy = fw[1] + up[1] * .9;
  return { yaw: Math.atan2(hx, hy), pitch: Math.asin(clamp(fw[2], -1, 1)), R };
}
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

class View {
  constructor(def){
    this.def = Object.assign({ focus: [.5, .5], range: [0, 1], zoom: 1.07, sweep: 1.15 }, def);
    this.el = el("div", "pv");
    this.plate = el("img", "plate");
    this.plate.alt = "";
    this.plate.src = imgSrc(this.def.plate);
    this.el.append(this.plate);
    this.lays = {};
    for (const l of this.def.layers || []){
      const d = el("div", "lay"), i = el("img");
      i.alt = ""; i.src = imgSrc(l.src);
      const [x, y, w, h] = l.box || [0, 0, 1, 1];
      Object.assign(d.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, zIndex: l.z || 2 });
      if (l.origin) d.style.transformOrigin = l.origin;
      if (l.opacity != null) d.style.opacity = l.opacity;
      d.append(i); d._par = l.par || 0;
      this.el.append(d);
      this.lays[l.id] = d;
    }
    this.cx = this.def.focus[0]; this.cy = this.def.focus[1];
    this.want = { x: this.cx, y: this.cy, anim: null };
    this.user = { x: 0, y: 0 };
    this.zoomK = 1; this.zAnim = null;
    this.lastIn = 0; this.t0 = performance.now();
    this.prev = null;
    this.layout();
  }
  ready(){ return Promise.all([this.plate, ...Object.values(this.lays).map((d) => d.firstChild)].map((i) => i.decode ? i.decode().catch(() => {}) : null)); }
  layout(){
    const r = SR();
    this.W = r.width; this.H = r.height;
    this.S0 = Math.max(this.W, this.H) * this.def.zoom;
  }
  get S(){ return this.S0 * this.zoomK; }
  /* plate fraction → stage px */
  pt(fx, fy){ return { x: fx * this.S - this.px, y: fy * this.S - this.py }; }
  /* animate the story's wanted centre; the reader's own look is eased away so the target really is in view */
  look(fx, fy = this.want.y, ms = 2500){
    this.want.anim = { x0: this.want.x, y0: this.want.y, x1: fx, y1: fy, ux: this.user.x, uy: this.user.y, t0: performance.now(), ms: ms / SPEED };
  }
  zoomTo(k, ms = 2500, fx, fy){
    this.zAnim = { k0: this.zoomK, k1: k, t0: performance.now(), ms: ms / SPEED };
    if (fx != null) this.look(fx, fy, ms);
  }
  frame(now){
    const W = this.W, H = this.H;
    const a = this.want.anim;
    if (a){
      const k = clamp((now - a.t0) / a.ms, 0, 1), e = ease(k);
      this.want.x = lerp(a.x0, a.x1, e); this.want.y = lerp(a.y0, a.y1, e);
      this.user.x = a.ux * (1 - e); this.user.y = a.uy * (1 - e);
      if (k >= 1) this.want.anim = null;
    }
    const z = this.zAnim;
    if (z){
      const k = clamp((now - z.t0) / z.ms, 0, 1);
      this.zoomK = lerp(z.k0, z.k1, ease(k));
      if (k >= 1) this.zAnim = null;
    }
    const S = this.S;
    const hx = Math.min(.5, W / 2 / S), hy = Math.min(.5, H / 2 / S);
    const lo = Math.max(hx, this.def.range[0]), hi = Math.min(1 - hx, this.def.range[1]);
    /* idle: a slow drift so the painting is never still */
    const idle = now - this.lastIn > 3000 && !oriLive();
    const tt = (now - this.t0) / 1000;
    const drift = idle ? Math.sin(tt * .23) * .035 + Math.sin(tt * .11 + 1) * .02 : 0;
    let tx = this.want.x + this.user.x + drift, ty = this.want.y + this.user.y + (idle ? Math.sin(tt * .17) * .01 : 0);
    const cx = clamp(tx, lo, Math.max(lo, hi)), cy = clamp(ty, hy, 1 - hy);
    /* keep the reader's offset from running past the edges */
    this.user.x += cx - tx; this.user.y += cy - ty;
    this.cx += (cx - this.cx) * .09; this.cy += (cy - this.cy) * .09;
    this.px = this.cx * S - W / 2; this.py = this.cy * S - H / 2;
    const br = 1 + Math.sin(tt * .09) * .006;
    this.el.style.width = this.el.style.height = `${S}px`;
    this.el.style.transform = `translate3d(${-this.px}px, ${-this.py}px, 0) scale(${br})`;
    for (const d of Object.values(this.lays)){
      if (d._par) d.style.translate = `${-(this.cx - this.def.focus[0]) * S * d._par}px ${-(this.cy - .5) * S * d._par * .6}px`;
    }
  }
  input(dyaw, dpitch){
    this.user.x += dyaw / this.def.sweep;
    this.user.y -= dpitch / (this.def.sweep * 1.4);
    this.lastIn = performance.now();
  }
  drag(dx, dy){
    this.user.x -= dx / this.S; this.user.y -= dy / this.S;
    this.lastIn = performance.now();
  }
  /* a soft light painted onto the scene at a point (fractions), size as a fraction of the plate */
  glow(fx, fy, size, { color, z = 5, blend = "screen" } = {}){
    const g = el("div", "glow");
    Object.assign(g.style, { left: `${fx * 100}%`, top: `${fy * 100}%`, width: `${size * 100}%`, height: `${size * 100}%`, zIndex: z, mixBlendMode: blend });
    if (color) g.style.background = `radial-gradient(circle, ${color[0]}, ${color[1]} 38%, transparent 70%)`;
    this.el.append(g);
    return g;
  }
  add(node, z = 4){ node.style.zIndex = z; this.el.append(node); return node; }
}

let viewRaf = 0, lastH = null;
function viewLoop(now){
  viewRaf = requestAnimationFrame(viewLoop);
  if (oriLive()){
    const h = heading();
    if (lastH){
      const dy = wrapA(h.yaw - lastH.yaw), dp = h.pitch - lastH.pitch;
      if (Math.abs(dy) < .5 && Math.abs(dp) < .5 && view) view.input(dy, dp);
    }
    lastH = h;
  } else lastH = null;
  if (view) view.frame(now);
  if (view && view.prev) view.prev.frame(now);
}
/* show a painting, cross-fading from the one before */
async function showView(def, { fade = 1100 } = {}){
  const v = new View(def), old = view;
  paintEl.append(v.el);
  await Promise.race([v.ready(), wait(5000)]);
  if (old){ v.cx = v.want.x; v.cy = v.want.y; }
  view = v; v.prev = old;
  v.el.style.transition = `opacity ${fade / SPEED}ms ease`;
  v.frame(performance.now());
  requestAnimationFrame(() => v.el.classList.add("on"));
  if (!viewRaf) viewRaf = requestAnimationFrame(viewLoop);
  if (old) setTimeout(() => { old.el.remove(); if (v.prev === old) v.prev = null; }, fade / SPEED + 200);
  return v;
}
function clearView(fade = 900){
  const old = view;
  view = null;
  if (!old) return;
  old.el.style.transition = `opacity ${fade / SPEED}ms ease`;
  old.el.classList.remove("on");
  setTimeout(() => old.el.remove(), fade / SPEED + 100);
}
addEventListener("resize", () => { if (view) view.layout(); });

/* dragging a finger across the painting looks around it too */
let dragP = null;
stage.addEventListener("touchstart", (e) => { if (e.touches.length === 1) dragP = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
stage.addEventListener("touchmove", (e) => {
  if (!dragP || !view || e.touches.length !== 1) return;
  const t = e.touches[0];
  view.drag(t.clientX - dragP.x, t.clientY - dragP.y);
  dragP = { x: t.clientX, y: t.clientY };
}, { passive: true });
stage.addEventListener("touchend", () => { dragP = null; }, { passive: true });
let mouseP = null;
stage.addEventListener("mousedown", (e) => { mouseP = { x: e.clientX, y: e.clientY }; });
addEventListener("mousemove", (e) => { if (mouseP && view && e.buttons){ view.drag(e.clientX - mouseP.x, e.clientY - mouseP.y); mouseP = { x: e.clientX, y: e.clientY }; } });
addEventListener("mouseup", () => { mouseP = null; });

/* ============================================================ small animation helpers */
function anim(node, frames, opt){
  const a = node.animate(frames, Object.assign({ fill: "forwards" }, opt, { duration: (opt.duration || 1000) / SPEED, delay: (opt.delay || 0) / SPEED }));
  return a;
}
const finished = (a) => live(a.finished.catch(() => {}));
function fadeIn(node, ms = 1000, to = 1){ return anim(node, [{ opacity: getComputedStyle(node).opacity }, { opacity: to }], { duration: ms, easing: "ease" }); }

/* a swallow that flaps along a path given as [fx, fy] points on the plate */
function swallow(v, path, ms = 6000, size = .16){
  const box = el("div", "swal"), a = el("img"), b = el("img");
  a.src = imgSrc("swallow1"); b.src = imgSrc("swallow2"); b.style.opacity = 0;
  [a, b].forEach((i) => { i.style.width = `${size * v.S0}px`; i.alt = ""; });
  box.append(a, b);
  v.add(box, 7);
  const t0 = performance.now(), dur = ms / SPEED, n = path.length - 1;
  const at = (k) => {
    const s = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(s)), f = s - i;
    const p0 = path[Math.max(0, i - 1)], p1 = path[i], p2 = path[i + 1], p3 = path[Math.min(n, i + 2)];
    const cr = (q0, q1, q2, q3) => .5 * (2 * q1 + (-q0 + q2) * f + (2 * q0 - 5 * q1 + 4 * q2 - q3) * f * f + (-q0 + 3 * q1 - 3 * q2 + q3) * f * f * f);
    return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), p1[2] != null ? lerp(p1[2], p2[2] ?? p1[2], f) : 1];
  };
  return new Promise((res) => {
    const step = (now) => {
      const k = (now - t0) / dur;
      if (k >= 1 || !box.isConnected){ box.remove(); return res(); }
      const [x, y, sc] = at(k), [x2] = at(k + .01);
      const flip = x2 < x ? -1 : 1, flap = Math.floor(now / 110) % 2;
      a.style.opacity = flap ? 0 : 1; b.style.opacity = flap ? 1 : 0;
      box.style.left = `${x * 100}%`; box.style.top = `${y * 100}%`;
      box.style.transform = `scale(${flip * sc}, ${sc})`;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/* the Vizag compound gate: two wrought-iron leaves drawn in code, hung between the painted pillars */
function gateSVG(side){
  const bars = [];
  for (let i = 0; i < 9; i++){
    const x = 14 + i * 22;
    bars.push(`<line x1="${x}" y1="38" x2="${x}" y2="392"/>`, `<path d="M${x - 5} 40 L${x} 14 L${x + 5} 40 Z" class="tip"/>`);
  }
  const scroll = (cx, cy) => `<path d="M${cx - 30} ${cy} c0-16 22-16 22 0 s-14 14-14 4" /><path d="M${cx + 30} ${cy} c0-16 -22-16 -22 0 s14 14 14 4" />`;
  return `<svg viewBox="0 0 210 420" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ir${side}" x1="0" x2="1"><stop offset="0" stop-color="#1b1a1f"/><stop offset=".5" stop-color="#3a3540"/><stop offset="1" stop-color="#17161b"/></linearGradient></defs>
    <g fill="none" stroke="url(#ir${side})" stroke-width="5.5" stroke-linecap="round">
      ${bars.join("")}
      <rect x="6" y="40" width="198" height="352" rx="4" stroke-width="9"/>
      <line x1="6" y1="150" x2="204" y2="150" stroke-width="7"/>
      <line x1="6" y1="330" x2="204" y2="330" stroke-width="7"/>
      ${scroll(60, 120)}${scroll(150, 120)}
      <circle cx="105" cy="240" r="34" stroke-width="6"/><circle cx="105" cy="240" r="12" stroke-width="5"/>
    </g>
    <g fill="#d9a642" stroke="none"><circle cx="105" cy="240" r="5"/>${side === "l" ? '<rect x="192" y="220" width="10" height="38" rx="3"/>' : '<rect x="8" y="220" width="10" height="38" rx="3"/>'}</g>
    <style>.tip{ fill:#2a2730; stroke:none; }</style>
  </svg>`;
}
function makeGate(v){
  const g = el("div", "gate");
  Object.assign(g.style, { left: "11.5%", top: "47%", width: "78.5%", height: "50%" });
  const l = el("div", "leaf l", gateSVG("l")), r = el("div", "leaf r", gateSVG("r"));
  g.append(l, r);
  v.add(g, 9);
  return { g, l, r };
}
