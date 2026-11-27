"use strict";
/* ============================================================ the Earth at night (NASA), and the light flying round it */
const globeEl = $("#globe"), glc = $("#gl"), g2c = $("#gl2"), gname = $("#gname");
const D2R = Math.PI / 180;
const PLACES = {
  vizag: { lon: 83.22, lat: 17.69, name: "Visakhapatnam", sub: "India" },
  p1: { lon: 35.20, lat: 31.70, name: "Bethlehem", sub: "The Holy Land" },
  p2: { lon: 31.50, lat: 49.00, name: "Ukraine", sub: "Eastern Europe" },
  p3: { lon: -3.43, lat: 52.64, name: "Llanerfyl", sub: "Wales" },
  p4: { lon: -100.7, lat: 20.90, name: "Mexico", sub: "Las Posadas" },
  p5: { lon: -157.4, lat: 1.87, name: "Kiritimati", sub: "Christmas Island · Kiribati" },
  p6: { lon: 92.72, lat: 23.73, name: "Aizawl", sub: "Mizoram · India" },
};
const G = { gl: null, prog: null, ok: false, tex: null, loc: {}, lon: 83.22, lat: 17.69, R: 1, raf: 0, on: false,
  light: null, trails: [], visited: [], dpr: 1, W: 0, H: 0, ctx: g2c.getContext("2d"), t0: performance.now() };
const VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
const FS = `precision highp float;
uniform vec2 uRes; uniform float uR; uniform vec2 uC; uniform sampler2D uT; uniform float uGlow;
void main(){
  vec2 p = (gl_FragCoord.xy - uRes * .5) / uR;
  float r = length(p);
  vec3 col = vec3(.006, .012, .03) + vec3(.02, .03, .07) * (1. - smoothstep(0., 2.2, r));
  if (r < 1.){
    float z = sqrt(1. - r * r);
    vec3 v = vec3(p.x, p.y, z);
    float cl = cos(uC.y), sl = sin(uC.y);
    vec3 a = vec3(v.x, v.y * cl + v.z * sl, -v.y * sl + v.z * cl);
    float co = cos(uC.x), so = sin(uC.x);
    vec3 w = vec3(a.x * co + a.z * so, a.y, -a.x * so + a.z * co);
    float lon = atan(w.x, w.z), lat = asin(clamp(w.y, -1., 1.));
    vec3 tex = texture2D(uT, vec2(lon / 6.2831853 + .5, .5 - lat / 3.1415927)).rgb;
    float limb = pow(z, .4);
    col = tex * (.25 + .95 * limb) * uGlow + vec3(.08, .16, .38) * pow(1. - z, 2.6) * .9;
  } else {
    float h = r - 1.;
    col += vec3(.22, .4, .9) * exp(-h * 14.) * .55 + vec3(.1, .2, .5) * exp(-h * 4.) * .18;
  }
  gl_FragColor = vec4(col, 1.);
}`;
function globeInit(){
  if (G.gl || G.failed) return !!G.gl;
  const gl = glc.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: false }) || glc.getContext("experimental-webgl");
  if (!gl){ G.failed = true; return false; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)){ G.failed = true; return false; }
  gl.useProgram(pr);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const lp = gl.getAttribLocation(pr, "p");
  gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
  ["uRes", "uR", "uC", "uT", "uGlow"].forEach((n) => (G.loc[n] = gl.getUniformLocation(pr, n)));
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([4, 6, 14]));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  img("earth").then((im) => {
    if (!im.naturalWidth) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    G.texOk = true;
  });
  G.gl = gl; G.prog = pr; G.tex = tex;
  globeResize();
  return true;
}
function globeResize(){
  const r = SR();
  G.dpr = Math.min(2, devicePixelRatio || 1);
  G.W = r.width; G.H = r.height;
  glc.width = Math.round(r.width * G.dpr); glc.height = Math.round(r.height * G.dpr);
  g2c.width = glc.width; g2c.height = glc.height;
  G.ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  if (G.gl) G.gl.viewport(0, 0, glc.width, glc.height);
}
addEventListener("resize", globeResize);

