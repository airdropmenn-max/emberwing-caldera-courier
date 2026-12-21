// Flight model and mission logic: throttle/turn discipline, stall buffet,
// thermal lift, fuel and hull decisions, cargo drops and graded landings.
import { FEATS, LEGS, SKINS, STALL_KT, THERMALS } from './config.js';
import { lavaDistance, surfaceAt, terrainHeight, thermalLiftAt } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KT = 0.514444; // knots to metres per second

export function headingVector(heading) {
  return { x: Math.sin(heading), z: -Math.cos(heading) };
}
export function headingDegrees(heading) {
  return ((heading * 180 / Math.PI) % 360 + 360) % 360;
}

function spawnForLeg(index) {
  const leg = LEGS[index];
  if (index === 0) return { x: 0, y: 182, z: 640, heading: 0 };
  if (leg.kind === 'landing') return { x: leg.x, y: 128, z: 720, heading: 0 };
  const prev = LEGS[index - 1];
  const dx = leg.x - prev.x, dz = leg.z - prev.z;
  const len = Math.hypot(dx, dz) || 1;
  return {
    x: leg.x - (dx / len) * 780,
    y: Math.max(leg.y + 55, 215),
    z: leg.z - (dz / len) * 780,
    heading: Math.atan2(dx, -dz),
  };
}

export function createFlight() {
  const s = {
    phase: 'brief', // brief -> fly -> crashed / finished
    time: 0, legIndex: 0, legTime: 0, totalTime: 0,
    x: 0, y: 182, z: 640, heading: 0, pitch: 2, bank: 0,
    speedKt: 142, throttle: 0.68, vy: 0, fuel: 100, hull: 100,
    score: 0, skinIndex: 0, camera: 0, paused: false,
    crate: null, crateReadyAt: 0, cargoDelivered: 0, ringsThreaded: 0,
    thermalGain: 0, thermalStreak: 0, stalled: false, wasStalled: false,
    onSurface: null, landingGrade: null, landingNote: '', wind: 0,
    feats: new Set(), featToast: null, message: null, events: [],
    stats: { maxSpeed: 0, maxAlt: 0, maxBank: 0, hardLandings: 0 },
    prevRingSide: null, heatWarning: 0,
  };
  respawnAtLeg(s, 0);
  return s;
}

export function respawnAtLeg(s, index) {
  const spawn = spawnForLeg(index);
  s.legIndex = index;
  s.x = spawn.x; s.y = spawn.y; s.z = spawn.z; s.heading = spawn.heading;
  s.pitch = 1; s.bank = 0; s.speedKt = 144; s.throttle = 0.7; s.vy = 0;
  s.legTime = 0; s.crate = null; s.thermalGain = 0; s.thermalStreak = 0;
  s.onSurface = null; s.prevRingSide = null; s.phase = 'fly';
  if (s.fuel < 35) s.fuel = 65;
  if (s.hull < 40) s.hull = 70;
}

export function unlockFeat(s, id) {
  if (s.feats.has(id)) return;
  s.feats.add(id);
  const feat = FEATS.find((f) => f.id === id);
  s.featToast = { text: `FEAT — ${feat.name}`, until: s.time + 3.4 };
  s.events.push({ type: 'feat', id });
  s.score += 75;
}

export function say(s, text, seconds = 3.2) {
  s.message = { text, until: s.time + seconds };
}

function completeLeg(s, points, note) {
  const leg = LEGS[s.legIndex];
  const timeBonus = Math.max(0, Math.round((leg.par - s.legTime) * 4));
  s.score += points + timeBonus;
  s.events.push({ type: 'leg-complete', leg: s.legIndex });
  if (s.legIndex >= LEGS.length - 1) {
    s.phase = 'finished';
    unlockFeat(s, 'dawn-courier');
    if (s.hull >= 99.5) unlockFeat(s, 'untouched');
    say(s, `All 9 legs flown — ${note}`, 6);
  } else {
    s.legIndex += 1;
    s.legTime = 0; s.crate = null; s.thermalGain = 0; s.prevRingSide = null;
    say(s, `Leg ${s.legIndex} done (+${points + timeBonus}). Next: ${LEGS[s.legIndex].name}`, 4.2);
  }
}

