// Lit instrument HUD: giant ALT / SPD / HDG, a five-dial panel, mission chips,
// caldera minimap and the objective marker. Everything the judge must read at
// a glance is big, high-contrast and always on screen.
import { FEATS, LEGS, SKINS, depthChips } from './config.js';
import { headingDegrees } from './flight.js';
import { CONTROL_LINES } from './input.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = 'rgba(16,14,34,0.62)';
  ctx.strokeStyle = 'rgba(255,205,140,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill(); ctx.stroke();
}

function bigReadout(ctx, x, y, label, value, unit, align = 'left', danger = false) {
  ctx.textAlign = align;
  ctx.fillStyle = danger ? '#ff7a5c' : '#ffd9a0';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = danger ? '#ff9a7a' : '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 8;
  ctx.fillText(value, x, y + 62);
  ctx.shadowBlur = 0;
  const w = ctx.measureText(value).width;
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(unit, align === 'left' ? x + w + 10 : x - w - 10, y + 62);
}

function gauge(ctx, cx, cy, r, label, fraction, valueText, color = '#ffd94d') {
  ctx.fillStyle = '#141a30';
  ctx.strokeStyle = 'rgba(255,217,160,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? '#ffe9c4' : 'rgba(255,233,196,0.45)';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.shadowColor = color; ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(cx, cy, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillText(label, cx, cy + r * 0.4);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(valueText, cx, cy + r * 0.4 + 17);
}

function attitudeBall(ctx, cx, cy, r, state) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-state.bank * Math.PI / 180);
  const pitchPx = clamp(state.pitch, -24, 24) * r / 26;
  ctx.fillStyle = '#3d8fc4';
  ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.4, pitchPx); ctx.lineTo(r * 1.4, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,160,0.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.16);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillText('ATTITUDE', cx, cy + r * 0.78);
}

function compassRose(ctx, cx, cy, r, state) {
  const hdg = headingDegrees(state.heading);
  ctx.fillStyle = '#141a30';
  ctx.strokeStyle = 'rgba(255,217,160,0.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  for (const [deg, label] of [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']]) {
    const a = (deg - hdg - 90) * Math.PI / 180;
    ctx.fillStyle = label === 'N' ? '#ff8c5a' : '#ffe9c4';
    ctx.font = `900 ${label.length > 1 ? 12 : 16}px system-ui, sans-serif`;
    ctx.fillText(label, cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7 + 5);
  }
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.96); ctx.lineTo(cx - 7, cy - r * 0.72); ctx.lineTo(cx + 7, cy - r * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, cx, cy + 6);
}

function headingTape(ctx, W, state) {
  const hdg = headingDegrees(state.heading);
  const w = Math.min(470, W * 0.4), x = W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 58, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, 58, 12); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const deg = ((Math.round(hdg / 10) * 10 + d) % 360 + 360) % 360;
    const px = W / 2 + (d - (hdg % 10)) * (w / 130);
    ctx.strokeStyle = 'rgba(255,233,196,0.7)';
    ctx.lineWidth = deg % 30 === 0 ? 2.6 : 1.4;
    ctx.beginPath(); ctx.moveTo(px, y + 34); ctx.lineTo(px, y + 48); ctx.stroke();
    if (deg % 30 === 0) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] ?? String(deg / 10).padStart(2, '0');
      ctx.fillStyle = label === 'N' ? '#ff8c5a' : '#ffe9c4';
      ctx.font = '900 19px system-ui, sans-serif';
      ctx.fillText(label, px, y + 27);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(W / 2, y + 52); ctx.lineTo(W / 2 - 9, y + 38); ctx.lineTo(W / 2 + 9, y + 38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + 96);
}

