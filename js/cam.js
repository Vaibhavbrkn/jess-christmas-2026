"use strict";
/* ============================================================ her room: the rear camera, with things anchored to the room by the motion sensors */
const camEl = $("#cam"), camV = $("#camV"), camRoom = $("#camRoom"), worldEl = $("#world");
const CAM = { stream: null, live: false, painted: false, allowed: null, objs: new Set(), raf: 0, fixed: false };
const FOV_LONG = 66 * Math.PI / 180;
const TREE_H = 1.5, TREE_AR = 690 / 1108;
const ORN_AT = [[.507, .259], [.351, .404], [.663, .436], [.262, .591], [.529, .571], [.752, .633], [.440, .758]];

async function camOpen(){
  if (NOCAM || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    CAM.stream = s;
    camV.srcObject = s;
    const p = camV.play(); if (p && p.catch) p.catch(() => {});
    if (!camV.videoWidth) await Promise.race([new Promise((r) => camV.addEventListener("loadedmetadata", r, { once: true })), wait(3000)]);
    camRoom.hidden = true; camV.hidden = false;
    CAM.live = true; CAM.painted = false; CAM.allowed = true;
    camEl.classList.add("on");
    camKick();
    return true;
  } catch (e){
    CAM.allowed = false;
    return false;
  }
}
function camPainted(){
  camV.hidden = true;
  camRoom.src = imgSrc("r1-room"); camRoom.hidden = false;
  CAM.painted = true; CAM.live = false;
  camEl.classList.add("on");
  camKick();
}
function camClose(){
  if (CAM.stream){ CAM.stream.getTracks().forEach((t) => t.stop()); CAM.stream = null; }
  camV.srcObject = null;
  CAM.live = false;
  camEl.classList.remove("on");
}
/* sensors usable for anchoring? (otherwise things stay put on the screen) */
const anchored = () => oriLive() && !CAM.painted;