export function dropCargo(s) {
  const leg = LEGS[s.legIndex];
  if (s.phase !== 'fly' || !leg || leg.kind !== 'cargo' || s.crate || s.time < s.crateReadyAt) return false;
  const f = headingVector(s.heading);
  const speedMs = s.speedKt * KT;
  s.crate = {
    x: s.x, y: s.y - 4, z: s.z,
    vx: f.x * speedMs * 0.92, vy: s.vy - 2, vz: f.z * speedMs * 0.92,
    age: 0, landed: false, result: null,
  };
  s.events.push({ type: 'cargo-drop' });
  say(s, 'Crate away — watch the parachute drift', 2.4);
  return true;
}

function updateCrate(s, dt) {
  const c = s.crate;
  if (!c || c.landed) return;
  c.age += dt;
  c.vy -= 9.8 * dt;
  if (c.age > 0.9) { // parachute opens: brisk descent, forward speed bleeds off
    c.vy = Math.max(c.vy, -19);
    c.vx *= (1 - 1.5 * dt); c.vz *= (1 - 1.5 * dt);
    c.vx += s.wind * 1.6 * dt;
  }
  c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
  const ground = surfaceAt(c.x, c.z).y;
  if (c.y <= ground + 2) {
    c.y = ground + 2; c.landed = true;
    const leg = LEGS[s.legIndex];
    const dist = Math.hypot(c.x - leg.x, c.z - leg.z);
    s.events.push({ type: 'cargo-land', dist });
    if (dist <= leg.radius) {
      c.result = 'delivered';
      s.cargoDelivered += 1;
      if (dist <= 25) unlockFeat(s, 'bullseye');
      if (s.cargoDelivered >= 3) unlockFeat(s, 'all-cargo');
      const points = 320 + Math.round((1 - dist / leg.radius) * 280);
      setTimeoutSafe(s, () => completeLeg(s, points, `crate ${Math.round(dist)} m from the mark`));
    } else {
      c.result = 'missed';
      s.crateReadyAt = s.time + 5;
      say(s, `Crate down ${Math.round(dist)} m off — another is loaded in 5 s`, 3.6);
      s.pendingCrateClear = s.time + 5;
    }
  }
}

// Drop sight: simulate the crate's fall from here so the HUD can paint the
// predicted landing point and arc — cargo legs are skill, not guesswork.
export function predictCargoLanding(s) {
  const f = headingVector(s.heading);
  const speedMs = s.speedKt * KT;
  const c = {
    x: s.x, y: s.y - 4, z: s.z,
    vx: f.x * speedMs * 0.92, vy: s.vy - 2, vz: f.z * speedMs * 0.92, age: 0,
  };
  const points = [];
  const dt = 0.12;
  for (let i = 0; i < 260; i++) {
    c.age += dt;
    c.vy -= 9.8 * dt;
    if (c.age > 0.9) {
      c.vy = Math.max(c.vy, -19);
      c.vx *= (1 - 1.5 * dt); c.vz *= (1 - 1.5 * dt);
      c.vx += s.wind * 1.6 * dt;
    }
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
    if (i % 4 === 0) points.push({ x: c.x, y: c.y, z: c.z });
    if (c.y <= surfaceAt(c.x, c.z).y + 2) break;
  }
  return { x: c.x, z: c.z, points };
}

// Leg completion is deferred a beat so the player sees the result land.
function setTimeoutSafe(s, fn) { s.pendingAction = { at: s.time + 1.1, fn }; }

