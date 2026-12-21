// Chase-camera renderer: dawn sky, caldera terrain mesh, turquoise lake, lava
// river, pontoon strip, gold rings, villages — and a big banking floatplane.
import { LEGS, PONTOON, SKINS, THERMALS } from './config.js';
import { CRATER, lavaDistance, terrainHeight } from './world.js';
import { headingVector, predictCargoLanding } from './flight.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function mixColor(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}
const HAZE = [244, 183, 154];

export class CalderaRenderer {
  constructor(canvas, scatter) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scatter = scatter;
    this.particles = [];
    this.clouds = Array.from({ length: 26 }, (_, i) => ({
      bearing: (i * 137.5) % 360, elev: 7 + (i * 29) % 26, size: 60 + (i * 53) % 150, drift: 0.15 + (i % 5) * 0.05,
    }));
  }

  onEvent(event, state) {
    if (event.type === 'ring') this.burst(state.x, state.y, state.z, '#ffd94d', 42, 26);
    if (event.type === 'scrape') this.burst(state.x, state.y, state.z, '#ffb03a', 24, 18);
    if (event.type === 'crash') this.burst(state.x, state.y + 4, state.z, '#ff6b35', 70, 34);
    if (event.type === 'splash') this.burst(state.x, 2, state.z, '#bdf3ff', 46, 20);
  }

  burst(x, y, z, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() - 0.3;
      this.particles.push({
        x, y, z, vx: Math.cos(a) * speed * Math.random(), vy: e * speed, vz: Math.sin(a) * speed * Math.random(),
        life: 0.9 + Math.random(), age: 0, color, size: 2.4 + Math.random() * 3.4, gravity: -7,
      });
    }
  }

  camera(state) {
    const f = headingVector(state.heading);
    const back = state.camera === 1 ? 30 : 46;
    const up = state.camera === 1 ? 12 : 27;
    const pos = { x: state.x - f.x * back, y: state.y + up, z: state.z - f.z * back };
    const pc = (state.pitch * 0.3 - 7.6) * Math.PI / 180;
    const fwd = { x: f.x * Math.cos(pc), y: Math.sin(pc), z: f.z * Math.cos(pc) };
    const right = { x: -fwd.z, y: 0, z: fwd.x };
    const rl = Math.hypot(right.x, right.z) || 1; right.x /= rl; right.z /= rl;
    const camUp = {
      x: right.y * fwd.z - right.z * fwd.y,
      y: right.z * fwd.x - right.x * fwd.z,
      z: right.x * fwd.y - right.y * fwd.x,
    };
    return { pos, fwd, right, up: camUp };
  }

  project(cam, W, H, x, y, z) {
    const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
    const depth = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
    if (depth < 4) return null;
    const focal = H * 1.12;
    const sx = W / 2 + ((dx * cam.right.x + dy * cam.right.y + dz * cam.right.z) / depth) * focal;
    const sy = H / 2 - ((dx * cam.up.x + dy * cam.up.y + dz * cam.up.z) / depth) * focal;
    return { x: sx, y: sy, depth, scale: focal / depth };
  }

  draw(state, dt) {
    const { ctx, canvas } = this;
    const W = canvas.width, H = canvas.height;
    const cam = this.camera(state);
    this.drawSky(state, W, H);
    ctx.save();
    // Gentle camera roll with the bank so the world tilts, not just the plane.
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-state.bank * Math.PI / 180 * 0.16);
    ctx.translate(-W / 2, -H / 2);
    this.drawTerrain(state, cam, W, H);
    this.drawPontoon(state, cam, W, H);
    this.drawScatter(state, cam, W, H);
    this.drawThermals(state, cam, W, H);
    this.drawRingsAndTarget(state, cam, W, H);
    this.drawDropSight(state, cam, W, H);
    this.drawCrate(state, cam, W, H);
    this.updateParticles(state, cam, W, H, dt);
    this.drawPlaneShadow(state, cam, W, H);
    ctx.restore();
    this.drawPlane(state, W, H);
    // Dawn vignette + heat shimmer warning tint.
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, state.heatWarning > 0 ? 'rgba(255,60,0,0.34)' : 'rgba(24,8,32,0.34)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  drawSky(state, W, H) {
    const { ctx } = this;
    const horizon = H * (0.52 + state.pitch * 0.004);
    const sky = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
    sky.addColorStop(0, '#2b2a5e');
    sky.addColorStop(0.38, '#7a4a7e');
    sky.addColorStop(0.68, '#e8706a');
    sky.addColorStop(0.92, '#ffb36b');
    sky.addColorStop(1, '#ffd9a0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Sun low in the east-north-east; bearing relative to the nose.
    const sunBearing = 36 * Math.PI / 180;
    let rel = sunBearing - state.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) < 1.35) {
      const sx = W / 2 + Math.tan(rel) * H * 1.12;
      const sy = horizon - H * 0.13 + state.pitch * 2;
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.42);
      glow.addColorStop(0, 'rgba(255,240,200,0.95)');
      glow.addColorStop(0.16, 'rgba(255,190,110,0.55)');
      glow.addColorStop(1, 'rgba(255,160,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff6dc';
      ctx.beginPath(); ctx.arc(sx, sy, H * 0.038, 0, Math.PI * 2); ctx.fill();
    }
    // Pink dawn clouds drifting with parallax.
    for (const c of this.clouds) {
      let relC = (c.bearing * Math.PI / 180) - state.heading + state.time * c.drift * 0.01;
      relC = Math.atan2(Math.sin(relC), Math.cos(relC));
      if (Math.abs(relC) > 1.3) continue;
      const cx = W / 2 + Math.tan(relC) * H * 1.05;
      const cy = horizon - c.elev * H / 90 + state.pitch * 2.2;
      ctx.fillStyle = 'rgba(255,205,190,0.3)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(cx + (i - 2) * c.size * 0.3, cy + Math.sin(i * 2.1) * 5, c.size * (0.2 + (i % 3) * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(120,70,120,0.26)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + c.size * 0.14, c.size * 0.72, c.size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far rim silhouette, parallax-scrolling with heading.
    ctx.fillStyle = 'rgba(74,44,92,0.72)';
    ctx.beginPath();
    ctx.moveTo(-40, horizon + 6);
    for (let x = -40; x <= W + 40; x += 32) {
      const a = state.heading + (x - W / 2) / (H * 1.12);
      const peak = 46 + 58 * Math.abs(Math.sin(a * 3 + 1.2)) + 30 * Math.sin(a * 9);
      ctx.lineTo(x, horizon - peak * (H / 800));
    }
    ctx.lineTo(W + 40, horizon + 6);
    ctx.closePath(); ctx.fill();
  }

  terrainColor(state, x, z, h, dist, slopeShade = 1) {
    const ld = lavaDistance(x, z);
    const r = Math.hypot(x, z);
    let base;
    if (ld < 14) {
      const pulse = 0.78 + 0.22 * Math.sin(state.time * 3.4 + x * 0.05 + z * 0.04);
      base = [248 * pulse, 74 + 44 * pulse, 16];
    } else if (ld < 30) base = [58, 38, 40]; // black basalt banks
    else if (h < 0.6 && r < 950) {
      const glint = Math.sin(x * 0.23 + state.time * 2.2) * Math.sin(z * 0.19 - state.time * 1.7);
      base = glint > 0.93 ? [110, 216, 208] : [26, 158, 168];
      if (r > 845) base = [64, 196, 186]; // shallow turquoise shelf
    } else if (h < 7) base = [232, 203, 150]; // ash-sand shore
    else if (h < 70) base = [96, 148, 84]; // pine-green slopes
    else if (h < 170) base = [122, 116, 92]; // dry ash grass
    else if (h < 300) base = [110, 84, 96]; // volcanic rock
    else base = [168, 138, 150]; // dawn-lit rim crest
    const checker = ((Math.floor(x / 55) + Math.floor(z / 55)) % 2 + 2) % 2;
    const shade = ((h < 0.6 && r < 950) ? 1 : checker ? 0.965 : 1.035) * slopeShade;
    base = base.map((v) => clamp(v * shade, 0, 255));
    const fog = clamp((dist - 700) / 2600, 0, 0.78);
    return mixColor(base, HAZE, fog);
  }

  drawTerrain(state, cam, W, H) {
    const { ctx } = this;
    const f = headingVector(state.heading);
    const right = { x: -f.z, z: f.x };
    const rows = 37, cols = 37;
    const grid = [];
    for (let i = 0; i < rows; i++) {
      const dist = 30 * Math.pow(1.155, i);
      const row = [];
      for (let j = 0; j < cols; j++) {
        const lateral = (j / (cols - 1) - 0.5) * 2.7 * dist;
        const wx = cam.pos.x + f.x * dist + right.x * lateral;
        const wz = cam.pos.z + f.z * dist + right.z * lateral;
        const h = terrainHeight(wx, wz);
        row.push({ wx, wz, h, dist, p: this.project(cam, W, H, wx, Math.max(h, 0), wz) });
      }
      grid.push(row);
    }
    for (let i = rows - 2; i >= 0; i--) {
      for (let j = 0; j < cols - 1; j++) {
        const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], d = grid[i + 1][j];
        if (!a.p || !b.p || !c.p || !d.p) continue;
        const midH = (a.h + b.h + c.h + d.h) / 4;
        const slopeShade = clamp(1 - (d.h - a.h) / 260, 0.84, 1.13);
        ctx.fillStyle = this.terrainColor(state, (a.wx + c.wx) / 2, (a.wz + c.wz) / 2, midH, a.dist, slopeShade);
        ctx.beginPath();
        ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
        ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  drawPontoon(state, cam, W, H) {
    const { ctx } = this;
    const corners = [
      [PONTOON.x - PONTOON.halfWidth, PONTOON.zMin], [PONTOON.x + PONTOON.halfWidth, PONTOON.zMin],
      [PONTOON.x + PONTOON.halfWidth, PONTOON.zMax], [PONTOON.x - PONTOON.halfWidth, PONTOON.zMax],
    ].map(([x, z]) => this.project(cam, W, H, x, PONTOON.deckY, z));
    if (corners.some((p) => !p)) return;
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath(); ctx.fill();
    // Centreline dashes + threshold bars + edge lights.
    for (let z = PONTOON.zMin + 18; z < PONTOON.zMax - 10; z += 34) {
      const p1 = this.project(cam, W, H, PONTOON.x, PONTOON.deckY + 0.4, z);
      const p2 = this.project(cam, W, H, PONTOON.x, PONTOON.deckY + 0.4, z + 17);
      if (!p1 || !p2) continue;
      ctx.strokeStyle = 'rgba(255,246,220,0.92)';
      ctx.lineWidth = Math.max(1, p1.scale * 2.4);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
    for (let z = PONTOON.zMin + 8; z <= PONTOON.zMax; z += 42) {
      for (const side of [-1, 1]) {
        const p = this.project(cam, W, H, PONTOON.x + side * PONTOON.halfWidth, PONTOON.deckY + 2, z);
        if (!p) continue;
        const blink = 0.6 + 0.4 * Math.sin(state.time * 4 + z * 0.1);
        ctx.fillStyle = `rgba(255,210,90,${blink})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.scale * 1.7), 0, Math.PI * 2); ctx.fill();
      }
    }
    const label = this.project(cam, W, H, PONTOON.x, PONTOON.deckY + 26, PONTOON.zMin + 55);
    if (label && label.depth < 1500) {
      ctx.fillStyle = 'rgba(255,240,210,0.95)';
      ctx.font = `700 ${clamp(label.scale * 13, 10, 26)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('PONTOON 09', label.x, label.y);
    }
  }

  drawScatter(state, cam, W, H) {
    const { ctx } = this;
    const items = [];
    for (const t of this.scatter.trees) items.push({ kind: 'tree', ...t });
    for (const hse of this.scatter.houses) items.push({ kind: 'house', ...hse });
    for (const b of this.scatter.boats) items.push({ kind: 'boat', ...b, y: 0 });
    const projected = [];
    for (const it of items) {
      const p = this.project(cam, W, H, it.x, it.y, it.z);
      if (p && p.depth < 2400 && p.x > -80 && p.x < W + 80) projected.push({ it, p });
    }
    projected.sort((a, b) => b.p.depth - a.p.depth);
    for (const { it, p } of projected) {
      if (it.kind === 'tree') {
        const s = Math.min(46, it.size * p.scale);
        if (s < 2 || p.depth < 55) continue;
        ctx.fillStyle = it.tint > 0.5 ? '#1f5c3a' : '#2c7a48';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s * 1.7);
        ctx.lineTo(p.x - s * 0.42, p.y);
        ctx.lineTo(p.x + s * 0.42, p.y);
        ctx.closePath(); ctx.fill();
      } else if (it.kind === 'house') {
        const w = it.w * p.scale, hgt = it.hgt * p.scale;
        if (w < 2) continue;
        ctx.fillStyle = '#f4e6cf';
        ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
        ctx.fillStyle = it.hue;
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.62, p.y - hgt);
        ctx.lineTo(p.x, p.y - hgt * 1.55);
        ctx.lineTo(p.x + w * 0.62, p.y - hgt);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,214,120,0.95)'; // lit dawn windows
        ctx.fillRect(p.x - w * 0.28, p.y - hgt * 0.62, Math.max(1.4, w * 0.16), Math.max(1.4, hgt * 0.24));
        ctx.fillRect(p.x + w * 0.12, p.y - hgt * 0.62, Math.max(1.4, w * 0.16), Math.max(1.4, hgt * 0.24));
      } else {
        const s = Math.min(30, 17 * p.scale);
        if (s < 2 || p.depth < 70) continue;
        ctx.fillStyle = it.hue;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, s, s * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1, s * 0.08);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - s * 1.15); ctx.stroke();
        ctx.fillStyle = 'rgba(255,250,238,0.92)';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s * 1.15); ctx.lineTo(p.x + s * 0.62, p.y - s * 0.08); ctx.lineTo(p.x, p.y - s * 0.08);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  drawThermals(state, cam, W, H) {
    const { ctx } = this;
    const fwd = headingVector(state.heading);
    for (const t of THERMALS) {
      const ahead = (t.x - state.x) * fwd.x + (t.z - state.z) * fwd.z;
      if (ahead < 170 || Math.hypot(state.x - t.x, state.z - t.z) > 850) continue;
      const base = terrainHeight(t.x, t.z);
      for (let i = 0; i < 5; i++) {
        const rise = ((state.time * 26 + i * 62) % 430);
        const y = Math.max(base, 0) + 24 + rise;
        const radius = t.radius * (0.3 + rise / 1100);
        const points = [];
        for (let a = 0; a <= 20; a++) {
          const ang = (a / 20) * Math.PI * 2 + state.time * 0.7 + i;
          const p = this.project(cam, W, H, t.x + Math.cos(ang) * radius, y, t.z + Math.sin(ang) * radius);
          if (p) points.push(p);
        }
        if (points.length < 8) continue;
        const active = state.inThermal === t;
        ctx.strokeStyle = active ? 'rgba(140,255,220,0.75)' : 'rgba(255,190,110,0.22)';
        ctx.lineWidth = active ? 3.2 : 2;
        ctx.beginPath();
        points.forEach((p, idx) => idx ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.stroke();
      }
    }
  }

  drawRingsAndTarget(state, cam, W, H) {
    const { ctx } = this;
    LEGS.forEach((leg, index) => {
      if (leg.kind !== 'ring') return;
      const prev = index === 0 ? { x: 0, z: 640 } : LEGS[index - 1];
      let nx = leg.x - prev.x, nz = leg.z - prev.z;
      const len = Math.hypot(nx, nz) || 1; nx /= len; nz /= len;
      const rx = -nz, rz = nx;
      const active = index === state.legIndex;
      const done = index < state.legIndex;
      const points = [];
      for (let a = 0; a <= 36; a++) {
        const ang = (a / 36) * Math.PI * 2;
        const px = leg.x + rx * Math.cos(ang) * leg.radius;
        const pz = leg.z + rz * Math.cos(ang) * leg.radius;
        const py = leg.y + Math.sin(ang) * leg.radius;
        const p = this.project(cam, W, H, px, py, pz);
        if (p) points.push(p);
      }
      if (points.length < 10) return;
      const depth = points[0].depth;
      ctx.strokeStyle = done ? 'rgba(120,255,190,0.4)' : active ? '#ffd94d' : 'rgba(255,217,77,0.42)';
      ctx.lineWidth = clamp(1150 / depth, 2.4, active ? 19 : 9);
      ctx.shadowColor = active ? 'rgba(255,190,40,0.9)' : 'transparent';
      ctx.shadowBlur = active ? 18 : 0;
      ctx.beginPath();
      points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath();
      if (active) { ctx.fillStyle = 'rgba(255,217,77,0.13)'; ctx.fill(); }
      ctx.stroke();
      ctx.strokeStyle = active ? 'rgba(255,250,225,0.95)' : 'rgba(255,240,200,0.35)';
      ctx.lineWidth = clamp(420 / depth, 1.2, 6);
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (active) { // chevrons pointing through the gate
        const centre = this.project(cam, W, H, leg.x, leg.y, leg.z);
        if (centre) {
          ctx.fillStyle = '#fff3c4';
          const s = clamp(centre.scale * 9, 5, 22);
          const bob = Math.sin(state.time * 4) * s * 0.22;
          ctx.beginPath();
          ctx.moveTo(centre.x - s, centre.y - s * 1.7 + bob);
          ctx.lineTo(centre.x, centre.y - s * 0.9 + bob);
          ctx.lineTo(centre.x + s, centre.y - s * 1.7 + bob);
          ctx.lineTo(centre.x, centre.y - s * 1.25 + bob);
          ctx.closePath(); ctx.fill();
        }
      }
    });
    // Active cargo / landing target: bullseye, beacon pillar, village label.
    const leg = LEGS[state.legIndex];
    if (leg && (leg.kind === 'cargo' || leg.kind === 'landing' || leg.kind === 'thermal')) {
      const groundY = leg.kind === 'thermal' ? Math.max(terrainHeight(leg.x, leg.z), 0) : leg.y;
      for (const [radius, color] of [[leg.radius, 'rgba(255,90,60,0.5)'], [leg.radius * 0.55, 'rgba(255,240,220,0.55)'], [leg.radius * 0.24, 'rgba(255,90,60,0.75)']]) {
        const points = [];
        for (let a = 0; a <= 32; a++) {
          const ang = (a / 32) * Math.PI * 2;
          const p = this.project(cam, W, H, leg.x + Math.cos(ang) * radius, groundY + 1.5, leg.z + Math.sin(ang) * radius);
          if (p) points.push(p);
        }
        if (points.length < 10) continue;
        ctx.fillStyle = color;
        ctx.beginPath();
        points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.closePath(); ctx.fill();
      }
      const top = this.project(cam, W, H, leg.x, groundY + 330, leg.z);
      const bottom = this.project(cam, W, H, leg.x, groundY, leg.z);
      if (top && bottom) {
        const grad = ctx.createLinearGradient(0, top.y, 0, bottom.y);
        grad.addColorStop(0, 'rgba(255,220,120,0)');
        grad.addColorStop(1, 'rgba(255,220,120,0.55)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = clamp(bottom.scale * 7, 2, 16);
        ctx.beginPath(); ctx.moveTo(bottom.x, bottom.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      }
    }
  }

  // Predicted crate arc and landing X while a crate is aboard on a cargo leg.
  drawDropSight(state, cam, W, H) {
    const leg = LEGS[state.legIndex];
    if (!leg || leg.kind !== 'cargo' || state.crate || state.phase !== 'fly') return;
    const { ctx } = this;
    const prediction = predictCargoLanding(state);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const pt of prediction.points) {
      const p = this.project(cam, W, H, pt.x, pt.y, pt.z);
      if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.6, 1.2, 4.5), 0, Math.PI * 2); ctx.fill(); }
    }
    const groundY = Math.max(terrainHeight(prediction.x, prediction.z), 0);
    const p = this.project(cam, W, H, prediction.x, groundY + 2, prediction.z);
    if (!p) return;
    const dist = Math.hypot(prediction.x - leg.x, prediction.z - leg.z);
    const onTarget = dist <= leg.radius;
    const s = clamp(p.scale * 15, 7, 44);
    ctx.strokeStyle = onTarget ? '#2ee66b' : '#ff5a3c';
    ctx.lineWidth = clamp(p.scale * 2.6, 2, 7);
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - s * 0.42); ctx.lineTo(p.x + s, p.y + s * 0.42);
    ctx.moveTo(p.x + s, p.y - s * 0.42); ctx.lineTo(p.x - s, p.y + s * 0.42);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${clamp(p.scale * 12, 11, 24)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(onTarget ? 'DROP!' : `${Math.round(dist)} m off`, p.x, p.y - s * 0.8);
  }

  drawCrate(state, cam, W, H) {
    const c = state.crate;
    if (!c) return;
    const { ctx } = this;
    const p = this.project(cam, W, H, c.x, c.y, c.z);
    if (!p) return;
    const s = clamp(p.scale * 7, 3, 30);
    if (!c.landed && c.age > 0.9) { // parachute canopy
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s * 1.25, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x - s * 1.2, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
      ctx.moveTo(p.x + s * 1.2, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#a86a34';
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.strokeStyle = '#6e421c';
    ctx.lineWidth = Math.max(1, s * 0.1);
    ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(p.x - s / 2, p.y - s / 2); ctx.lineTo(p.x + s / 2, p.y + s / 2);
    ctx.moveTo(p.x + s / 2, p.y - s / 2); ctx.lineTo(p.x - s / 2, p.y + s / 2);
    ctx.stroke();
  }

  updateParticles(state, cam, W, H, dt) {
    const { ctx } = this;
    // Exhaust puffs, crater smoke, water spray when low and fast.
    if (state.phase === 'fly' && Math.random() < 0.75) {
      const f = headingVector(state.heading);
      this.particles.push({
        x: state.x - f.x * 16, y: state.y - 1, z: state.z - f.z * 16,
        vx: -f.x * 9, vy: 1.5, vz: -f.z * 9, life: 1.1, age: 0,
        color: 'rgba(235,225,235,0.5)', size: 3.4, gravity: 1.5,
      });
    }
    if (Math.random() < 0.28) {
      this.particles.push({
        x: CRATER.x + (Math.random() - 0.5) * 50, y: terrainHeight(CRATER.x, CRATER.z) + 26, z: CRATER.z + (Math.random() - 0.5) * 50,
        vx: 7 + state.wind, vy: 15 + Math.random() * 8, vz: -3, life: 5.5, age: 0,
        color: 'rgba(96,82,110,0.18)', size: 7 + Math.random() * 8, gravity: 2.2,
      });
    }
    if (state.phase === 'fly' && state.y < 16 && state.speedKt > 80 && Math.random() < 0.9) {
      this.particles.push({
        x: state.x + (Math.random() - 0.5) * 22, y: 1.5, z: state.z + (Math.random() - 0.5) * 22,
        vx: (Math.random() - 0.5) * 8, vy: 5 + Math.random() * 6, vz: (Math.random() - 0.5) * 8,
        life: 0.8, age: 0, color: 'rgba(210,250,255,0.75)', size: 3, gravity: -11,
      });
    }
    this.particles = this.particles.filter((p) => (p.age += dt) < p.life);
    for (const p of this.particles) {
      p.vy += (p.gravity ?? 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = this.project(cam, W, H, p.x, p.y, p.z);
      if (!s) continue;
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, clamp(p.size * s.scale * (1 + p.age * 0.7), 0.8, 52), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPlaneShadow(state, cam, W, H) {
    const ground = Math.max(terrainHeight(state.x, state.z), 0);
    const p = this.project(cam, W, H, state.x, ground + 1, state.z);
    if (!p || state.y - ground > 420) return;
    const { ctx } = this;
    const s = clamp(p.scale * 26, 4, 130) * (1 - (state.y - ground) / 700);
    ctx.fillStyle = 'rgba(20,16,40,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, s, s * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPlane(state, W, H) {
    const { ctx } = this;
    const skin = SKINS[state.skinIndex];
    const scale = (H / 800) * (state.camera === 1 ? 1.42 : 1.0);
    const buffet = state.stalled ? Math.sin(state.time * 46) * 4 : 0;
    const cx = W / 2 + buffet;
    const cy = H * (state.camera === 1 ? 0.8 : 0.585) + Math.sin(state.time * 2.1) * 2.4 - state.pitch * 1.1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.bank * Math.PI / 180 * 0.88);
    ctx.scale(scale, scale);
    const poly = (points, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fill();
    };
    // Floats on struts, below the wings.
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#33404f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(side * 34, 34); ctx.lineTo(side * 122, 96);
      ctx.moveTo(side * 96, 6); ctx.lineTo(side * 128, 96);
      ctx.stroke();
      const grad = ctx.createLinearGradient(0, 88, 0, 122);
      grad.addColorStop(0, skin.stripe); grad.addColorStop(1, skin.hullDark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(side * 122, 104, 74, 16, side * 0.045, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin.accent;
      ctx.beginPath();
      ctx.ellipse(side * 178, 99, 22, 11, side * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wings with ailerons, roundels and nav lights.
    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(side * 40, 0, side * 315, 0);
      grad.addColorStop(0, skin.wing); grad.addColorStop(1, skin.hull);
      poly([[side * 38, -56], [side * 306, -34], [side * 318, -8], [side * 300, 20], [side * 42, 2]], grad);
      ctx.strokeStyle = 'rgba(40,30,50,0.45)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(side * 150, -44); ctx.lineTo(side * 152, 10);
      ctx.moveTo(side * 238, -38); ctx.lineTo(side * 240, 14);
      ctx.moveTo(side * 60, -20); ctx.lineTo(side * 302, -2);
      ctx.stroke();
      ctx.fillStyle = skin.accent;
      ctx.beginPath(); ctx.arc(side * 196, -14, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath(); ctx.arc(side * 196, -14, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath(); ctx.arc(side * 196, -14, 4.4, 0, Math.PI * 2); ctx.fill();
      const blink = Math.sin(state.time * 5.2) > 0.55;
      ctx.fillStyle = side < 0 ? '#ff3b30' : '#2ee66b';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = blink ? 22 : 7;
      ctx.beginPath(); ctx.arc(side * 312, -6, 6.4, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      if (Math.abs(state.bank) > 30 || state.inThermal) { // wingtip vortex ribbon
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(side * 312, -2);
        ctx.quadraticCurveTo(side * 330, 42, side * 306, 86);
        ctx.stroke();
      }
    }
    // Fuselage, nose to tail, dawn gradient down the spine.
    const body = ctx.createLinearGradient(-46, 0, 46, 0);
    body.addColorStop(0, skin.hullDark); body.addColorStop(0.42, skin.hull);
    body.addColorStop(0.58, skin.wing); body.addColorStop(1, skin.hullDark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-30, -126);
    ctx.quadraticCurveTo(-52, -60, -44, 8);
    ctx.quadraticCurveTo(-38, 74, -17, 132);
    ctx.lineTo(17, 132);
    ctx.quadraticCurveTo(38, 74, 44, 8);
    ctx.quadraticCurveTo(52, -60, 30, -126);
    ctx.quadraticCurveTo(0, -140, -30, -126);
    ctx.closePath(); ctx.fill();
    // Cheatline stripe + panel lines + rivets.
    ctx.strokeStyle = skin.stripe;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-43, -18); ctx.quadraticCurveTo(0, -4, 43, -18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40,30,50,0.35)';
    ctx.lineWidth = 1.8;
    for (const y of [-96, -30, 38, 92]) {
      ctx.beginPath(); ctx.moveTo(-40 + Math.abs(y) * 0.12, y); ctx.quadraticCurveTo(0, y + 9, 40 - Math.abs(y) * 0.12, y); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(30,24,40,0.5)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath(); ctx.arc(-38 + i * 2.2, -70 + i * 21, 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(38 - i * 2.2, -70 + i * 21, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    // Cargo pod slung under the belly when a crate is aboard.
    const leg = LEGS[state.legIndex];
    if (leg && leg.kind === 'cargo' && !state.crate) {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(-21, 44, 42, 34);
      ctx.strokeStyle = '#5e3c18'; ctx.lineWidth = 3;
      ctx.strokeRect(-21, 44, 42, 34);
      ctx.beginPath();
      ctx.moveTo(-21, 44); ctx.lineTo(21, 78); ctx.moveTo(21, 44); ctx.lineTo(-21, 78);
      ctx.stroke();
    }
    // Canopy glass with pilot silhouette and headset.
    const glass = ctx.createLinearGradient(0, -104, 0, -34);
    glass.addColorStop(0, '#bdefff'); glass.addColorStop(0.55, '#2a7ea8'); glass.addColorStop(1, '#173d5c');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.ellipse(0, -68, 29, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#24304a';
    ctx.beginPath(); ctx.arc(0, -62, 13.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-15, -50, 30, 24);
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, -64, 15, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-11, -86, 7, 17, -0.35, 0, Math.PI * 2); ctx.fill();
    // Propeller disc and spinner at the nose.
    ctx.fillStyle = 'rgba(30,28,44,0.34)';
    ctx.beginPath(); ctx.ellipse(0, -132, 86, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240,240,255,0.5)';
    ctx.lineWidth = 3;
    const blade = state.time * (14 + state.throttle * 30);
    for (const off of [0, Math.PI / 2]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(blade + off) * -80, -132 + Math.sin(blade + off) * 13);
      ctx.lineTo(Math.cos(blade + off) * 80, -132 - Math.sin(blade + off) * 13);
      ctx.stroke();
    }
    ctx.fillStyle = skin.accent;
    ctx.beginPath(); ctx.ellipse(0, -132, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    // Tailplane and fin, nearest the camera, registration on the fin.
    for (const side of [-1, 1]) {
      poly([[side * 12, 104], [side * 152, 118], [side * 158, 140], [side * 14, 140]], skin.wing);
      ctx.fillStyle = skin.accent;
      ctx.fillRect(side > 0 ? 128 : -152, 119, 24, 20);
    }
    poly([[-6, 56], [4, 34], [16, 66], [15, 140], [-13, 140], [-12, 84]], skin.tail);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(1, 112); ctx.rotate(-Math.PI / 2);
    ctx.fillText('EW-09', 0, 6);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('EMBERWING', 0, 24);
    ctx.restore();
  }
}
