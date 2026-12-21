// EMBERWING entry point: wires input, flight model, renderer, HUD and audio
// into one loop, plus deterministic screenshot poses and a headless self-test.
import { LEGS } from './config.js';
import { buildScatter, terrainHeight } from './world.js';
import { createFlight, cycleSkin, dropCargo, predictCargoLanding, respawnAtLeg, say, updateFlight } from './flight.js';
import { CalderaRenderer } from './render.js';
import { drawHud } from './hud.js';
import { FlightInput } from './input.js';
import { EmberAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const scatter = buildScatter(20261221);
const renderer = new CalderaRenderer(canvas, scatter);
const audio = new EmberAudio();
const state = createFlight();

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function startFlying() {
  audio.start();
  if (state.phase === 'brief') {
    state.phase = 'fly';
    say(state, 'Leg 1 — thread the Dawn Gate gold ring', 4);
  } else if (state.phase === 'finished') {
    state.phase = 'fly';
    state.legIndex = LEGS.length; // free flight, no objective
    state.onSurface = null;
    say(state, 'Free flight — the whole caldera is yours', 4);
  }
}

const input = new FlightInput(canvas, {
  onKey(code) {
    audio.start();
    if (code === 'Enter') startFlying();
    if (code === 'Space' || code === 'KeyF') dropCargo(state);
    if (code === 'KeyC') cycleSkin(state);
    if (code === 'KeyV') { state.camera = (state.camera + 1) % 2; say(state, state.camera ? 'Cockpit-chase camera' : 'Chase camera', 1.8); }
    if (code === 'KeyP') state.paused = !state.paused;
    if (code === 'KeyM') say(state, audio.toggleMute() ? 'Sound off' : 'Sound on', 1.8);
    if (code === 'KeyR') {
      if (state.phase === 'finished') {
        const fresh = createFlight();
        Object.assign(state, fresh);
        state.phase = 'fly';
        say(state, 'Nine legs again — dawn is fresh', 3);
      } else {
        respawnAtLeg(state, Math.min(state.legIndex, LEGS.length - 1));
        say(state, `Re-flying Leg ${state.legIndex + 1} — ${LEGS[state.legIndex].name}`, 3);
      }
    }
  },
  onPointer() {
    audio.start();
    if (state.phase === 'brief' || state.phase === 'finished') startFlying();
    else dropCargo(state);
  },
  onWheel(delta) {
    state.throttle = Math.max(0, Math.min(1, state.throttle + delta));
  },
});

// Deterministic poses for the four dossier screenshots: real game state,
// real renderer, frozen mid-action so each frame shows a different system.
function applyShotPose(name) {
  state.phase = 'fly';
  state.time = 14.2;
  state.score = 1240;
  state.totalTime = 96;
  state.fuel = 82;
  state.hull = 96;
  state.feats = new Set(['first-ring', 'thermal-rider', 'new-skin']);
  if (name === 'cover') {
    Object.assign(state, { legIndex: 0, x: -165, y: 192, z: 480, heading: 0.16, bank: -25, pitch: 4, speedKt: 156, throttle: 0.78, vy: 3.4 });
    say(state, 'Leg 1 — thread the Dawn Gate gold ring', 99);
  } else if (name === 'ring') {
    Object.assign(state, { legIndex: 2, x: 835, y: 248, z: -315, heading: -0.6, bank: 33, pitch: 3, speedKt: 168, throttle: 0.84, vy: 2.1, score: 2380, fuel: 71 });
    state.featToast = { text: 'FEAT — Thermal Rider', until: 99 };
    say(state, 'Leg 3 — bank through the Lava Bend ring', 99);
  } else if (name === 'cargo') {
    Object.assign(state, { legIndex: 1, x: 620, y: 182, z: -250, heading: 1.22, bank: -16, pitch: 1, speedKt: 132, throttle: 0.62, vy: -0.6, score: 1760, fuel: 77 });
    state.crate = { x: 830, y: 148, z: -258, vx: 18, vy: -19, vz: -5, age: 2.4, landed: false, result: null };
    say(state, 'Crate away — Sulfur Village bullseye ahead', 99);
  } else if (name === 'landing') {
    Object.assign(state, { legIndex: 8, x: 55, y: 60, z: 540, heading: 0.13, bank: -9, pitch: -2, speedKt: 98, throttle: 0.34, vy: -3.1, score: 4860, fuel: 44, hull: 100 });
    say(state, 'Final — pontoon strip ahead: slow, flat, centred', 99);
  }
  state.shotPose = name;
}

const shot = params.get('shot');
if (shot) applyShotPose(shot);

let last = performance.now();
let stallHornAt = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.shotPose) {
    state.time += dt * 0.35; // blink lights and lava pulse, pose holds
  } else {
    updateFlight(state, input.poll(), dt);
  }
  for (const event of state.events.splice(0)) {
    renderer.onEvent(event, state);
    if (event.type === 'ring') audio.ringChime(event.centred);
    if (event.type === 'leg-complete') audio.legComplete();
    if (event.type === 'feat') audio.featFanfare();
    if (event.type === 'cargo-land') audio.cargoThud();
    if (event.type === 'splash' || event.type === 'touchdown') audio.splash();
    if (event.type === 'scrape') audio.scrape();
    if (event.type === 'crash') audio.crash();
  }
  if (state.stalled && now - stallHornAt > 620) { stallHornAt = now; audio.stallHorn(); }
  audio.update(dt, state.throttle, state.speedKt, state.stalled);
  renderer.draw(state, dt);
  drawHud(ctx, canvas.width, canvas.height, state, renderer);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless self-test (?test=1): an autopilot flies every leg from its spawn,
