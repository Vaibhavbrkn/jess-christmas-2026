"use strict";
/* ============================================================ pre-rendered music, ambience and effects */
const AUDV = 1;
let AC = null, master = null, musBus = null, ambBus = null, sfxBus = null;
let soundOn = !MUTE;
function ac(){
  if (MUTE) return null;
  if (!AC){
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { AC = new C({ latencyHint: "playback" }); } catch (e) { AC = new C(); }
    master = AC.createGain(); master.gain.value = soundOn ? 1 : 0;
    const comp = AC.createDynamicsCompressor();
    comp.threshold.value = -8; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .25;
    master.connect(comp); comp.connect(AC.destination);
    musBus = AC.createGain(); musBus.gain.value = .9; musBus.connect(master);
    ambBus = AC.createGain(); ambBus.gain.value = .55; ambBus.connect(master);
    sfxBus = AC.createGain(); sfxBus.gain.value = .8; sfxBus.connect(master);
  }
  if (AC.state === "suspended") AC.resume().catch(() => {});
  return AC;
}
/* iPhone only starts audio from inside a tap: a silent buffer played there unlocks it for good */
function unlockAudio(){
  const C = ac();
  if (!C) return;
  try { const b = C.createBuffer(1, 1, 22050), s = C.createBufferSource(); s.buffer = b; s.connect(C.destination); s.start(0); } catch (e) {}
}
function setSound(on){
  soundOn = on;
  if (master && AC) master.gain.setTargetAtTime(on ? 1 : 0, AC.currentTime, .05);
  if (keepAudio) keepAudio.muted = !on;
  $("#bSound").classList.toggle("off", !on);
}
$("#bSound").addEventListener("click", () => { if (!MUTE){ ac(); setSound(!soundOn); toast(soundOn ? "Sound on" : "Sound off", 1200); } });

/* decoding is done ahead, one file at a time, at a lower rate to save memory on the phone */
const bufs = new Map(), used = new Map();
let decQ = Promise.resolve(), DEC = null;
const KEEP = new Set(["sfx", "amb-sea", "amb-wind", "amb-night"]);
function decoder(){
  if (!DEC){
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    try { DEC = O ? new O(2, 1, 32000) : null; } catch (e) { DEC = null; }
  }
  return DEC || ac();
}
function decode(d, ab){
  return new Promise((res, rej) => {
    try { const q = d.decodeAudioData(ab, res, rej); if (q && q.then) q.then(res, rej); } catch (e) { rej(e); }
  });
}
function load(name){
  if (MUTE) return Promise.resolve(null);
  used.set(name, performance.now());
  if (!bufs.has(name)){
    const p = (decQ = decQ.then(async () => {
      try {
        const r = await fetch(`audio/${name}.m4a?v=${AUDV}`);
        if (!r.ok) return null;
        const d = decoder();
        return d ? await decode(d, await r.arrayBuffer()) : null;
      } catch (e) { return null; }
    }));
    bufs.set(name, p);
    trim();
  }
  return bufs.get(name);
}
const prep = (...names) => names.forEach((n) => n && load(n));
/* keep only a few long tracks decoded at once */
function trim(){
  const long = [...bufs.keys()].filter((n) => !KEEP.has(n) && n !== (track && track.name) && !loops.has(n));
  long.sort((a, b) => used.get(a) - used.get(b));
  while (long.length > 3) bufs.delete(long.shift());
}

/* ------------------------------------------------------------ the song that's playing now: a clock the story follows */
let track = null;
const meta = (name) => (window.AUD && AUD[name]) || { dur: 30, cues: {} };
function clockNow(){ return AC && !MUTE ? AC.currentTime : performance.now() / 1000 * SPEED; }
function play(name, { at = 0, fade = .02, vol = 1, wait: maxWait = 7000 } = {}){
  stopTrack(1.2);
  const h = { name, m: meta(name), t0: null, src: null, g: null, ended: false };
  track = h;
  h.ready = (async () => {
    const C = ac();
    let b = null;
    if (C) b = await Promise.race([load(name), wait(maxWait).then(() => null)]);
    if (track !== h) return h;
    if (C && b){
      const s = C.createBufferSource(), g = C.createGain();
      s.buffer = b; s.connect(g); g.connect(musBus);
      const t = C.currentTime + .05;
      g.gain.setValueAtTime(fade > .03 ? 0 : vol, t);
      if (fade > .03) g.gain.linearRampToValueAtTime(vol, t + fade);
      s.start(t, at);
      h.src = s; h.g = g; h.t0 = t - at;
      s.onended = () => { h.ended = true; };
    } else {
      h.t0 = clockNow() - at;
    }
    return h;
  })();
  return h;
}
function stopTrack(fade = 1){
  const h = track;
  if (!h) return;
  track = null;
  h.ended = true;
  if (h.src && AC){
    const t = AC.currentTime;
    try {
      h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0, t + fade);
      h.src.stop(t + fade + .05);
    } catch (e) {}
  }
}
function pos(h = track){
  if (!h || h.t0 == null) return -1;
  return clockNow() - h.t0;
}
/* resolves when the track reaches `sec` (or a named cue) */
function until(h, sec){
  if (typeof sec === "string") sec = (h.m.cues || {})[sec];
  if (sec == null) return live(Promise.resolve());
  return live(new Promise((res) => {
    const step = () => {
      if (track !== h && h.ended) return res();
      if (h.t0 != null && pos(h) >= sec) return res();
      setTimeout(step, 50);
    };
    step();
  }));
}