/* lon/lat (degrees) and altitude (fraction of the radius) → screen px, with whether it's on the visible side */
function gvec(lon, lat){ const a = lon * D2R, b = lat * D2R; return [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)]; }
function gproj(v, alt = 0){
  const lc = G.lon * D2R, bc = G.lat * D2R;
  const x1 = v[0] * Math.cos(lc) - v[2] * Math.sin(lc), z1 = v[0] * Math.sin(lc) + v[2] * Math.cos(lc);
  const y2 = v[1] * Math.cos(bc) - z1 * Math.sin(bc), z2 = v[1] * Math.sin(bc) + z1 * Math.cos(bc);
  const k = 1 + alt, x = x1 * k, y = y2 * k, z = z2 * k;
  const behind = z < 0 && x * x + y * y < 1;
  return { x: G.W / 2 + x * G.R, y: G.H / 2 - y * G.R, behind, z };
}
function slerp(a, b, t){
  const d = clamp(dot(a, b), -1, 1), om = Math.acos(d);
  if (om < 1e-4) return a.slice();
  const s = Math.sin(om), ka = Math.sin((1 - t) * om) / s, kb = Math.sin(t * om) / s;
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
}
const toLL = (v) => ({ lon: Math.atan2(v[0], v[2]) / D2R, lat: Math.asin(clamp(v[1], -1, 1)) / D2R });
const radiusFor = (k) => Math.min(G.W, G.H) * .5 * k;