function checkRing(s) {
  const leg = LEGS[s.legIndex];
  if (!leg || leg.kind !== 'ring') return;
  const prev = s.legIndex === 0 ? { x: 0, z: 640 } : LEGS[s.legIndex - 1];
  let nx = leg.x - prev.x, nz = leg.z - prev.z;
  const len = Math.hypot(nx, nz) || 1; nx /= len; nz /= len;
  const side = (s.x - leg.x) * nx + (s.z - leg.z) * nz;
  if (s.prevRingSide !== null && s.prevRingSide < 0 && side >= 0) {
    const radial = Math.hypot((s.x - leg.x) - side * nx, s.y - leg.y, (s.z - leg.z) - side * nz);
    if (radial <= leg.radius) {
      s.ringsThreaded += 1;
      unlockFeat(s, 'first-ring');
      if (radial <= 12) unlockFeat(s, 'dead-centre');
      if (s.ringsThreaded >= 4) unlockFeat(s, 'all-rings');
      s.events.push({ type: 'ring', centred: radial <= 12 });
      completeLeg(s, 340 + Math.round((1 - radial / leg.radius) * 260), 'ring threaded');
      return;
    }
    if (radial <= leg.radius + 14) {
      s.hull = Math.max(0, s.hull - 6);
      s.events.push({ type: 'scrape' });
      say(s, 'Clipped the ring frame — hull scratched. Come around again', 3.4);
    } else {
      say(s, 'Missed the ring — turn back through the gold gate', 3.2);
    }
  }
  s.prevRingSide = side;
}

function touchdown(s, surface) {
  const sink = s.vy;
  const leg = LEGS[s.legIndex];
  const gentle = sink > -4.5 && s.speedKt < 128 && Math.abs(s.bank) < 14;
  const firm = sink > -8 && s.speedKt < 150;
  if (surface.kind === 'lava' || (!firm && surface.kind === 'land')) {
    crash(s, surface.kind === 'lava' ? 'Into the lava river' : 'Hit the caldera wall too hard');
    return;
  }
  if (!gentle) {
    const damage = surface.kind === 'water' ? 7 : 13;
    s.hull = Math.max(0, s.hull - damage);
    s.stats.hardLandings += 1;
    s.events.push({ type: 'scrape' });
    say(s, `Hard arrival — hull ${Math.round(s.hull)}%. Flare earlier, slower`, 3.6);
    if (s.hull <= 0) { crash(s, 'Hull gave up on touchdown'); return; }
  } else {
    s.events.push({ type: surface.kind === 'water' ? 'splash' : 'touchdown' });
  }
  s.onSurface = surface.kind;
  s.y = surface.y + 2.2;
  s.vy = 0;
  if (surface.kind === 'pontoon') unlockFeat(s, 'pontoon');
  if (surface.kind === 'water') unlockFeat(s, 'water-landing');
  if (leg && leg.kind === 'landing' && surface.kind === 'pontoon') {
    const centre = Math.abs(s.x - leg.x);
    const grade = gentle && sink > -2.6 && centre < 12 ? 'S'
      : gentle ? 'A' : firm ? 'B' : 'C';
    s.landingGrade = grade;
    s.landingNote = `sink ${Math.abs(sink).toFixed(1)} m/s · ${Math.round(s.speedKt)} kt · ${Math.round(centre)} m off centreline`;
    if (grade === 'S') unlockFeat(s, 'greaser');
    completeLeg(s, { S: 900, A: 650, B: 420, C: 240 }[grade], `${grade}-grade pontoon landing`);
  } else if (surface.kind === 'pontoon') {
    say(s, 'On the pontoon — fuel and repairs while you roll. Throttle up to fly', 4);
  } else if (surface.kind === 'water') {
    say(s, 'Down on the lake. Full throttle and pitch up to lift off', 4);
  }
}

function crash(s, reason) {
  s.phase = 'crashed';
  s.crashReason = reason;
  s.score = Math.max(0, s.score - 150);
  s.events.push({ type: 'crash' });
}