/* camera focal length in stage px, for object-fit: cover */
function camF(){
  const r = SR(), vw = camV.videoWidth || 720, vh = camV.videoHeight || 1280;
  const fv = Math.max(vw, vh) / 2 / Math.tan(FOV_LONG / 2);
  return fv * Math.max(r.width / vw, r.height / vh);
}
/* the phone's axes in the room, with the screen rotation applied: right, up, back (the camera looks along −back) */
function camAxes(){
  const R = oriMatrix(), s = screenAngle(), c = Math.cos(s), n = Math.sin(s);
  const X = [R[0], R[3], R[6]], Y = [R[1], R[4], R[7]], Z = [R[2], R[5], R[8]];
  const right = X.map((v, i) => v * c + Y[i] * n), up = X.map((v, i) => -v * n + Y[i] * c);
  return { right, up, back: Z };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function project(p, ax, f, W, H){
  const x = dot(p, ax.right), y = dot(p, ax.up), z = -dot(p, ax.back);
  if (z < .05) return null;
  return { x: W / 2 + f * x / z, y: H / 2 - f * y / z, d: z };
}
/* a direction in the room that is currently at screen point (sx, sy) */
function rayAt(sx, sy){
  const ax = camAxes(), r = SR(), f = camF();
  const x = (sx - r.width / 2) / f, y = -(sy - r.height / 2) / f;
  const v = [0, 1, 2].map((i) => ax.right[i] * x + ax.up[i] * y - ax.back[i]);
  const m = Math.hypot(...v);
  return v.map((q) => q / m);
}

/* the painted room (no camera): it shifts a little with tilt, and things are pinned to the painting */
let roomOff = { x: 0, y: 0 }, roomH0 = null;
function roomMap(){
  const r = SR(), iw = 768, ih = 1152, k = Math.max(r.width / iw, r.height / ih) * 1.08;
  const w = iw * k, h = ih * k;
  return { k, x0: (r.width - w) / 2 + roomOff.x, y0: (r.height - h) / 2 + roomOff.y, w, h };
}
const roomPt = (fx, fy) => { const m = roomMap(); return { x: m.x0 + fx * m.w, y: m.y0 + fy * m.h, k: m.k }; };

/* ------------------------------------------------------------ anchored things */
function camKick(){ if (!CAM.raf) CAM.raf = requestAnimationFrame(camLoop); }
function camLoop(){
  CAM.raf = 0;
  const r = SR(), W = r.width, H = r.height;
  if (CAM.painted){
    if (oriLive()){
      const h = heading();
      if (!roomH0) roomH0 = h;
      const tx = clamp(-wrapA(h.yaw - roomH0.yaw) * 160, -24, 24), ty = clamp((h.pitch - roomH0.pitch) * 160, -24, 24);
      roomOff.x += (tx - roomOff.x) * .08; roomOff.y += (ty - roomOff.y) * .08;
    } else {
      const t = performance.now() / 1000;
      roomOff.x = Math.sin(t * .21) * 10; roomOff.y = Math.sin(t * .13) * 6;
    }
    const m = roomMap();
    camRoom.style.transform = `translate(${roomOff.x}px, ${roomOff.y}px) scale(1.08)`;
    void m;
  }
  const ax = anchored() ? camAxes() : null, f = camF();
  for (const o of CAM.objs) o.place(ax, f, W, H);
  if (CAM.objs.size || CAM.painted) CAM.raf = requestAnimationFrame(camLoop);
}
function anchor(o){ CAM.objs.add(o); camKick(); return o; }
function unanchor(o){ CAM.objs.delete(o); if (o.el) o.el.remove(); }
function clearAnchors(){ for (const o of [...CAM.objs]) unanchor(o); }

/* the little light: `at` is a room direction (unit vector) at 1 m, or a painted-room point, or a screen point */
function makeLight(){
  const e = el("div", "orb", "<i></i><b></b>");
  worldEl.append(e);
  const o = { el: e, dir: null, room: [.5, .32], scr: [.5, .42], off: [0, 0, 0], scale: 1, wob: 1, screen: { x: -999, y: -999 } };
  o.place = (ax, f, W, H) => {
    const t = performance.now() / 1000;
    const wx = Math.sin(t * 1.3) * .03 * o.wob, wy = Math.sin(t * 1.7 + 1) * .025 * o.wob;
    let p = null, s = o.scale;
    if (ax && o.dir){
      const q = [o.dir[0] + o.off[0] + wx * ax.right[0], o.dir[1] + o.off[1] + wx * ax.right[1], o.dir[2] + o.off[2] + wy];
      p = project(q, ax, f, W, H);
      if (p) s *= clamp(1 / p.d, .3, 3);
    } else if (CAM.painted){
      const m = roomPt(o.room[0] + o.off[0] * .3 + wx * .4, o.room[1] - o.off[2] * .3 + wy * .4);
      p = m; s *= m.k * 1.2;
    } else {
      p = { x: (o.scr[0] + o.off[0] * .3 + wx * .4) * W, y: (o.scr[1] - o.off[2] * .3 + wy * .4) * H };
    }
    if (!p){ e.style.opacity = 0; return; }
    o.screen = p;
    e.style.opacity = 1;
    e.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) scale(${s})`;
  };
  return anchor(o);
}
/* put the light where the phone is pointing now, a little up and right of centre */
function aimLight(o, sx = .5, sy = .42){
  const r = SR();
  o.scr = [sx, sy];
  if (anchored()) o.dir = rayAt(r.width * sx, r.height * sy);
}
/* move the light's offset over time (in metres, room axes x east, y north, z up) */
function moveLight(o, to, ms, e = ease){
  const from = o.off.slice(), t0 = performance.now(), dur = ms / SPEED;
  return live(new Promise((res) => {
    const step = (now) => {
      const k = clamp((now - t0) / dur, 0, 1), q = e(k);
      o.off = from.map((v, i) => lerp(v, to[i], q));
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  }));
}
/* a sideways offset in room axes that is "to the right and above" the current view, for entrances */
function viewOffset(dx, dz){
  if (!anchored()) return [dx, 0, dz];
  const ax = camAxes(), r = ax.right;
  return [r[0] * dx, r[1] * dx, dz];
}

/* ------------------------------------------------------------ the tree: grows on the floor, stays there */
function makeTree(){
  const w = el("div", "treew"), t = el("img", "tree"), halo = el("div", "halo"), ang = el("div", "angel");
  t.src = imgSrc("t1-tree"); t.alt = "";
  w.append(halo, t, ang);
  worldEl.append(w);
  const o = { el: w, img: t, base: null, room: [.56, .81], roomH: .53, scr: [.5, .9], grow: 0, orns: [], last: null };
  o.place = (ax, f, W, H) => {
    let b, top;
    if (ax && o.base){
      b = project(o.base, ax, f, W, H);
      top = project([o.base[0], o.base[1], o.base[2] + TREE_H], ax, f, W, H);
    } else if (CAM.painted){
      b = roomPt(o.room[0], o.room[1]);
      const m = roomMap();
      top = { x: b.x, y: b.y - o.roomH * m.h };
    } else {
      b = { x: o.scr[0] * W, y: o.scr[1] * H };
      top = { x: b.x, y: b.y - H * .62 };
    }
    if (!b || !top){ w.style.opacity = 0; o.last = null; return; }
    const hpx = Math.hypot(top.x - b.x, top.y - b.y), ang = Math.atan2(top.x - b.x, b.y - top.y);
    const wpx = hpx * TREE_AR;
    o.last = { x: b.x, y: b.y, h: hpx, w: wpx, a: ang };
    w.style.opacity = 1;
    w.style.width = `${wpx}px`; w.style.height = `${hpx}px`;
    w.style.transform = `translate3d(${b.x - wpx / 2}px, ${b.y - hpx}px, 0) rotate(${ang}rad)`;
    t.style.transform = `scale(${o.grow})`;
  };
  return anchor(o);
}
/* where on the floor the tree should stand: under the lower middle of the screen, about 1.1 m below the phone */
function floorPoint(){
  const r = SR(), d = rayAt(r.width * .5, r.height * .8);
  const below = 1.1;
  let dist = d[2] < -.12 ? below / -d[2] : 2.6;
  dist = clamp(dist, 1.1, 2.8);
  const hz = Math.hypot(d[0], d[1]) || 1, hd = [d[0] / hz, d[1] / hz];
  const horiz = d[2] < -.12 ? dist * hz : 2.2;
  return [hd[0] * horiz, hd[1] * horiz, -below];
}
function hangOrnament(tree, i, name){
  const o = el("div", "orn"), im = el("img");
  im.src = imgSrc(name); im.alt = "";
  o.append(im);
  const [x, y] = ORN_AT[i];
  o.style.left = `${x * 100}%`; o.style.top = `${y * 100}%`;
  o.dataset.i = i;
  tree.el.append(o);
  tree.orns[i] = o;
  return o;
}
/* screen position of a point on the tree, as fractions of the tree image */
function treePt(tree, fx, fy){
  const L = tree.last;
  if (!L) return null;
  const lx = (fx - .5) * L.w, ly = -(1 - fy) * L.h, c = Math.cos(L.a), s = Math.sin(L.a);
  return { x: L.x + lx * c - ly * s, y: L.y + lx * s + ly * c };
}

/* ------------------------------------------------------------ the photo: what the camera sees, with her tree in it */
async function takePhoto(tree){
  const r = SR(), k = Math.min(2, 1600 / r.height), W = Math.round(r.width * k), H = Math.round(r.height * k);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#0a0c18"; g.fillRect(0, 0, W, H);
  if (CAM.live && camV.videoWidth){
    const vw = camV.videoWidth, vh = camV.videoHeight, s = Math.max(W / vw, H / vh);
    g.drawImage(camV, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s);
  } else {
    const im = await img("r1-room"), m = roomMap();
    g.drawImage(im, m.x0 * k, m.y0 * k, m.w * k, m.h * k);
  }
  const vg = g.createRadialGradient(W / 2, H * .45, H * .2, W / 2, H * .5, H * .8);
  vg.addColorStop(0, "rgba(10,8,24,0)"); vg.addColorStop(1, "rgba(6,6,20,.45)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const L = tree.last;
  if (L){
    g.save();
    g.translate(L.x * k, L.y * k); g.rotate(L.a);
    const w = L.w * k, h = L.h * k;
    const hg = g.createRadialGradient(0, -h * .45, 0, 0, -h * .45, h * .7);
    hg.addColorStop(0, "rgba(255,210,120,.35)"); hg.addColorStop(1, "rgba(255,190,90,0)");
    g.globalCompositeOperation = "screen"; g.fillStyle = hg; g.fillRect(-w * 1.2, -h * 1.15, w * 2.4, h * 1.3);
    g.globalCompositeOperation = "source-over";
    g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 24 * k; g.shadowOffsetY = 14 * k;
    g.drawImage(tree.img, -w / 2, -h, w, h);
    g.shadowColor = "transparent";
    for (let i = 0; i < tree.orns.length; i++){
      const o = tree.orns[i];
      if (!o) continue;
      const im = o.firstChild, [fx, fy] = ORN_AT[i], ow = w * .21, oh = ow * (im.naturalHeight / im.naturalWidth || 1.28);
      const x = (fx - .5) * w, y = -(1 - fy) * h;
      g.strokeStyle = "rgba(246,212,138,.8)"; g.lineWidth = 1.5 * k;
      g.beginPath(); g.moveTo(x, y - oh * .2); g.lineTo(x, y + oh * .02); g.stroke();
      g.drawImage(im, x - ow / 2, y - oh * .12, ow, oh);
    }
    const ag = g.createRadialGradient(-w * .03, -h * .95, 0, -w * .03, -h * .95, w * .3);
    ag.addColorStop(0, "rgba(255,250,220,.9)"); ag.addColorStop(1, "rgba(255,210,120,0)");
    g.globalCompositeOperation = "screen"; g.fillStyle = ag; g.fillRect(-w * .4, -h * 1.25, w * .8, h * .6);
    g.restore();
    g.globalCompositeOperation = "screen";
    for (let i = 0; i < 26; i++){
      const x = L.x * k + rnd(-L.w, L.w) * k * .7, y = (L.y - rnd(0, L.h)) * k, s = rnd(4, 12) * k;
      g.globalAlpha = rnd(.3, .9); g.drawImage(STAR4, x - s, y - s, s * 2, s * 2);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }
  g.font = `italic 600 ${Math.round(30 * k)}px "Cormorant Garamond", Georgia, serif`;
  g.textAlign = "center"; g.fillStyle = "#fff4d6"; g.shadowColor = "rgba(0,0,0,.8)"; g.shadowBlur = 10 * k;
  g.fillText("Christmas came to Jess", W / 2, H - 56 * k);
  g.font = `700 ${Math.round(12 * k)}px Figtree, sans-serif`; g.fillStyle = "#f6d48a";
  g.fillText("2 5   D E C E M B E R   2 0 2 6", W / 2, H - 32 * k);
  return new Promise((res) => c.toBlob((b) => res(b), "image/jpeg", .9));
}
/* share a file where the phone allows it, otherwise download it */
async function saveFile(blob, name, type){
  const file = new File([blob], name, { type });
  if (navigator.canShare && navigator.share){
    try { if (navigator.canShare({ files: [file] })){ await navigator.share({ files: [file] }); return "shared"; } } catch (e) { if (e && e.name === "AbortError") return "cancelled"; }
  }
  const u = URL.createObjectURL(blob), a = el("a");
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
  return "saved";
}
async function saveUrl(url, name, type){
  try { const r = await fetch(url); return saveFile(await r.blob(), name, type); }
  catch (e){ location.href = url; return "opened"; }
}