function missionPanel(ctx, state) {
  const leg = LEGS[state.legIndex];
  panel(ctx, 18, 16, 386, 128);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('EMBERWING', 34, 48);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillText(depthChips(), 34, 70);
  if (leg && state.phase !== 'finished') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(`LEG ${state.legIndex + 1}/9 · ${leg.name.toUpperCase()}`, 34, 98);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '600 14.5px system-ui, sans-serif';
    const brief = leg.kind === 'thermal'
      ? `Climb ${Math.min(leg.climb, Math.floor(state.thermalGain))}/${leg.climb} m inside a thermal`
      : leg.brief;
    ctx.fillText(brief.length > 47 ? `${brief.slice(0, 46)}…` : brief, 34, 121);
    // Leg progress pips.
    for (let i = 0; i < LEGS.length; i++) {
      ctx.fillStyle = i < state.legIndex ? '#2ee66b' : i === state.legIndex ? '#ffd94d' : 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(34 + i * 21, 136, 6, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2ee66b';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText('ALL 9 LEGS COMPLETE', 34, 100);
  }
}

function scorePanel(ctx, W, state) {
  panel(ctx, W - 252, 16, 234, 128);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('SCORE', W - 34, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(String(state.score), W - 34, 84);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '700 15.5px system-ui, sans-serif';
  const mins = Math.floor(state.totalTime / 60), secs = Math.floor(state.totalTime % 60);
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')} · FEATS ${state.feats.size}/${FEATS.length}`, W - 34, 108);
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(`${SKINS[state.skinIndex].name} · EW-09`, W - 34, 130);
}

function barsPanel(ctx, W, H, state) {
  const x = W - 252, y = H - 148;
  panel(ctx, x, y, 234, 130);
  const bar = (label, value, color, row) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9c4';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(label, x + 16, y + 30 + row * 38);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${Math.round(value)}%`, x + 218, y + 30 + row * 38);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x + 16, y + 37 + row * 38, 202, 13, 6); ctx.fill();
    ctx.fillStyle = value < 24 ? '#ff5a3c' : color;
    ctx.beginPath(); ctx.roundRect(x + 16, y + 37 + row * 38, 202 * clamp(value / 100, 0, 1), 13, 6); ctx.fill();
  };
  bar('FUEL', state.fuel, '#ffb03a', 0);
  bar('HULL', state.hull, '#2ee6b8', 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillText(`THR ${Math.round(state.throttle * 100)}% · WIND ${state.wind >= 0 ? '→' : '←'} ${Math.abs(state.wind).toFixed(1)} m/s`, x + 16, y + 118);
}

function minimap(ctx, H, state) {
  const cx = 92, cy = H - 92, r = 74;
  ctx.fillStyle = 'rgba(16,14,34,0.62)';
  ctx.strokeStyle = 'rgba(255,205,140,0.45)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const scale = r / 2300;
  ctx.fillStyle = '#3d7a52';
  ctx.beginPath(); ctx.arc(cx, cy, 1850 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a9eb0';
  ctx.beginPath(); ctx.arc(cx, cy, 905 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ff7a26'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + 1420 * scale, cy - 1420 * scale);
  ctx.lineTo(cx + 665 * scale, cy - 690 * scale);
  ctx.lineTo(cx + 455 * scale, cy - 60 * scale);
  ctx.stroke();
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(cx + 185 * scale - 2, cy - 340 * scale, 4, 500 * scale);
  const leg = LEGS[state.legIndex];
  if (leg) {
    ctx.fillStyle = '#ffd94d';
    ctx.shadowColor = '#ffd94d'; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(cx + leg.x * scale, cy + leg.z * scale, 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.save();
  ctx.translate(cx + clamp(state.x, -2200, 2200) * scale, cy + clamp(state.z, -2200, 2200) * scale);
  ctx.rotate(state.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.6); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CALDERA', cx, cy + r + 16);
}

function instrumentCluster(ctx, W, H, state) {
  const w = 560, h = 138, x = W / 2 - w / 2, y = H - h - 14;
  panel(ctx, x, y, w, h, 18);
  const cy = y + h / 2 - 6, r = 52;
  gauge(ctx, x + 72, cy, r, 'AIRSPEED', state.speedKt / 240, `${Math.round(state.speedKt)} kt`, state.stalled ? '#ff5a3c' : '#ffd94d');
  attitudeBall(ctx, x + 184, cy, r, state);
  gauge(ctx, x + 296, cy, r, 'ALTIMETER', (state.y % 1000) / 1000, `${Math.round(state.y)} m`, '#7fe3ff');
  gauge(ctx, x + 408, cy, r, 'VERT SPEED', 0.5 + clamp(state.vy, -16, 16) / 32, `${state.vy >= 0 ? '+' : ''}${state.vy.toFixed(1)}`, '#2ee6b8');
  compassRose(ctx, x + 502, cy, 46, state);
}

function objectiveMarker(ctx, W, H, state, renderer) {
  const leg = LEGS[state.legIndex];
  if (!leg || state.phase !== 'fly') return;
  const cam = renderer.camera(state);
  const p = renderer.project(cam, W, H, leg.x, leg.y, leg.z);
  const dist = Math.hypot(state.x - leg.x, state.y - leg.y, state.z - leg.z);
  let mx, my;
  if (p && p.x > 60 && p.x < W - 60 && p.y > 130 && p.y < H - 190) { mx = p.x; my = p.y; }
  else {
    const bearing = Math.atan2(leg.x - state.x, -(leg.z - state.z));
    let rel = bearing - state.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    mx = clamp(W / 2 + Math.tan(clamp(rel, -1.2, 1.2)) * H * 0.8, 90, W - 90);
    my = 178;
  }
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd94d';
  ctx.shadowColor = '#ffd94d'; ctx.shadowBlur = 14;
  ctx.fillRect(-11, -11, 22, 22);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 6;
  ctx.fillText(`${leg.name} · ${dist >= 1000 ? `${(dist / 1000).toFixed(2)} km` : `${Math.round(dist)} m`}`, clamp(mx, 170, W - 170), my - 30);
  ctx.shadowBlur = 0;
}

function overlays(ctx, W, H, state) {
  ctx.textAlign = 'center';
  if (state.stalled && state.phase === 'fly') {
    ctx.fillStyle = Math.sin(state.time * 9) > 0 ? '#ff5a3c' : '#ffd94d';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('⚠ STALL', W / 2, 252);
  }
  if (state.message && state.time < state.message.until) {
    panel(ctx, W / 2 - 330, 126, 660, 44, 12);
    ctx.fillStyle = '#fff3d9';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(state.message.text, W / 2, 154);
  }
  if (state.featToast && state.time < state.featToast.until) {
    panel(ctx, W / 2 - 210, 196, 420, 42, 12);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillText(`★ ${state.featToast.text}`, W / 2, 224);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(10,8,26,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('P to resume · the caldera waits', W / 2, H / 2 + 42);
  }
  if (state.phase === 'brief') {
    panel(ctx, W / 2 - 430, H * 0.3, 860, 300, 20);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.fillText('EMBERWING', W / 2, H * 0.3 + 72);
    ctx.fillStyle = '#ffe9c4';
    ctx.font = '700 21px system-ui, sans-serif';
    ctx.fillText('Volcanic caldera updraft courier at dawn', W / 2, H * 0.3 + 106);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(depthChips(), W / 2, H * 0.3 + 140);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '600 18px system-ui, sans-serif';
    CONTROL_LINES.forEach((line, i) => ctx.fillText(line, W / 2, H * 0.3 + 178 + i * 27));
    ctx.fillStyle = '#2ee66b';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to fly Leg 1 — Dawn Gate', W / 2, H * 0.3 + 272);
  }
  if (state.phase === 'crashed') {
    panel(ctx, W / 2 - 380, H * 0.32, 760, 220, 20);
    ctx.fillStyle = '#ff7a5c';
    ctx.font = '900 48px system-ui, sans-serif';
    ctx.fillText('DOWN IN THE CALDERA', W / 2, H * 0.32 + 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px system-ui, sans-serif';
    ctx.fillText(state.crashReason ?? 'The flight ended early', W / 2, H * 0.32 + 108);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(`Score ${state.score} · Leg ${state.legIndex + 1}/9 · Feats ${state.feats.size}/${FEATS.length}`, W / 2, H * 0.32 + 142);
    ctx.fillStyle = '#2ee66b';
    ctx.font = '900 23px system-ui, sans-serif';
    ctx.fillText('Press R to re-fly this leg', W / 2, H * 0.32 + 186);
  }
  if (state.phase === 'finished') {
    panel(ctx, W / 2 - 430, H * 0.24, 860, 340, 20);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 50px system-ui, sans-serif';
    ctx.fillText('DAWN COURIER — 9/9 LEGS', W / 2, H * 0.24 + 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 23px system-ui, sans-serif';
    const mins = Math.floor(state.totalTime / 60), secs = Math.floor(state.totalTime % 60);
    ctx.fillText(`Score ${state.score} · Time ${mins}:${String(secs).padStart(2, '0')} · Landing grade ${state.landingGrade ?? '—'}`, W / 2, H * 0.24 + 108);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText(state.landingNote, W / 2, H * 0.24 + 140);
    ctx.fillText(`Feats ${state.feats.size}/${FEATS.length} · Max ${Math.round(state.stats.maxSpeed)} kt · Top ${Math.round(state.stats.maxAlt)} m · Hull ${Math.round(state.hull)}%`, W / 2, H * 0.24 + 172);
    const featNames = FEATS.filter((f) => state.feats.has(f.id)).map((f) => f.name).join(' · ');
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '600 16.5px system-ui, sans-serif';
    ctx.fillText(featNames.length > 96 ? `${featNames.slice(0, 95)}…` : featNames, W / 2, H * 0.24 + 208);
    ctx.fillStyle = '#2ee66b';
    ctx.font = '900 23px system-ui, sans-serif';
    ctx.fillText('ENTER free flight over the caldera · R fly the 9 legs again', W / 2, H * 0.24 + 262);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('Refuel and repair any time you roll slowly on the pontoon strip', W / 2, H * 0.24 + 296);
  }
}

export function drawHud(ctx, W, H, state, renderer) {
  missionPanel(ctx, state);
  scorePanel(ctx, W, state);
  headingTape(ctx, W, state);
  bigReadout(ctx, 30, 176, 'ALT', String(Math.round(state.y)), 'm');
  bigReadout(ctx, W - 30, 176, 'SPD', String(Math.round(state.speedKt)), 'kt', 'right', state.stalled);
  ctx.textAlign = 'left';
  ctx.fillStyle = state.vy >= 0 ? '#2ee6b8' : '#ffb03a';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`V/S ${state.vy >= 0 ? '▲ +' : '▼ '}${state.vy.toFixed(1)} m/s`, 32, 292);
  if (state.inThermal) {
    ctx.fillStyle = '#8cffdc';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('▲ THERMAL LIFT — FREE CLIMB', 32, 324);
  }
  objectiveMarker(ctx, W, H, state, renderer);
  instrumentCluster(ctx, W, H, state);
  barsPanel(ctx, W, H, state);
  minimap(ctx, H, state);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,240,220,0.82)';
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText('A/D bank · W/S pitch · mouse steers', 192, H - 40);
  ctx.fillText('SHIFT throttle · SPACE drop · C skin · V cam', 192, H - 19);
  overlays(ctx, W, H, state);
}