export function updateFlight(s, input, dt) {
  if (s.paused || s.phase === 'brief') return;
  s.time += dt;
  s.wind = Math.sin(s.time * 0.11) * 2.4 + Math.sin(s.time * 0.043 + 2) * 1.8;
  if (s.pendingAction && s.time >= s.pendingAction.at) {
    const fn = s.pendingAction.fn; s.pendingAction = null; fn();
  }
  if (s.pendingCrateClear && s.time >= s.pendingCrateClear) {
    s.crate = null; s.pendingCrateClear = null;
    say(s, 'Fresh crate loaded — line up the drop', 2.6);
  }
  if (s.phase === 'crashed' || s.phase === 'finished') { updateCrate(s, dt); return; }

  s.legTime += dt; s.totalTime += dt;
  // Controls: bank rolls toward the stick, pitch follows, throttle spools.
  const targetBank = input.bank * 56;
  s.bank += clamp(targetBank - s.bank, -95 * dt, 95 * dt);
  if (input.bank === 0) s.bank *= (1 - 1.7 * dt);
  const targetPitch = input.pitch * 17 + 1.5;
  s.pitch += clamp(targetPitch - s.pitch, -38 * dt, 38 * dt);
  s.throttle = clamp(s.throttle + input.throttleDelta * dt, 0, 1);

  const effectiveThrottle = s.fuel > 0 ? s.throttle : 0;
  const climbCost = Math.max(0, s.pitch) * 1.15;
  let targetSpeed = 34 + effectiveThrottle * 196 - climbCost + Math.max(0, -s.pitch) * 2.4;
  if (s.onSurface) targetSpeed = effectiveThrottle > 0.72 ? 132 : effectiveThrottle * 78;
  const spool = s.onSurface ? 0.16 : 0.34;
  s.speedKt += clamp(targetSpeed - s.speedKt, -46 * dt * (input.brake ? 2.6 : 1), 30 * dt) * (spool / 0.34);
  if (input.brake && !s.onSurface) s.speedKt -= 9 * dt;
  s.speedKt = clamp(s.speedKt, 0, 238);

  s.stalled = !s.onSurface && s.speedKt < STALL_KT;
  if (s.stalled) {
    s.pitch -= 14 * dt; // nose drops
    if (!s.wasStalled) { s.events.push({ type: 'stall' }); say(s, 'STALL — nose down, throttle up, regain 70 kt', 2.8); }
  } else if (s.wasStalled && s.speedKt > 78) {
    unlockFeat(s, 'stall-recovery');
  }
  s.wasStalled = s.stalled;

  // Turn rate from bank, gentler at speed; wind nudges the track.
  const turnRate = (s.bank * Math.PI / 180) * 0.62 * (120 / Math.max(55, s.speedKt));
  if (!s.onSurface) s.heading += turnRate * dt;
  else s.heading += input.bank * 0.35 * dt * (s.speedKt / 60);

  const f = headingVector(s.heading);
  const speedMs = s.speedKt * KT;
  const { lift, inside } = thermalLiftAt(s.x, s.y, s.z, THERMALS);
  s.inThermal = inside;
  const sink = s.stalled ? 11 : 2.6 + Math.abs(s.bank) * 0.045;
  if (!s.onSurface) {
    s.vy = Math.sin(s.pitch * Math.PI / 180) * speedMs - sink + lift;
    s.x += (f.x * speedMs + s.wind * 0.55) * dt;
    s.z += f.z * speedMs * dt;
    s.y += s.vy * dt;
  } else {
    s.vy = 0;
    // Floats and pontoon planks drag: roll-out decays unless throttle is up.
    const drag = s.onSurface === 'water' ? 15 : 10;
    s.speedKt = Math.max(0, s.speedKt - drag * (1 - effectiveThrottle) * dt - (input.brake ? 22 * dt : 0));
    s.x += f.x * speedMs * dt;
    s.z += f.z * speedMs * dt;
    const surface = surfaceAt(s.x, s.z);
    s.y = surface.y + 2.2;
    if (surface.kind === 'pontoon' && s.speedKt < 26) {
      s.fuel = Math.min(100, s.fuel + 9 * dt);
      s.hull = Math.min(100, s.hull + 5 * dt);
    }
    if (s.speedKt > 74 && s.pitch > 6) {
      s.onSurface = null;
      s.y += 3;
      say(s, 'Airborne again — caldera courier back on route', 2.6);
    }
    if (surface.kind === 'land' && s.speedKt > 30) {
      s.hull = Math.max(0, s.hull - 9 * dt);
      if (s.hull <= 0) crash(s, 'Ground-looped on the ash shore');
    }
  }

  // Fuel burn rewards throttle discipline; thermals are free altitude.
  if (!s.onSurface) s.fuel = Math.max(0, s.fuel - (0.22 + effectiveThrottle ** 1.6 * 0.85) * dt);
  if (s.fuel <= 0 && !s.fuelWarned) { s.fuelWarned = true; say(s, 'Tanks dry — glide to the pontoon or the lake', 4); }
  if (s.fuel > 4) s.fuelWarned = false;

  // Lava heat punishes low passes over the river.
  const ld = lavaDistance(s.x, s.z);
  if (!s.onSurface && ld < 46 && s.y - terrainHeight(s.x, s.z) < 55) {
    s.heatWarning = 1.2;
    s.hull = Math.max(0, s.hull - 3.2 * dt);
    unlockFeat(s, 'lava-skim');
    if (s.hull <= 0) crash(s, 'Cooked over the lava river');
  } else s.heatWarning = Math.max(0, s.heatWarning - dt);

  // Terrain contact.
  if (!s.onSurface) {
    const surface = surfaceAt(s.x, s.z);
    if (s.y <= surface.y + 2.2) touchdown(s, surface);
  }
  s.y = Math.min(s.y, 1150);
  if (Math.hypot(s.x, s.z) > 3300) { // soft world edge: steer home
    s.heading += Math.sign(Math.sin(Math.atan2(-s.x, s.z) - s.heading)) * 0.5 * dt;
    say(s, 'Edge of the caldera chart — turning you home', 2.2);
  }

  // Thermal leg progress and feats.
  if (inside && !s.onSurface && s.vy > 1) {
    s.thermalStreak += s.vy * dt;
    if (s.thermalStreak > 100) unlockFeat(s, 'thermal-rider');
    const leg = LEGS[s.legIndex];
    if (leg && leg.kind === 'thermal') {
      s.thermalGain += s.vy * dt;
      if (s.thermalGain >= leg.climb) completeLeg(s, 520, 'updraft ridden to altitude');
    }
  } else if (!inside) s.thermalStreak = 0;

  s.stats.maxSpeed = Math.max(s.stats.maxSpeed, s.speedKt);
  s.stats.maxAlt = Math.max(s.stats.maxAlt, s.y);
  s.stats.maxBank = Math.max(s.stats.maxBank, Math.abs(s.bank));
  if (s.speedKt >= 215) unlockFeat(s, 'speed-demon');
  if (s.y >= 780) unlockFeat(s, 'high-alt');
  if (Math.abs(s.bank) >= 48) unlockFeat(s, 'knife-edge');
  if (!s.onSurface && s.y < 12 && s.speedKt > 105 && surfaceAt(s.x, s.z).kind === 'water') unlockFeat(s, 'lake-skim');

  checkRing(s);
  updateCrate(s, dt);
}

export function cycleSkin(s) {
  s.skinIndex = (s.skinIndex + 1) % SKINS.length;
  unlockFeat(s, 'new-skin');
  say(s, `Livery: ${SKINS[s.skinIndex].name}`, 2.2);
  return SKINS[s.skinIndex];
}