/* ------------------------------------------------------------ loops and ambience */
const loops = new Map();
async function loopOn(name, { vol = 1, fade = 2, bus } = {}){
  if (MUTE || loops.has(name)) return;
  const C = ac();
  if (!C) return;
  const rec = { g: null, s: null, dead: false };
  loops.set(name, rec);
  const b = await load(name);
  if (!b || rec.dead) return;
  const m = meta(name), s = C.createBufferSource(), g = C.createGain();
  s.buffer = b; s.loop = true;
  const [a, z] = m.loop || [0, b.duration];
  s.loopStart = a; s.loopEnd = z;
  s.connect(g); g.connect(bus || (name.startsWith("amb") ? ambBus : musBus));
  const t = C.currentTime + .05;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + fade);
  s.start(t, a);
  rec.g = g; rec.s = s;
}
function loopOff(name, fade = 2){
  const rec = loops.get(name);
  if (!rec) return;
  loops.delete(name);
  rec.dead = true;
  if (rec.s && AC){
    const t = AC.currentTime;
    try { rec.g.gain.cancelScheduledValues(t); rec.g.gain.setValueAtTime(rec.g.gain.value, t); rec.g.gain.linearRampToValueAtTime(0, t + fade); rec.s.stop(t + fade + .05); } catch (e) {}
  }
}
function loopVol(name, vol, sec = 1.5){
  const rec = loops.get(name);
  if (rec && rec.g && AC){ const t = AC.currentTime; rec.g.gain.cancelScheduledValues(t); rec.g.gain.setValueAtTime(rec.g.gain.value, t); rec.g.gain.linearRampToValueAtTime(vol, t + sec); }
}
function ambience(list = [], fade = 2.5){
  for (const n of [...loops.keys()]) if (n.startsWith("amb") && !list.some(([m]) => m === n)) loopOff(n, fade);
  for (const [n, v] of list){ if (loops.has(n)) loopVol(n, v, fade); else loopOn(n, { vol: v, fade }); }
}
function allLoopsOff(fade = 1.5){ for (const n of [...loops.keys()]) loopOff(n, fade); }

/* ------------------------------------------------------------ effects from one sprite file */
let sfxBuf = null;
function sfx(name, vol = 1, rate = 1){
  const C = ac();
  if (!C) return;
  const at = ((AUD.sfx || {}).at || {})[name];
  if (!at) return;
  const go = (b) => {
    const s = C.createBufferSource(), g = C.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g); g.connect(sfxBus);
    s.start(C.currentTime + .01, at[0], at[1]);
  };
  if (sfxBuf) go(sfxBuf);
  else load("sfx").then((b) => { if (b){ sfxBuf = b; go(b); } });
}

/* ------------------------------------------------------------ lyrics, a syllable at a time */
const lyEl = $("#lyric"), lyLn = $(".ln", lyEl);
let lyH = null, lyRaf = 0, lyKey = "";
function syl(w){ return w.endsWith("-") ? w.slice(0, -1) : w + " "; }
function lyrics(h){
  lyH = h; lyKey = "";
  cancelAnimationFrame(lyRaf);
  if (!h || !h.m.marks){ lyEl.classList.remove("on"); return; }
  const marks = h.m.marks, L = h.m.lines;
  const step = () => {
    if (lyH !== h) return;
    lyRaf = requestAnimationFrame(step);
    const t = h.audio ? h.audio.currentTime : pos(h);
    let i = -1;
    for (let k = 0; k < marks.length && marks[k][0] <= t + .05; k++) i = k;
    const [, li, si] = i >= 0 ? marks[i] : [0, -1, -1];
    const key = `${li}:${si}`;
    if (key === lyKey) return;
    lyKey = key;
    if (li < 0){ lyEl.classList.remove("on"); return; }
    const line = L[li];
    if (lyLn.dataset.li !== String(li) || lyLn.dataset.n !== h.name){
      lyLn.dataset.li = li; lyLn.dataset.n = h.name;
      lyLn.innerHTML = line.map((w) => `<span>${syl(w)}</span>`).join("");
    }
    $$("span", lyLn).forEach((s, k) => s.classList.toggle("on", k <= si));
    lyEl.classList.add("on");
  };
  step();
}
function lyricsOff(){ lyH = null; cancelAnimationFrame(lyRaf); lyEl.classList.remove("on"); }

/* ------------------------------------------------------------ the whole carol, as a keepsake (streams, not decoded) */
let keepAudio = null;
function keepPlay(onEnd){
  stopTrack(1); allLoopsOff(1.5);
  if (!keepAudio){
    keepAudio = new Audio(`audio/carol-for-jess.m4a?v=${AUDV}`);
    keepAudio.preload = "auto";
  }
  keepAudio.muted = !soundOn;
  keepAudio.currentTime = 0;
  const p = keepAudio.play(); if (p && p.catch) p.catch(() => {});
  const h = { name: "carol-for-jess", m: meta("carol-for-jess"), audio: keepAudio };
  keepAudio.onended = () => { lyricsOff(); onEnd && onEnd(); };
  lyrics(h);
  return h;
}
function keepStop(){ if (keepAudio){ keepAudio.pause(); keepAudio.onended = null; } lyricsOff(); }
