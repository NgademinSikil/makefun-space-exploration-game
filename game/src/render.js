// Every pixel Astral Charter draws: the star map, the worlds, the ship, the HUD
// (fuel, ore, credits, clock, charted count), the expedition log, the nav panel,
// the discovery banner, and the title, pause and results screens.
import {
  VIEW_WIDTH, VIEW_HEIGHT, SCAN_RANGE, SCAN_BUTTON, SOUND_BUTTON, DOCK_MAX_SPEED,
} from './config.js';
import { SCREEN_TITLE, SCREEN_PAUSE, SCREEN_OVER, formatClock } from './game.js';
import { shipSpeed } from './ship.js';
import { CHARTABLE_COUNT } from './sector.js';

const FONT = "'Courier New', ui-monospace, monospace";

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(6, 14, 30, ${alpha || 0.78})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(90, 200, 230, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawStarfield(ctx, game, now) {
  const cam = game.camera;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  for (const n of game.sector.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > VIEW_WIDTH + n.r || sy < -n.r || sy > VIEW_HEIGHT + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `rgba(${n.color}, ${n.alpha})`);
    g.addColorStop(1, `rgba(${n.color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
  for (const st of game.sector.stars) {
    const sx = st.x - cam.x;
    const sy = st.y - cam.y;
    if (sx < 0 || sx > VIEW_WIDTH || sy < 0 || sy > VIEW_HEIGHT) continue;
    const tw = 0.55 + 0.45 * Math.sin(now / 700 + st.twinkle);
    ctx.fillStyle = st.warm ? `rgba(255, 220, 170, ${tw})` : `rgba(210, 230, 255, ${tw})`;
    ctx.fillRect(sx, sy, st.size, st.size);
  }
}

function drawSite(ctx, game, s, now) {
  const cam = game.camera;
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  if (sx < -s.radius - 90 || sx > VIEW_WIDTH + s.radius + 90
    || sy < -s.radius - 90 || sy > VIEW_HEIGHT + s.radius + 90) return;
  const target = game.target() === s;
  if (target) {
    ctx.strokeStyle = 'rgba(255, 210, 61, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (s.kind === 'port') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#123b36';
    ctx.strokeStyle = '#37e0c8';
    ctx.lineWidth = 2;
    ctx.fillRect(-26, -26, 52, 52);
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.fillStyle = '#37e0c8';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.strokeStyle = 'rgba(55, 224, 200, 0.8)';
    ctx.beginPath();
    ctx.moveTo(-26, 0); ctx.lineTo(-44, 0);
    ctx.moveTo(26, 0); ctx.lineTo(44, 0);
    ctx.moveTo(0, -26); ctx.lineTo(0, -44);
    ctx.moveTo(0, 26); ctx.lineTo(0, 44);
    ctx.stroke();
    const blink = Math.sin(now / 240) > 0;
    ctx.fillStyle = blink ? '#ffd23d' : '#7a5a1e';
    ctx.beginPath();
    ctx.arc(0, -44, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (s.kind === 'spire') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s.radius); ctx.lineTo(12, 10); ctx.lineTo(-12, 10); ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(0, -s.radius, 4, 0, Math.PI * 2);
    ctx.fill();
    const pulse = ((now / 900) % 1) * (s.radius + 40);
    ctx.strokeStyle = `rgba(255, 93, 143, ${Math.max(0, 0.6 - pulse / 90)})`;
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (s.kind === 'cache') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#3a2f00';
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.fillRect(-16, -12, 32, 24);
    ctx.strokeRect(-16, -12, 32, 24);
    ctx.fillStyle = s.color;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FUEL', 0, 0);
    ctx.restore();
  } else if (s.kind === 'derelict') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(0.5);
    ctx.fillStyle = '#3a434f';
    ctx.strokeStyle = '#8a97a8';
    ctx.lineWidth = 2;
    ctx.fillRect(-34, -10, 68, 20);
    ctx.strokeRect(-34, -10, 68, 20);
    ctx.beginPath();
    ctx.moveTo(34, -10); ctx.lineTo(52, 0); ctx.lineTo(34, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 93, 143, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-20, -10); ctx.lineTo(-8, 10);
    ctx.stroke();
    ctx.restore();
  } else {
    const g = ctx.createRadialGradient(sx - s.radius * 0.35, sy - s.radius * 0.35, s.radius * 0.1, sx, sy, s.radius);
    g.addColorStop(0, s.color);
    g.addColorStop(1, s.color2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
    ctx.fill();
    if (s.kind === 'storm' || s.kind === 'ocean') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.ellipse(sx, sy + i * s.radius * 0.4, s.radius * 0.92, s.radius * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (const c of s.craters) {
      ctx.beginPath();
      ctx.arc(sx + c.dx, sy + c.dy, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (s.ringed) {
      ctx.strokeStyle = 'rgba(232, 200, 122, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(sx, sy, s.radius * 1.7, s.radius * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (s.hazard) {
      ctx.strokeStyle = 'rgba(255, 80, 60, 0.55)';
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, s.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Label: name when scanned, "???" before, and what the site holds.
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const labelY = sy + s.radius + 8;
  ctx.fillStyle = s.charted ? '#7dffb0' : '#dfe9ff';
  ctx.fillText(s.scanned || s.kind === 'port' ? s.name : `${s.name} ???`, sx, labelY);
  if (s.scanned && s.kind !== 'port') {
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = s.charted ? '#7dffb0' : '#9fc4e8';
    const line = s.charted ? 'CHARTED' : `${s.resource} ${s.amount}`;
    ctx.fillText(line, sx, labelY + 16);
  } else if (s.kind === 'port') {
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = '#37e0c8';
    ctx.fillText('REFUEL · SELL ORE', sx, labelY + 16);
  }
}

function drawRoute(ctx, game) {
  const t = game.target();
  if (!t) return;
  const cam = game.camera;
  const sx = game.ship.x - cam.x;
  const sy = game.ship.y - cam.y;
  const tx = t.x - cam.x;
  const ty = t.y - cam.y;
  ctx.strokeStyle = 'rgba(255, 210, 61, 0.8)';
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  const distance = Math.round(Math.hypot(t.x - game.ship.x, t.y - game.ship.y));
  const fuelEst = Math.max(1, Math.round(distance * 0.025));
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText(`${t.name} · ${distance}u · ~${fuelEst} FUEL`, mx, my - 6);
}

function drawShip(ctx, game) {
  const cam = game.camera;
  const sx = game.ship.x - cam.x;
  const sy = game.ship.y - cam.y;
  const ship = game.ship;
  ctx.fillStyle = 'rgba(120, 220, 255, 0.35)';
  for (const p of ship.trail) {
    ctx.globalAlpha = Math.max(0, p.life * 1.4);
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting && ship.flame > 0) {
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - 14 * ship.flame, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#f5f0e6';
  ctx.strokeStyle = '#37e0c8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#37e0c8';
  ctx.beginPath();
  ctx.arc(4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScanPulse(ctx, game) {
  if (!game.scanPulse) return;
  const cam = game.camera;
  const p = game.scanPulse;
  const r = (p.t / 1.2) * SCAN_RANGE * 0 + 40 + p.t * 520;
  const alpha = Math.max(0, 0.7 - p.t * 0.55);
  ctx.strokeStyle = `rgba(90, 200, 230, ${alpha})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x - cam.x, p.y - cam.y, Math.min(r, 700), 0, Math.PI * 2);
  ctx.stroke();
}

function drawHud(ctx, game) {
  panel(ctx, 0, 0, VIEW_WIDTH, 54, 0.82);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7df0ff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('ASTRAL CHARTER', 14, 28);
  ctx.fillStyle = game.timeLeft < 60 ? '#ff6a5e' : '#dfe9ff';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(`T-${formatClock(game.timeLeft)}`, 250, 28);
  // Fuel bar.
  const fx = 420;
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('FUEL', fx, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(fx + 48, 18, 200, 18);
  const fuelW = 200 * (game.fuel / 100);
  ctx.fillStyle = game.fuel < 20 ? '#ff5a4e' : game.fuel < 50 ? '#ffd23d' : '#37e0c8';
  ctx.fillRect(fx + 48, 18, fuelW, 18);
  ctx.fillStyle = '#04060f';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(game.fuel)}`, fx + 148, 28);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`ORE ${game.ore}`, 700, 28);
  ctx.fillText(`DATA ${game.data}`, 800, 28);
  ctx.fillStyle = '#ffd23d';
  ctx.fillText(`CR ${game.credits}`, 910, 28);
  ctx.fillStyle = '#7dffb0';
  ctx.fillText(`CHARTED ${game.charted()}/${CHARTABLE_COUNT}`, 1030, 28);
  // Low-fuel warning.
  if (game.fuel < 20) {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('! LOW FUEL — HEAD FOR PORT MERIDIAN !', VIEW_WIDTH / 2, 76);
  }
  // Dock prompt.
  if (game.nearSite) {
    ctx.fillStyle = '#7dffb0';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`PRESS E TO DOCK AT ${game.nearSite.name.toUpperCase()}`, VIEW_WIDTH / 2, 100);
  }
}

function drawLog(ctx, game) {
  panel(ctx, 12, 566, 430, 142, 0.78);
  ctx.fillStyle = '#7df0ff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('EXPEDITION LOG', 24, 576);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#c8d8f0';
  const recent = game.log.slice(-4);
  let y = 598;
  for (const entry of recent) {
    const lines = wrapText(ctx, entry.text, 406);
    for (const line of lines.slice(0, 2)) {
      if (y > 690) break;
      ctx.fillText(line, 24, y);
      y += 15;
    }
    if (y > 690) break;
  }
}

function drawNavPanel(ctx, game) {
  panel(ctx, 900, 566, 368, 142, 0.78);
  ctx.fillStyle = '#7df0ff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('NAVIGATION', 914, 576);
  const t = game.target();
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#c8d8f0';
  if (t) {
    const d = Math.round(Math.hypot(t.x - game.ship.x, t.y - game.ship.y));
    ctx.fillText(`TARGET  ${t.name}`, 914, 598);
    ctx.fillText(`DIST ${d}u · SPEED ${Math.round(shipSpeed(game.ship))} · ~${Math.max(1, Math.round(d * 0.025))} FUEL`, 914, 618);
  } else {
    ctx.fillText('No course plotted.', 914, 598);
    ctx.fillText('Click a world on the map to plot one.', 914, 618);
  }
  ctx.fillText('WASD thrust · SPACE scan · E dock · P pause', 914, 640);
  const scanReady = game.scanCooldown <= 0;
  ctx.fillStyle = scanReady ? '#0d5f56' : 'rgba(255,255,255,0.12)';
  ctx.fillRect(SCAN_BUTTON.x, SCAN_BUTTON.y, SCAN_BUTTON.w, SCAN_BUTTON.h);
  ctx.strokeStyle = '#37e0c8';
  ctx.strokeRect(SCAN_BUTTON.x + 0.5, SCAN_BUTTON.y + 0.5, SCAN_BUTTON.w - 1, SCAN_BUTTON.h - 1);
  ctx.fillStyle = scanReady ? '#7df0ff' : '#7a8aa0';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(scanReady ? 'SCAN [SPACE]' : 'SCANNING…', SCAN_BUTTON.x + SCAN_BUTTON.w / 2, SCAN_BUTTON.y + SCAN_BUTTON.h / 2);
  ctx.fillStyle = '#0d2f4a';
  ctx.fillRect(SOUND_BUTTON.x, SOUND_BUTTON.y, SOUND_BUTTON.w, SOUND_BUTTON.h);
  ctx.strokeStyle = '#5ac8e6';
  ctx.strokeRect(SOUND_BUTTON.x + 0.5, SOUND_BUTTON.y + 0.5, SOUND_BUTTON.w - 1, SOUND_BUTTON.h - 1);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(game.sound.muted ? 'SOUND OFF [M]' : 'SOUND ON [M]', SOUND_BUTTON.x + SOUND_BUTTON.w / 2, SOUND_BUTTON.y + SOUND_BUTTON.h / 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
}

function drawBanner(ctx, game) {
  if (!game.banner) return;
  const b = game.banner;
  const fadeIn = Math.min(1, b.t / 0.3);
  const fadeOut = Math.min(1, (b.dur - b.t) / 0.8);
  const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(6, 14, 30, 0.85)';
  ctx.fillRect(240, 110, 800, 84);
  ctx.strokeStyle = '#ffd23d';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(240.5, 110.5, 799, 83);
  ctx.fillStyle = '#ffd23d';
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.title, VIEW_WIDTH / 2, 138);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `15px ${FONT}`;
  ctx.fillText(b.sub, VIEW_WIDTH / 2, 170);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, game, now) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  panel(ctx, 240, 110, 800, 480, 0.92);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7df0ff';
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText('ASTRAL CHARTER', VIEW_WIDTH / 2, 168);
  ctx.fillStyle = '#ffd23d';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('CHART THE UNMAPPED REACH', VIEW_WIDTH / 2, 210);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `15px ${FONT}`;
  const lines = [
    'Twelve worlds and wonders drift in this sector. You have 6:00 and a full',
    'tank. Scan the unknown, dock, chart what you find — and mind your fuel:',
    'every burn is a decision, and the way home is never free.',
  ];
  let y = 252;
  for (const line of lines) {
    ctx.fillText(line, VIEW_WIDTH / 2, y);
    y += 22;
  }
  ctx.fillStyle = '#9fc4e8';
  ctx.font = `14px ${FONT}`;
  const controls = [
    'WASD / ARROWS — thrust      ·      MOUSE — click a world to plot a course',
    'SPACE — scan nearby worlds      ·      E — dock when close and slow',
    'P — pause      ·      M — mute sound',
  ];
  y = 340;
  for (const line of controls) {
    ctx.fillText(line, VIEW_WIDTH / 2, y);
    y += 24;
  }
  const blink = Math.sin(now / 350) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffd23d';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_WIDTH / 2, 460);
  }
  ctx.fillStyle = '#7a8aa0';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('An original game, built for make.fun — no network, no downloads, just the stars.', VIEW_WIDTH / 2, 540);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, 330);
  ctx.fillStyle = '#9fc4e8';
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Press P to resume · M to mute', VIEW_WIDTH / 2, 380);
}

function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  panel(ctx, 330, 90, 620, 520, 0.94);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23d';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('EXPEDITION COMPLETE', VIEW_WIDTH / 2, 136);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `15px ${FONT}`;
  ctx.fillText(game.endReason, VIEW_WIDTH / 2, 172);
  const rows = [
    ['SITES CHARTED', `${game.charted()} / ${CHARTABLE_COUNT}`],
    ['ORE COLLECTED', `${game.ore}`],
    ['DATA RECORDED', `${game.data}`],
    ['CREDITS EARNED', `${game.credits}`],
    ['SCANS MADE', `${game.stats.scans}`],
    ['DOCKS', `${game.stats.docks}`],
    ['SCORE', `${game.score}`],
  ];
  ctx.font = `bold 17px ${FONT}`;
  let y = 220;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fc4e8';
    ctx.fillText(label, 400, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#dfe9ff';
    ctx.fillText(value, 880, y);
    y += 32;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dffb0';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(`RANK: ${game.rank}`, VIEW_WIDTH / 2, y + 18);
  ctx.fillStyle = '#ffd23d';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', VIEW_WIDTH / 2, y + 62);
}

export function render(ctx, game, now) {
  const t = now === undefined ? performance.now() : now;
  drawStarfield(ctx, game, t);
  for (const s of game.sector.sites) {
    if (!s.hidden) drawSite(ctx, game, s, t);
  }
  drawRoute(ctx, game);
  drawScanPulse(ctx, game);
  drawShip(ctx, game);
  if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game, t);
    return;
  }
  drawHud(ctx, game);
  drawLog(ctx, game);
  drawNavPanel(ctx, game);
  drawBanner(ctx, game);
  if (game.screen === SCREEN_PAUSE) drawPause(ctx);
  if (game.screen === SCREEN_OVER) drawEnd(ctx, game);
}
