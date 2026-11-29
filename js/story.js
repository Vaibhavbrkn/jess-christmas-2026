"use strict";
/* ============================================================ Christmas Comes to Jess */
const ST = { cam: null, opened: new Set() };
const ORDER = ["p1", "p2", "p3", "p4", "p5", "p6"];
const veil = $("#veil"), ribEl = $("#ribbon"), startEl = $("#start");
const noop = () => {};
const quietly = (p) => p && p.catch && p.catch((e) => { if (e !== ABORT) console.error(e); });
const stillHere = (e) => e === EP;

function veilOn(dark = false, ms = 600){
  veil.style.transitionDuration = `${ms / SPEED}ms`;
  veil.classList.toggle("dark", dark);
  veil.classList.add("on");
  return sleep(ms);
}
function veilOff(ms = 900){
  if (!veil.classList.contains("on")) return Promise.resolve();
  veil.style.transitionDuration = `${ms / SPEED}ms`;
  veil.classList.remove("on");
  return sleep(ms);
}
function ribbon(head, text){
  const r = el("div", "rb", `<div class="h">${head}</div><div class="w">${text}</div>`);
  ribEl.replaceChildren(r);
  requestAnimationFrame(() => requestAnimationFrame(() => r.classList.add("on")));
  sfx("chime", .55);
  return r;
}
function ribbonOff(){
  const r = ribEl.firstChild;
  if (!r) return;
  r.classList.remove("on");
  setTimeout(() => r.remove(), 1300);
}
const W = () => SR().width, H = () => SR().height;
const spotOf = (v, fx, fy, r = 50) => () => { if (!v.el.isConnected) return null; const p = v.pt(fx, fy); return { x: p.x, y: p.y, r }; };
function preload(names){ names.forEach((n) => img(n)); }

/* ============================================================ the six places */
const WISH = {
  p1: "That the peace of that first quiet night finds you on your busiest days.",
  p2: "A good year, the kind the swallow promises: a full house, and lighter days.",
  p3: "That you always remember there's only one of you. Nobody gets sung twice.",
  p4: "That every door you knock on this year opens. The new role, the next race, whatever you're hoping for.",
  p5: "That this year, for once, you come first. You're always the first to turn up for everyone else.",
  p6: "Everyone you love round one table. Amma, Appa, your brother, and Brianna under it, hoping.",
  vizag: "That home always feels like tonight.",
};
const FROM = { p1: "Bethlehem", p2: "Ukraine", p3: "Wales", p4: "Mexico", p5: "Kiritimati", p6: "Mizoram", vizag: "Vizag" };