function globeDraw(){
  const gl = G.gl;
  if (gl){
    gl.uniform2f(G.loc.uRes, glc.width, glc.height);
    gl.uniform1f(G.loc.uR, G.R * G.dpr);
    gl.uniform2f(G.loc.uC, G.lon * D2R, G.lat * D2R);
    gl.uniform1f(G.loc.uGlow, G.texOk ? 1 : 0);
    gl.uniform1i(G.loc.uT, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const g = G.ctx, t = (performance.now() - G.t0) / 1000;
  g.clearRect(0, 0, G.W, G.H);
  if (!gl){
    const c = g.createRadialGradient(G.W / 2, G.H / 2, 0, G.W / 2, G.H / 2, G.R);
    c.addColorStop(0, "#14204a"); c.addColorStop(1, "#070c22");
    g.fillStyle = c; g.beginPath(); g.arc(G.W / 2, G.H / 2, G.R, 0, Math.PI * 2); g.fill();
  }
  /* routes already flown: thin gold arcs */
  g.lineCap = "round";
  for (const tr of G.trails){
    g.strokeStyle = `rgba(255,214,140,${tr.a})`; g.lineWidth = tr.w;
    g.beginPath();
    let pen = false;
    for (let i = 0; i <= 48; i++){
      const k = i / 48, p = gproj(slerp(tr.a0, tr.b0, k), .012 + Math.sin(Math.PI * k) * tr.h * .3);
      if (p.z < .02){ pen = false; continue; }
      if (!pen){ g.moveTo(p.x, p.y); pen = true; } else g.lineTo(p.x, p.y);
    }
    g.stroke();
  }
  /* places visited glow */
  for (const v of G.visited){
    const p = gproj(v, 0);
    if (p.behind || p.z < -.05) continue;
    const s = 10 + Math.sin(t * 2 + v[0] * 9) * 2;
    g.globalAlpha = .9; g.drawImage(DOT, p.x - s, p.y - s, s * 2, s * 2); g.globalAlpha = 1;
  }
  /* the light, with one ribbon of light per wish it carries */
  const L = G.light;
  if (L){
    const p = gproj(L.v, L.alt);
    if (!p.behind){
      const n = L.ribbons;
      const hist = L.hist;
      for (let r = 0; r < n && hist.length > 1; r++){
        const side = r - (n - 1) / 2;
        g.strokeStyle = `hsla(${34 + r * 9}, 100%, ${70 + (r % 2) * 12}%, .6)`; g.lineWidth = 1.8;
        g.beginPath();
        for (let i = 0; i < hist.length; i++){
          const q = gproj(hist[i].v, hist[i].alt), tail = 1 - i / hist.length;
          if (q.behind) continue;
          const spread = side * (2 + tail * 9) + Math.sin(t * 2.6 + i * .3 + r * 1.7) * tail * 5;
          i ? g.lineTo(q.x + spread, q.y + spread * .45) : g.moveTo(q.x + spread, q.y + spread * .45);
        }
        g.lineTo(p.x, p.y);
        g.stroke();
      }
      const s = 26 * (L.size || 1) * (1 + Math.sin(t * 5) * .08);
      g.globalCompositeOperation = "lighter";
      g.drawImage(DOT, p.x - s * 2.2, p.y - s * 2.2, s * 4.4, s * 4.4);
      g.drawImage(STAR4, p.x - s, p.y - s, s * 2, s * 2);
      g.globalCompositeOperation = "source-over";
    }
  }
}
function globeLoop(){
  G.raf = G.on ? requestAnimationFrame(globeLoop) : 0;
  if (G.light){
    const h = G.light.hist;
    h.push({ v: G.light.v.slice(), alt: G.light.alt });
    if (h.length > 46) h.shift();
  }
  globeDraw();
}
function globeShow(at = "vizag", k = 2.6){
  globeInit();
  globeResize();
  const p = PLACES[at];
  G.lon = p.lon; G.lat = p.lat; G.R = radiusFor(k);
  G.on = true;
  globeEl.classList.add("on");
  if (!G.raf) G.raf = requestAnimationFrame(globeLoop);
}
function globeHide(){
  globeEl.classList.remove("on");
  gname.classList.remove("on");
  setTimeout(() => { if (!globeEl.classList.contains("on")){ G.on = false; } }, 1100);
}
function globeName(key){
  const p = PLACES[key];
  $("b", gname).textContent = p.name; $("span", gname).textContent = p.sub;
  gname.classList.add("on");
}
/* the light flies from one place to another along the great circle; the Earth turns to follow it */
function globeFly(from, to, { ms = 5200, ribbons = 0, zoomOut = .92, zoomIn = 2.6 } = {}){
  const a = gvec(PLACES[from].lon, PLACES[from].lat), b = gvec(PLACES[to].lon, PLACES[to].lat);
  const ang = Math.acos(clamp(dot(a, b), -1, 1));
  const dur = (ms * (.6 + ang / 2.2)) / SPEED;
  G.light = { v: a.slice(), alt: 0, hist: [], ribbons, size: 1 };
  gname.classList.remove("on");
  const rz = radiusFor(zoomIn), rf = radiusFor(Math.min(zoomOut, zoomIn) * (ang > 1.6 ? .9 : 1));
  const t0 = performance.now(), hop = .08 + ang * .07;
  return live(new Promise((res) => {
    const step = (now) => {
      const k = clamp((now - t0) / dur, 0, 1), e = ease(k);
      const v = slerp(a, b, e);
      G.light.v = v; G.light.alt = Math.sin(Math.PI * e) * hop;
      /* the camera trails the light a little, then catches up */
      const ce = ease(clamp(k * 1.08 - .04, 0, 1)), c = toLL(slerp(a, b, ce));
      G.lon = c.lon; G.lat = c.lat;
      const zk = Math.sin(Math.PI * clamp(k, 0, 1));
      G.R = lerp(rz, rf, Math.pow(zk, .7));
      if (k < 1) requestAnimationFrame(step);
      else {
        G.trails.push({ a0: a, b0: b, a: .45, w: 1.4, h: hop });
        if (!G.visited.some((q) => q === b)) G.visited.push(b);
        res();
      }
    };
    requestAnimationFrame(step);
  }));
}
/* dive towards the light until the screen is light */
function globeDive(ms = 1600){
  const r0 = G.R, t0 = performance.now(), dur = ms / SPEED;
  return live(new Promise((res) => {
    const step = (now) => {
      const k = clamp((now - t0) / dur, 0, 1);
      G.R = r0 * (1 + 5 * ease(k) * ease(k));
      if (G.light){ G.light.size = 1 + k * 6; G.light.alt *= .9; }
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  }));
}
/* rebuild the trails already flown, for jumping into the middle (Android back or ?at=) */
const ROUTE = ["vizag", "p1", "p2", "p3", "p4", "p5", "p6", "vizag"];
function globeRoute(upto){
  G.trails = []; G.visited = [];
  for (let i = 0; i < upto && i < ROUTE.length - 1; i++){
    const a = gvec(PLACES[ROUTE[i]].lon, PLACES[ROUTE[i]].lat), b = gvec(PLACES[ROUTE[i + 1]].lon, PLACES[ROUTE[i + 1]].lat);
    G.trails.push({ a0: a, b0: b, a: .45, w: 1.4, h: .08 + Math.acos(clamp(dot(a, b), -1, 1)) * .07 });
    G.visited.push(b);
  }
}