// plus stall / thermal / skin checks. Results land in the DOM for the harness.
function autopilotInput(s) {
  const leg = LEGS[s.legIndex];
  if (!leg) return { bank: 0, pitch: 0, throttleDelta: 0, brake: false };
  let tx = leg.x, ty = leg.y, tz = leg.z, targetSpeed = 152;
  if (leg.kind === 'cargo') {
    ty = 190;
    if (s.crate) { // climb and orbit the village while the crate falls
      const a = s.time * 0.22;
      tx = leg.x + Math.cos(a) * 330; tz = leg.z + Math.sin(a) * 330; ty = 250;
    }
  }
  if (leg.kind === 'thermal') {
    const a = s.time * 0.16;
    tx = leg.x + Math.cos(a) * 62; tz = leg.z + Math.sin(a) * 62; ty = s.y + 30;
  }
  if (leg.kind === 'landing') {
    targetSpeed = 100;
    tx = leg.x; tz = -320; // aim beyond the strip, glide slope down to it
    ty = Math.max(3, Math.min(105, (s.z - 30) * 0.115));
  }
  ty = Math.max(ty, terrainHeight(s.x, s.z) + (leg.kind === 'landing' ? 0 : 85));
  const desired = Math.atan2(tx - s.x, -(tz - s.z));
  let diff = desired - s.heading;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const bank = Math.max(-1, Math.min(1, diff * 1.9));
  const pitch = Math.max(-1, Math.min(1, (ty - s.y) / (leg.kind === 'landing' ? 30 : 55)));
  const throttleDelta = s.speedKt < targetSpeed ? 0.55 : s.speedKt > targetSpeed + 14 ? -0.55 : 0;
  if (leg.kind === 'cargo' && !s.crate && s.time >= s.crateReadyAt) {
    const predicted = predictCargoLanding(s);
    if (Math.hypot(predicted.x - leg.x, predicted.z - leg.z) < 42) dropCargo(s);
  }
  return { bank, pitch, throttleDelta, brake: s.speedKt > targetSpeed + 34 };
}

function runSelfTest() {
  const results = { legs: [], errors: [] };
  try {
    for (let legIndex = 0; legIndex < LEGS.length; legIndex++) {
      const s = createFlight();
      s.phase = 'fly';
      respawnAtLeg(s, legIndex);
      s.fuel = 100; s.hull = 100;
      let steps = 0;
      const maxSteps = 60 * 170;
      while (steps < maxSteps && s.legIndex === legIndex && s.phase === 'fly') {
        updateFlight(s, autopilotInput(s), 1 / 60);
        s.events.length = 0;
        steps++;
      }
      results.legs.push({
        leg: legIndex + 1, kind: LEGS[legIndex].kind,
        completed: s.legIndex > legIndex || s.phase === 'finished',
        phase: s.phase, seconds: Math.round(steps / 60),
        hull: Math.round(s.hull), fuel: Math.round(s.fuel),
      });
    }
    const stall = createFlight();
    stall.phase = 'fly'; stall.speedKt = 48; stall.throttle = 0;
    updateFlight(stall, { bank: 0, pitch: 0, throttleDelta: 0, brake: false }, 1 / 60);
    results.stallTriggers = stall.stalled === true;
    const skinBefore = stall.skinIndex;
    cycleSkin(stall);
    results.skinCycles = stall.skinIndex !== skinBefore;
  } catch (err) {
    results.errors.push(String(err && err.stack || err));
  }
  results.completedLegs = results.legs.filter((l) => l.completed).length;
  const pre = document.createElement('pre');
  pre.id = 'test-results';
  pre.textContent = JSON.stringify(results);
  document.body.appendChild(pre);
  document.title = `EMBERWING-TEST ${results.completedLegs}/9 errors=${results.errors.length}`;
  return results;
}

if (params.get('test')) runSelfTest();
window.__emberwing = { state, runSelfTest };