const PL = {
  p1: {
    imgs: ["p1-bethlehem", "p1-bethlehem-bell", "swallow1", "swallow2"],
    view: { plate: "p1-bethlehem", focus: [.42, .5], layers: [{ id: "bell", src: "p1-bethlehem-bell", box: LAY.bell, origin: "46% 9%", par: .035, z: 3 }] },
    amb: [["amb-night", .3], ["amb-wind", .18]],
    lines: ["Bethlehem. Where Christmas began, in a stable, a little over two thousand years ago.", "The light asked if it could ring the bell."],
    look: [.74, .42], spot: [.79, .32], cue: "Tap to ring the bell",
    async act(v){
      const h = play("p1");
      anim(v.lays.bell, [
        { transform: "rotate(0deg)" }, { transform: "rotate(8deg)", offset: .1 }, { transform: "rotate(-6.5deg)", offset: .26 }, { transform: "rotate(5deg)", offset: .42 },
        { transform: "rotate(-3.5deg)", offset: .58 }, { transform: "rotate(2deg)", offset: .74 }, { transform: "rotate(-1deg)", offset: .88 }, { transform: "rotate(0deg)" },
      ], { duration: 7000, easing: "ease-in-out" });
      const g = v.glow(.79, .42, .5, { color: ["rgba(255,220,150,.75)", "rgba(255,170,80,.25)"] });
      anim(g, [{ opacity: 0 }, { opacity: .9, offset: .1 }, { opacity: .25 }], { duration: 5000, easing: "ease-out" });
      buzz(40);
      const p = v.pt(.79, .45);
      fxSparkle(p.x, p.y, 16, { spread: 1.2 });
      quietly(sleep(900).then(() => {
        sfx("birds", .5);
        [[[.30, .55, .25], [.22, .38, .4], [.10, .20, .55], [-.05, .08, .6]], [[.45, .52, .25], [.40, .34, .4], [.30, .16, .5], [.22, -.05, .6]],
          [[.18, .60, .22], [.30, .44, .38], [.46, .28, .5], [.60, .05, .55]]].forEach((path, i) => quietly(sleep(i * 350).then(() => swallow(v, path, 4200, .1))));
      }));
      return h;
    },
    after: "It rang out over the shepherds' fields, where the good news was first heard.", afterAt: 3500,
  },
  p2: {
    imgs: ["p2-ukraine", "swallow1", "swallow2"],
    view: { plate: "p2-ukraine", focus: [.48, .5] },
    amb: [["amb-wind", .32]],
    lines: ["Ukraine. Snow on the roofs, twelve dishes on the table, and a song older than anyone can remember.",
      "It's about a swallow that flies into a house to promise the family a good year. A hundred years ago, it became Carol of the Bells."],
    look: [.72, .42], spot: [.76, .38], cue: "Tap to open the window",
    async act(v){
      sfx("creak", .7);
      const g = v.glow(.76, .38, .42, { color: ["rgba(220,235,255,.85)", "rgba(170,200,255,.3)"] });
      anim(g, [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .45 }], { duration: 4500, easing: "ease-out" });
      await sleep(350);
      sfx("wind", .8);
      const e = EP;
      for (let k = 0; k < 4; k++) quietly(sleep(k * 450).then(() => { if (stillHere(e)) gust(v); }));
      const h = play("p2");
      quietly(sleep(1400).then(() => {
        sfx("birds", .7);
        return swallow(v, [[.78, .37, .45], [.70, .30, .7], [.55, .26, .95], [.38, .33, 1.1], [.29, .49, 1.2], [.38, .64, 1.15], [.57, .67, 1], [.70, .55, .9],
          [.66, .39, .85], [.50, .31, .95], [.36, .40, 1.05], [.34, .57, 1.1], [.48, .63, 1], [.64, .51, .85], [.74, .40, .62], [.79, .35, .4]], 11000, .15);
      }));
      return h;
    },
  },
  p3: {
    imgs: ["p3-wales", "p3-wales-singers"],
    view: { plate: "p3-wales", focus: [.42, .5], layers: [{ id: "singers", src: "p3-wales-singers", box: LAY.singers, origin: "50% 100%", par: .03, z: 3 }] },
    amb: [["amb-wind", .22]],
    setup(v){
      v.lays.singers.style.transform = "scale(.985, .93)";
      v.lays.singers.style.filter = "brightness(.62)";
      v.shade = v.add(el("div", "shade"), 6);
      v.shade.style.opacity = .42;
    },
    lines: ["Wales. Three o'clock on Christmas morning.",
      "For centuries, people here have come to the chapel before dawn to sing carols with no instruments at all. It's called the Plygain.",
      "There's one rule: no carol may be sung twice."],
    look: [.42, .48], spot: [.42, .5], cue: "Tap to let them sing",
    async act(v){
      const h = play("p3");
      anim(v.lays.singers, [{ transform: "scale(.985, .93)", filter: "brightness(.62)" }, { transform: "scale(1, 1)", filter: "brightness(1.06)" }], { duration: 2800, easing: "cubic-bezier(.3,.7,.3,1)" });
      anim(v.shade, [{ opacity: .42 }, { opacity: 0 }], { duration: 4500, easing: "ease-out" });
      const g = v.glow(.42, .36, .9, { color: ["rgba(255,214,150,.42)", "rgba(255,180,100,.14)"] });
      anim(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 4000, easing: "ease" });
      return h;
    },
    after: "The light had a brand-new one. They let it go first.", afterAt: 1500,
  },
  p4: {
    imgs: ["p4-mexico-door", "p4-mexico-yard", "p4-mexico-yard-pinata"],
    view: { plate: "p4-mexico-door", focus: [.6, .5] },
    amb: [["amb-night", .3]],
    setup(v){
      const l = v.glow(.93, .22, .18, { color: ["rgba(255,210,130,.9)", "rgba(255,160,70,.3)"] });
      anim(l, [{ opacity: .55 }, { opacity: .85 }, { opacity: .6 }, { opacity: .9 }, { opacity: .55 }], { duration: 2600, iterations: Infinity });
    },
    lines: ["Mexico. For nine nights before Christmas, people walk from door to door singing, asking for shelter, the way Mary and Joseph once did.",
      "Every night, at the last house, the door opens."],
    look: [.72, .47], spot: [.73, .5], cue: "Tap to knock",
    async act(v){
      sfx("knock", 1);
      for (let k = 0; k < 3; k++) quietly(sleep(k * 380).then(() => { buzz(25); anim(v.el, [{ translate: "0 0" }, { translate: "2px 0" }, { translate: "0 0" }], { duration: 120 }); }));
      await sleep(1500);
      const g = v.glow(.73, .47, .3, { color: ["rgba(255,226,160,.95)", "rgba(255,170,80,.45)"], z: 6 });
      anim(g, [{ opacity: 0, width: "30%", height: "30%" }, { opacity: 1, width: "110%", height: "110%" }], { duration: 2400, easing: "ease-in" });
      v.zoomTo(1.9, 2400, .73, .47);
      await sleep(1700);
      await veilOn(false, 550);
      const y = await showView(PL.p4.yard, { fade: 10 });
      const h = play("p4");
      await veilOff(900);
      const r = SR();
      fxTwinkles([0, r.height * .05, r.width, r.height * .35], 26, 4);
      const pin = y.lays.pinata;
      anim(pin, [{ transform: "rotate(-7deg)" }, { transform: "rotate(7deg)" }], { duration: 900, iterations: 7, direction: "alternate", easing: "ease-in-out" });
      quietly(sleep(6400).then(() => {
        const p = y.pt(.527, .31);
        sfx("pop", .9); buzz(50);
        fxConfetti(p.x, p.y, 90);
        fxSparkle(p.x, p.y, 10);
        anim(pin, [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.35)", opacity: 0 }], { duration: 260, easing: "ease-out" });
        quietly(sleep(700).then(() => { const q = y.pt(.5, .1); fxConfetti(q.x, -10, 60); }));
      }));
      return h;
    },
    yard: { plate: "p4-mexico-yard", focus: [.52, .45], layers: [{ id: "pinata", src: "p4-mexico-yard-pinata", box: LAY.pinata, origin: "50% 2%", par: .04, z: 3 }] },
  },
  p5: {
    imgs: ["p5-kiritimati", "p5-kiritimati-night"],
    view: { plate: "p5-kiritimati", focus: [.49, .5], layers: [{ id: "night", src: "p5-kiritimati-night", box: [0, 0, 1, 1], z: 3 }] },
    amb: [["amb-sea", .6]],
    setup(){ fxStars(true, .42); },
    lines: ["Kiritimati. Christmas Island, in the middle of the Pacific.", "Captain Cook named it on Christmas Eve, 1777. It's the first place on Earth where Christmas morning arrives."],
    look: [.49, .52], spot: [.49, .56], cue: "Tap to bring up the sun",
    async act(v){
      const h = play("p5");
      anim(v.lays.night, [{ opacity: 1 }, { opacity: 0 }], { duration: 10000, easing: "ease-in-out" });
      const sun = v.glow(.49, .6, .55, { color: ["rgba(255,240,200,.95)", "rgba(255,170,90,.45)"], z: 4 });
      anim(sun, [{ opacity: 0, top: "62%" }, { opacity: 1, top: "54.5%" }], { duration: 8000, easing: "ease-out" });
      const path = v.glow(.49, .74, .16, { color: ["rgba(255,236,190,.8)", "rgba(255,190,110,.3)"], z: 4 });
      path.style.height = "34%"; path.style.borderRadius = "50%";
      anim(path, [{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: .85 }], { duration: 9000, easing: "ease-in" });
      const e = EP;
      quietly(sleep(4500).then(() => fxStars(false)));
      quietly((async () => {
        await sleep(6000);
        while (stillHere(e)){
          const a = v.pt(.40, .62), b = v.pt(.58, .86);
          fxTwinkles([a.x, a.y, b.x, b.y], 10, 3, .8);
          await sleep(3000);
        }
      })());
      return h;
    },
    after: "The first sunrise of Christmas, anywhere. The light wanted you to see it first.", afterAt: 7000,
  },
  p6: {
    imgs: ["p6-mizoram", "p6-mizoram-drum"],
    view: { plate: "p6-mizoram", focus: [.45, .5], layers: [{ id: "drum", src: "p6-mizoram-drum", box: LAY.drum, origin: "69% 72%", par: .04, z: 3 }] },
    amb: [["amb-night", .2]],
    lines: ["Mizoram, in the hills of India's north-east.",
      "Here the whole church sings together to the beat of one big drum, the khuang. And after Christmas, the whole neighbourhood eats at one long table."],
    look: [.5, .55], spot: [.6, .74], cue: "Tap the drum",
    async act(v){
      const h = play("p6");
      buzz(60);
      const e = EP, BPM = 84;
      let last = -1;
      await h.ready;
      const step = () => {
        if (!stillHere(e) || !v.el.isConnected) return;
        const b = pos(h) * BPM / 60;
        if (b >= 0){
          const n = Math.floor(b);
          if (n !== last){
            last = n;
            anim(v.lays.drum, [{ transform: "scale(1.035)" }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
            if (n % 2 === 0){
              const g = v.glow(.62, .74, .2, { color: ["rgba(255,210,140,.6)", "rgba(255,170,90,.2)"], z: 4 });
              anim(g, [{ opacity: .9, width: "16%", height: "16%" }, { opacity: 0, width: "70%", height: "70%" }], { duration: 900, easing: "ease-out" }).finished.then(() => g.remove(), noop);
            }
          }
          v.el.style.rotate = `${Math.sin(Math.PI * b) * .5}deg`;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      return h;
    },
  },
};
/* snow blowing in through the Ukrainian window */
function gust(v){
  const p = v.pt(.76, .38);
  for (let i = 0; i < 26; i++){
    fx.parts.push({ x: p.x + rnd(-30, 30), y: p.y + rnd(-50, 50), vx: rnd(-260, -60), vy: rnd(-30, 90), g: 30, drag: .985, r: rnd(1.5, 4.5), life: rnd(1.6, 3), t: 0, img: DOT, fade: "in-out" });
  }
  fxKick();
}

/* ============================================================ acts */
let cur = -1;
const ACTS = [actStart, actRoom, ...ORDER.map((k) => () => actPlace(k)), actVizag, () => actTree(false), () => actTree(true)];
function cleanup(){
  uncue(); anyTap = null; skipFn = null;
  hideCap(); clearWords(300); ribbonOff(); lyricsOff(); stopTrack(.9); keepStop();
  fxClear(); clearAnchors(); where(""); closePanel();
  gname.classList.remove("on");
  $("#cam .dim").classList.remove("hush");
  wordsEl.classList.remove("hi");
  if (view) view.el.style.rotate = "";
}
function go(i){
  newEpoch();
  cleanup();
  cur = i;
  quietly(ACTS[i]());
}
/* Android back: one scene back (from the start screen, it leaves) */
backDefault = () => {
  if (cur <= 0) return false;
  const to = cur === 10 ? 8 : cur - 1;
  newEpoch(); cleanup();
  veil.style.transitionDuration = "250ms"; veil.classList.add("dark", "on");
  setTimeout(() => { if (to === 0){ veil.classList.remove("on"); } go(to); }, 280);
  return true;
};
document.addEventListener("visibilitychange", () => {
  if (!AC) return;
  if (document.hidden) AC.suspend().catch(noop);
  else AC.resume().catch(noop);
});

/* ------------------------------------------------------------ 0. the start */
async function actStart(){
  allLoopsOff(.8); camClose(); clearView(600); globeHide();
  startEl.classList.remove("gone");
  veil.classList.remove("on");
  await sleep(900);
  await waitTap($("#begin"), "Tap to begin", { cueOn: $("#begin") });
}
let begun = false;
function begin(){
  if (cur !== 0) return;
  unlockAudio();
  oriPermission();
  prep("sfx", "amb-night", "room", "amb-wind", "p1");
  preload(["r1-room", "earth", ...PL.p1.imgs]);
  sfx("sparkle", .8);
  startEl.classList.add("gone");
  begun = true;
  go(AT > 0 && !ST.jumped ? (ST.jumped = true, Math.min(AT, 10)) : 1);
}
startEl.addEventListener("click", (e) => { if (!e.target.closest("#begin")) begin(); });
$("#begin").addEventListener("click", begin);

/* ------------------------------------------------------------ 1. her room, and the first little light */
function askCamera(){
  return live(new Promise((res) => {
    const box = el("div", "ask", `<p>It needs to see your room for a moment.<br>Nothing is recorded or sent.</p>
      <button class="pbtn gold" type="button" id="aCam">Open your camera</button>
      <button class="alt" type="button" id="aPaint">Use a painting instead</button>`);
    openPanel(box);
    const b = $("#aCam", box);
    holdBack(b, 600);
    cue(b, "Tap to open your camera", { delay: 900, place: "above" });
    b.addEventListener("click", async () => {
      uncue();
      b.disabled = true; b.textContent = "Opening…";
      const ok = await camOpen();
      closePanel();
      if (!ok) toast("No camera, so here's a painted room instead.", 3200);
      res(ok);
    });
    $("#aPaint", box).addEventListener("click", () => { uncue(); closePanel(); res(false); });
  }));
}
async function actRoom(){
  clearView(600); globeHide(); allLoopsOff(1); ambience([]);
  await veilOff(700);
  prep("p1"); preload(["earth", ...PL.p1.imgs]);
  await sleep(1200);
  await lines(["Every year, Christmas has to start somewhere on Earth.", "This year, it asked to start with you."]);
  let ok = false;
  if (ST.cam === true) ok = await camOpen();
  else if (ST.cam === null) ok = await askCamera();
  ST.cam = ok;
  if (!ok) camPainted();
  loopOn("room", { vol: .9, fade: 3 });
  await sleep(1400);
  const L = makeLight();
  aimLight(L, .5, .4);
  L.off = viewOffset(.9, .9); L.wob = 2.5;
  sfx("sparkle", .8);
  await moveLight(L, [0, 0, 0], 3800, easeOut);
  L.wob = 1;
  await sleep(600);
  await lines(["There it is. The first little light of Christmas.", "Tonight it's going all the way round the world, and it's going to bring something back for you."]);
  await waitTap(null, "Tap the light", { anywhere: true, cueOn: () => ({ x: L.screen.x, y: L.screen.y, r: 44 }), ring: true });
  sfx("gliss", .9); buzz(30);
  fxSparkle(L.screen.x, L.screen.y, 20, { up: 120 });
  quietly(moveLight(L, [0, 0, 4], 1400, (k) => k * k * k));
  await sleep(1000);
  fxRise(L.screen.x, L.screen.y, 20, 20);
  await veilOn(false, 600);
  loopOff("room", 2.5);
  camClose();
  go(2);
}

/* ------------------------------------------------------------ 2–7. round the world */
async function actPlace(key){
  const P = PL[key], i = ORDER.indexOf(key), from = i === 0 ? "vizag" : ORDER[i - 1], next = ORDER[i + 1];
  camClose(); allLoopsOff(1.2);
  prep(key); preload(P.imgs);
  globeRoute(i);
  globeShow(from, 2.4);
  G.light = { v: gvec(PLACES[from].lon, PLACES[from].lat), alt: 0, hist: [], ribbons: i, size: 1 };
  await veilOff(1000);
  await sleep(500);
  sfx("whoosh", .55);
  await globeFly(from, key, { ribbons: i });
  globeName(key);
  sfx("chime", .4);
  await sleep(1800);
  quietly(sleep(800).then(() => veilOn(false, 700)));
  await globeDive(1500);
  if (!veil.classList.contains("on")) await veilOn(false, 300);
  const v = await showView(P.view, { fade: 10 });
  globeHide(); G.light = null;
  ambience(P.amb);
  where(FROM[key]);
  if (P.setup) P.setup(v);
  prep(next || "vizag");
  preload(next ? PL[next].imgs : ["v1-vizag-gate", "v1-vizag-gate-group", "v2-vizag-verandah", "v2-vizag-verandah-family"]);
  await veilOff(1300);
  await sleep(700);
  await lines(P.lines);
  v.look(P.look[0], P.look[1], 2200);
  await waitTap(null, P.cue, { anywhere: true, cueOn: spotOf(v, P.spot[0], P.spot[1]), ring: true, delay: 600 });
  const h = await P.act(v);
  await h.ready;
  lyrics(h);
  if (P.after){ await sleep(P.afterAt || 2500); await say(P.after); hideCap(); }
  await until(h, "wish");
  const rb = ribbon(`A wish for Jess, from ${FROM[key]}`, WISH[key]);
  await until(h, "end");
  await sleep(1800);
  await waitTap(null, "Tap to fly on", { anywhere: true, cueOn: rb });
  ribbonOff(); lyricsOff(); stopTrack(2.2);
  sfx("gliss", .55);
  fxRise(W() / 2, H() * .55, 26, 60);
  await sleep(400);
  await veilOn(false, 800);
  ambience([], 1.5);
  go(i + 3);
}

/* ------------------------------------------------------------ 8. Vizag: her gate */
const VZ_GATE = { plate: "v1-vizag-gate", focus: [.5, .52], layers: [{ id: "group", src: "v1-vizag-gate-group", box: LAY.group, par: .03, z: 3 }] };
const VZ_HOME = { plate: "v2-vizag-verandah", focus: [.48, .5], layers: [{ id: "family", src: "v2-vizag-verandah-family", box: LAY.family, par: .025, z: 3 }] };
const MEDALS = [["p1-bethlehem", "79% 32%", "Bethlehem"], ["p2-ukraine", "76% 38%", "Ukraine"], ["p3-wales", "42% 45%", "Wales"],
  ["p4-mexico-yard", "50% 35%", "Mexico"], ["p5-kiritimati", "49% 55%", "Kiritimati"], ["p6-mizoram", "50% 70%", "Mizoram"]];
function gateScene(v, open){
  const lamp = v.glow(.75, .12, .3, { color: ["rgba(255,214,140,.8)", "rgba(255,170,80,.25)"], z: 4 });
  anim(lamp, [{ opacity: .7 }, { opacity: .85 }, { opacity: .62 }, { opacity: .8 }], { duration: 3100, iterations: Infinity, direction: "alternate" });
  const warm = v.glow(.5, .66, .9, { color: ["rgba(255,200,120,.32)", "rgba(255,170,90,.1)"], z: 4 });
  warm.style.opacity = open ? .9 : .35;
  const gate = makeGate(v);
  if (open){ gate.l.style.transform = "rotateY(-80deg)"; gate.r.style.transform = "rotateY(80deg)"; gate.g.style.opacity = 0; }
  return { gate, warm };
}
function whip(dir = 1){
  const old = view;
  if (old) anim(old.el, [{ translate: "0 0", filter: "blur(0)" }, { translate: `${-dir * 70}% 0`, filter: "blur(6px)" }], { duration: 520, easing: "cubic-bezier(.6,0,.4,1)" });
}
async function whipTo(def, dir = 1){
  whip(dir);
  sfx("whoosh", .45);
  const v = await showView(def, { fade: 420 });
  anim(v.el, [{ translate: `${dir * 60}% 0`, filter: "blur(6px)" }, { translate: "0 0", filter: "blur(0)" }], { duration: 560, easing: "cubic-bezier(.3,0,.2,1)" });
  return v;
}
function medals(){
  const box = el("div", "medals");
  const r = SR(), top = 118, pts = [[12, top], [r.width - 86, top], [12, r.height * .38], [r.width - 86, r.height * .38], [12, r.height * .56], [r.width - 86, r.height * .56]];
  MEDALS.forEach(([src, pos, name], i) => {
    const m = el("div", "medal", `<span>${name}</span>`);
    m.style.backgroundImage = `url(${imgSrc(src)})`; m.style.backgroundSize = "320%"; m.style.backgroundPosition = pos;
    m.style.left = `${pts[i][0]}px`; m.style.top = `${pts[i][1]}px`;
    box.append(m);
  });
  worldEl.append(box);
  const o = { el: box, place: noop };
  anchor(o);
  return $$(".medal", box);
}
function dogNotes(v, e){
  return quietly((async () => {
    while (stillHere(e) && v.el.isConnected){
      const p = v.pt(.44, .7);
      fx.parts.push({ x: p.x + rnd(-6, 6), y: p.y, vx: rnd(-14, 14), vy: -48, g: -8, r: 1, life: 2.2, t: 0, text: pick(["♪", "♫"]), font: "700 22px Figtree, sans-serif", color: "#ffe9b0", fade: "in-out" });
      fxKick();
      await sleep(rnd(1300, 2100));
    }
  })());
}
async function actVizag(){
  camClose(); allLoopsOff(1.2);
  prep("vizag"); preload(["v1-vizag-gate", "v1-vizag-gate-group", "v2-vizag-verandah", "v2-vizag-verandah-family"]);
  globeRoute(6);
  globeShow("p6", 2.4);
  G.light = { v: gvec(PLACES.p6.lon, PLACES.p6.lat), alt: 0, hist: [], ribbons: 6, size: 1 };
  await veilOff(1000);
  await sleep(400);
  sfx("whoosh", .5);
  quietly(sleep(1600).then(() => say("And then it came home.")));
  await globeFly("p6", "vizag", { ribbons: 6, ms: 6200, zoomIn: 3 });
  globeName("vizag");
  await sleep(2000);
  hideCap();
  quietly(sleep(800).then(() => veilOn(true, 800)));
  await globeDive(1600);
  if (!veil.classList.contains("on")) await veilOn(true, 300);
  let v = await showView(VZ_GATE, { fade: 10 });
  globeHide(); G.light = null;
  const g = gateScene(v, false);
  ambience([["amb-sea", .42], ["amb-night", .4]]);
  where("Vizag");
  prep("tree", "finale"); preload(["t1-tree", "orn1", "orn2", "orn3", "orn4", "orn5", "orn6", "orn7"]);
  await veilOff(1600);
  await sleep(800);
  await lines(["Vizag. Late on Christmas Eve.", "Every December, the church carol group goes from house to house, singing at every gate.",
    "Tonight they had a new song. Nobody had taught it to them. They just knew it."]);
  await waitTap(null, "Tap to open the gate", { anywhere: true, cueOn: spotOf(v, .5, .72, 60), ring: true, delay: 400 });
  sfx("gate", .9); buzz(30);
  anim(g.gate.l, [{ transform: "rotateY(0deg)" }, { transform: "rotateY(-80deg)" }], { duration: 2600, easing: "cubic-bezier(.4,0,.2,1)" });
  anim(g.gate.r, [{ transform: "rotateY(0deg)" }, { transform: "rotateY(80deg)" }], { duration: 2600, easing: "cubic-bezier(.4,0,.2,1)" });
  anim(g.gate.g, [{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 3000 });
  anim(g.warm, [{ opacity: .35 }, { opacity: .95 }], { duration: 3000, easing: "ease" });
  ambience([["amb-sea", .25], ["amb-night", .15]], 4);
  const h = play("vizag");
  await h.ready;
  lyrics(h);
  const e = EP;

  /* turn around: the family on the verandah behind her */
  await until(h, h.m.cues.v3 - 7);
  say("Psst. Someone's behind you.", 5200);
  const yaw0 = oriLive() ? heading().yaw : null;
  const turned = live(new Promise((res) => {
    const t0 = performance.now();
    const chk = () => {
      if (!stillHere(e)) return;
      if (yaw0 != null && oriLive() && Math.abs(wrapA(heading().yaw - yaw0)) > 1.9) return res("turn");
      if (pos(h) > h.m.cues.v3 + 2.5 && performance.now() - t0 > 6000) return res("auto");
      setTimeout(chk, 80);
    };
    chk();
  }));
  await Promise.race([turned, waitTap(null, "Turn around ↻  (or tap)", { anywhere: true, cueOn: () => ({ x: W() / 2, y: H() * .5, r: 30 }) })]);
  uncue(); anyTap = null; hideCap();
  v = await whipTo(VZ_HOME, 1);
  fxTwinkles([0, 0, W(), H() * .2], 30, 5);
  dogNotes(v, e);
  await until(h, "r2");
  await sleep(1200);
  await say("Appa has been standing to attention since the first verse.", 6000);
  await sleep(1500);
  await say("Your brother is filming. It'll be on Instagram by five past twelve.", 6500);
  hideCap();

  /* the last verse is for her, then the whole world joins in */
  await until(h, h.m.cues.v4 - .6);
  v = await whipTo(VZ_GATE, -1);
  gateScene(v, true);
  await until(h, "rf");
  const ms = medals();
  for (let k = 0; k < ms.length; k++){
    ms[k].classList.add("on");
    const r = ms[k].getBoundingClientRect(), s = SR();
    fxSparkle(r.left - s.left + 37, r.top - s.top + 37, 10, { big: .8 });
    await sleep(2600);
  }
  fxMotes(1);
  await until(h, "jess");
  ms.forEach((m) => (m.style.boxShadow = "0 0 0 3px rgba(246,212,138,.5), 0 0 40px rgba(255,210,120,1)"));
  await until(h, "shout");
  wordsEl.classList.add("hi");
  words('<span class="te">క్రిస్మస్ శుభాకాంక్షలు!</span>', "big gold");
  words("Krismas shubhakankshalu!");
  const c = v.pt(.5, .62);
  fxSparkle(c.x, c.y, 26, { spread: 1.6 });
  await until(h, "end");
  await sleep(1200);
  await clearWords(800);
  sfx("gliss", .7);
  fxRise(c.x, c.y, 40, 70);
  fx.parts.push({ x: c.x, y: c.y, vx: 0, vy: -60, g: -260, r: 26, life: 2.4, t: 0, img: STAR4, spin: 1 });
  fxKick();
  await sleep(1800);
  stopTrack(3);
  await veilOn(true, 1400);
  ambience([], 2);
  go(9);
}

/* ------------------------------------------------------------ 9. back in her room: the tree */
const ORN = ["orn1", "orn2", "orn3", "orn4", "orn5", "orn6", "orn7"], ORN_KEY = [...ORDER, "vizag"];
async function actTree(quick){
  clearView(800); globeHide(); allLoopsOff(1);
  prep("tree", "finale"); preload(["r1-room", "t1-tree", ...ORN]);
  let ok = false;
  if (!quick){
    await veilOff(1200);
    await sleep(900);
    await lines(["It went all the way round the world tonight.", "And it brought something back."]);
  }
  if (ST.cam === true) ok = await camOpen();
  if (!ok) camPainted();
  await veilOff(800);
  loopOn("tree", { vol: .85, fade: 3 });
  await Promise.all([img("t1-tree"), ...ORN.map((n) => img(n))]);
  const T = makeTree();
  const base = anchored() ? floorPoint() : null;
  T.base = base;
  if (quick){
    T.grow = 1; T.el.classList.add("lit", "angel-on");
    ORN.forEach((n, i) => hangOrnament(T, i, n));
    return keepsakes(T);
  }
  await sleep(800);
  /* the light comes back and sinks to the floor */
  const L = makeLight();
  if (base){ L.dir = base; L.off = [0, 0, 1.7]; }
  else { L.room = [.56, .8]; L.scr = [.5, .88]; L.off = [0, 0, 2.2]; }
  L.wob = 1.6;
  sfx("sparkle", .8);
  await moveLight(L, [0, 0, .05], 3600, ease);
  L.wob = .3;
  await sleep(500);
  sfx("grow", 1);
  const t0 = performance.now(), dur = 3400 / SPEED;
  await live(new Promise((res) => {
    const step = (now) => {
      const k = clamp((now - t0) / dur, 0, 1);
      T.grow = easeOut(k);
      L.scale = 1 - k;
      if (T.last && Math.random() < .5){ const p = treePt(T, rnd(.2, .8), 1 - k * rnd(.3, 1)); if (p) fxSparkle(p.x, p.y, 2, { spread: .5, big: .7 }); }
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  }));
  unanchor(L);
  T.el.classList.add("lit");
  await sleep(1200);
  /* seven ornaments, one from each place */
  for (let i = 0; i < 7; i++){
    const o = hangOrnament(T, i, ORN[i]);
    const im = o.firstChild;
    anim(o, [{ transform: `translate(-50%, ${-H() * 1.2}px) scale(.5)`, opacity: 0 }, { transform: "translate(-50%, -12%) scale(1)", opacity: 1 }], { duration: 1000, easing: "cubic-bezier(.2,.8,.3,1.15)" });
    await sleep(1000);
    sfx(`n${i + 1}`, .9);
    anim(im, [{ transform: "rotate(-9deg)" }, { transform: "rotate(7deg)" }, { transform: "rotate(-4deg)" }, { transform: "rotate(0deg)" }], { duration: 1400, easing: "ease-out" });
    const p = treePt(T, ORN_AT[i][0], ORN_AT[i][1] + .05);
    if (p) fxSparkle(p.x, p.y, 8, { spread: .6, big: .7 });
    where(FROM[ORN_KEY[i]]);
    await sleep(i < 6 ? 700 : 400);
  }
  where("");
  const rb = ribbon("And one from Vizag", WISH.vizag);
  await sleep(5200);
  ribbonOff();
  await sleep(600);
  /* she opens the wishes */
  await openWishes(T);
  /* the angel, and who it was looking for */
  T.el.classList.add("angel-on");
  sfx("chime", .6);
  const ap = treePt(T, .47, .06);
  if (ap) fxSparkle(ap.x, ap.y, 18, { spread: .9 });
  await sleep(2600);
  loopVol("tree", .5, 3);
  $("#cam .dim").classList.add("hush");
  wordsEl.classList.add("hi");
  const who = ["It went all the way round the world, looking for someone",
    "who runs ten kilometres on a Sunday and still asks everyone else how their week was,",
    "who dances like it's a prayer,",
    "who keeps her faith close, like the little gold cross she wears,",
    "who has a hundred things to do and still makes time for everyone."];
  for (const [k, line] of who.entries()){
    if (k > 1) await clearWords(900);
    const p = words(line);
    if (k === 1) p.style.fontSize = "26px";
    await sleep(readMs(line) + 900);
  }
  await clearWords(1100);
  words("It found you.", "big");
  sfx("sparkle", .7);
  await sleep(4200);
  await clearWords(1100);
  /* the hidden name */
  await say("Oh, and the song. Its first four notes are C, E, E, E.", 4600);
  const lt = el("div", "letters", ["C", "E", "E", "E"].map((c) => `<div><b>${c}</b><i>${c}</i></div>`).join(""));
  wordsEl.append(lt);
  const cells = $$("div", lt);
  for (let k = 0; k < 4; k++){ cells[k].classList.add("on"); sfx(`n${k === 0 ? 1 : 2}`, .9); await sleep(k === 0 ? 650 : 520); }
  await sleep(900);
  await say("In an old French code composers used to hide names in music, that spells…", 4800);
  const JESS = ["J", "E", "S", "S"];
  for (let k = 0; k < 4; k++){
    const b = $("b", cells[k]);
    anim(b, [{ transform: "rotateX(0)" }, { transform: "rotateX(90deg)" }], { duration: 220, easing: "ease-in" }).finished.then(() => {
      b.textContent = JESS[k];
      anim(b, [{ transform: "rotateX(90deg)" }, { transform: "rotateX(0)" }], { duration: 260, easing: "ease-out" });
    }, noop);
    sfx(`n${k === 0 ? 1 : 2}`, 1);
    await sleep(k === 0 ? 650 : 520);
  }
  hideCap();
  const r = lt.getBoundingClientRect(), s = SR();
  fxSparkle(r.left - s.left + r.width / 2, r.top - s.top + r.height / 2, 24, { spread: 1.3 });
  await sleep(3600);
  lt.style.transition = "opacity .9s"; lt.style.opacity = 0;
  await sleep(900); lt.remove();
  words("Every carol you've ever sung was written for someone else.");
  await sleep(4200);
  words("This one was written for you.", "gold");
  await sleep(4400);
  await clearWords(1200);
  /* Merry Christmas, Jess. */
  loopOff("tree", 2);
  $("#cam .dim").classList.remove("hush");
  const h = play("finale", { fade: .5 });
  await h.ready;
  lyrics(h);
  await until(h, "jess");
  const tp = treePt(T, .5, .4);
  if (tp){ fxSparkle(tp.x, tp.y, 30, { spread: 1.8 }); fxMotes(.8); }
  buzz([30, 60, 30]);
  await until(h, "end");
  lyricsOff();
  return keepsakes(T);
}
function openWishes(T){
  return live(new Promise((res) => {
    let shown = 0, goBtn = null;
    const show = (i) => {
      const o = T.orns[i];
      if (!o) return;
      ST.opened.add(i);
      o.classList.remove("tapme");
      sfx(`n${i + 1}`, .9);
      const p = treePt(T, ORN_AT[i][0], ORN_AT[i][1] + .06);
      if (p) fxSparkle(p.x, p.y, 12, { spread: .8 });
      anim(o.firstChild, [{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 600, easing: "ease-out" });
      ribbon(i === 6 ? "A wish for Jess, from Vizag" : `A wish for Jess, from ${FROM[ORN_KEY[i]]}`, WISH[ORN_KEY[i]]);
      shown++;
      if (shown === 1){
        quietly(sleep(2400).then(() => {
          const box = el("div", "goon", `<button class="pbtn ghost" type="button">Go on ›</button>`);
          openPanel(box);
          goBtn = $("button", box);
          holdBack(goBtn, 700);
          goBtn.addEventListener("click", () => finish());
        }));
      }
      if (ST.opened.size >= 7) quietly(sleep(5200).then(finish));
    };
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      anyTap = null; uncue(); ribbonOff(); closePanel();
      T.orns.forEach((o) => o.classList.remove("tapme"));
      res();
    };
    T.orns.forEach((o) => o.classList.add("tapme"));
    const pickNear = (e) => {
      if (done) return;
      const s = SR(), x = e.clientX - s.left, y = e.clientY - s.top;
      let best = -1, bd = 1e9;
      T.orns.forEach((o, i) => { const p = treePt(T, ORN_AT[i][0], ORN_AT[i][1] + .07); if (p){ const d = Math.hypot(p.x - x, p.y - y); if (d < bd){ bd = d; best = i; } } });
      if (best >= 0) show(best);
      if (!done) anyTap = pickNear;
      cue(() => { const p = treePt(T, .5, .33); return p ? { x: p.x, y: p.y, r: 30 } : null; }, ST.opened.size ? "Tap another one" : "Tap an ornament", { delay: 3500, place: "above" });
    };
    anyTap = pickNear;
    cue(() => { const p = treePt(T, ORN_AT[4][0], ORN_AT[4][1] + .08); return p ? { x: p.x, y: p.y, r: 30 } : null; }, "Tap an ornament", { ring: true });
  }));
}

/* ------------------------------------------------------------ 10. keepsakes */
function keepsakes(T){
  cur = 10;
  where("");
  if (!keepAudio || keepAudio.paused) loopOn("tree", { vol: .6, fade: 4 });
  const box = el("div", "keep", `
    <h2>Merry Christmas,<br>Jess.</h2>
    <div class="acts">
      <button class="pbtn gold" type="button" id="kPhoto">📸 Take a photo with your tree</button>
      <div class="row3"><button class="pbtn" type="button" id="kPlay">▶ Your carol</button><button class="pbtn ghost" type="button" id="kSave">Save it</button><button class="pbtn ghost" type="button" id="kSheet">Sheet music</button></div>
      <button class="again" type="button" id="kAgain">↻ Go round the world again</button>
    </div>
    <p class="hint">Your tree stays in your room as long as this page is open.</p>`);
  openPanel(box);
  holdBack($("#kPhoto", box), 900);
  if (!ST.photoCued) cue($("#kPhoto", box), "Tap for a photo with your tree", { delay: 2500, place: "above" });
  const play1 = $("#kPlay", box);
  let playing = false;
  const stopped = () => { playing = false; play1.textContent = "▶ Your carol"; box.classList.remove("playing"); };
  play1.addEventListener("click", () => {
    uncue();
    if (playing){ keepStop(); stopped(); loopOn("tree", { vol: .6, fade: 2 }); return; }
    playing = true; play1.textContent = "■ Stop"; box.classList.add("playing");
    keepPlay(stopped);
  });
  $("#kPhoto", box).addEventListener("click", async () => {
    uncue(); ST.photoCued = true;
    sfx("shutter", 1); buzz(20);
    stage.append(Object.assign(el("div", "flash"), {}));
    setTimeout(() => $$(".flash").forEach((f) => f.remove()), 900);
    panel.classList.remove("on");
    const blob = await takePhoto(T);
    if (!blob){ toast("That didn't work. Try again?"); panel.classList.add("on"); return; }
    const url = URL.createObjectURL(blob);
    const shot = el("div", "shot", `<img alt="Your photo with your tree" src="${url}"><div class="row2"><button class="pbtn gold" type="button" id="sSave">Save photo</button><button class="pbtn ghost" type="button" id="sBack">Back</button></div>`);
    openPanel(shot);
    const close = () => { off(); URL.revokeObjectURL(url); keepsakes(T); };
    const off = onBack(close);
    holdBack($("#sSave", shot), 700);
    $("#sSave", shot).addEventListener("click", async () => {
      const r = await saveFile(blob, "Christmas-2026-Jess.jpg", "image/jpeg");
      if (r === "saved") toast("Saved to your downloads ✨");
    });
    $("#sBack", shot).addEventListener("click", close);
  });
  $("#kSave", box).addEventListener("click", async () => {
    uncue();
    toast("Getting your carol…", 1800);
    const r = await saveUrl("audio/carol-for-jess.m4a?v=" + AUDV, "A Carol for Jess.m4a", "audio/mp4");
    if (r === "saved") toast("Saved to your downloads ✨");
  });
  $("#kSheet", box).addEventListener("click", async () => {
    uncue();
    const r = await saveUrl("audio/a-carol-for-jess.pdf", "A Carol for Jess.pdf", "application/pdf");
    if (r === "saved") toast("Saved to your downloads ✨");
  });
  $("#kAgain", box).addEventListener("click", () => {
    uncue(); keepStop();
    veil.style.transitionDuration = "600ms"; veil.classList.remove("dark"); veil.classList.add("on");
    setTimeout(() => go(2), 600);
  });
  return live(new Promise(noop));
}

/* ============================================================ go */
go(0);
