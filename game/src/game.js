// Astral Charter: the game itself. State machine (title / play / pause / over),
// the mission clock and fuel that make every route a decision, scanning, docking,
// discoveries that change the next move, and the expedition log.
import {
  VIEW_WIDTH, VIEW_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, SECTOR_SEED, MISSION_SECONDS,
  FUEL_MAX, THRUST_FUEL_PER_SECOND, HAZARD_FUEL_PER_SECOND, SCAN_RANGE,
  SCAN_COOLDOWN, DOCK_RANGE, DOCK_MAX_SPEED, ORE_SELL_PRICE,
  SCAN_BUTTON, SOUND_BUTTON,
} from './config.js';
import { buildSector, chartedCount, siteById, CHARTABLE_COUNT } from './sector.js';
import { createShip, updateShip, shipSpeed } from './ship.js';
import { SoundBank } from './audio.js';
import { takePressed, takeClicks } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function rankForScore(score) {
  if (score >= 600) return 'MASTER CARTOGRAPHER';
  if (score >= 450) return 'STAR CHARTIST';
  if (score >= 300) return 'SEASONED CHARTER';
  if (score >= 150) return 'ROOKIE SURVEYOR';
  return 'DRIFTER';
}

export class Game {
  constructor() {
    this.sound = new SoundBank();
    this.reset();
  }

  reset() {
    this.sector = buildSector(SECTOR_SEED);
    this.ship = createShip(280, 1010);
    this.camera = { x: 0, y: 0 };
    this.screen = SCREEN_TITLE;
    this.timeLeft = MISSION_SECONDS;
    this.elapsed = 0;
    this.fuel = FUEL_MAX;
    this.ore = 0;
    this.credits = 0;
    this.data = 0;
    this.log = [];
    this.targetId = null;
    this.scanCooldown = 0;
    this.scanPulse = null;
    this.banner = null;
    this.nearSite = null;
    this.endReason = '';
    this.score = 0;
    this.rank = '';
    this.stats = { scans: 0, docks: 0 };
    this.lowFuelWarned = false;
    this.addLog('Charter opened — Port Meridian. 12 sites to chart, 6:00 on the clock.');
    this.addLog('Click a world to plot a course. WASD flies, SPACE scans, E docks.');
  }

  start() {
    this.screen = SCREEN_PLAY;
    this.sound.ensure();
    this.addLog('Launch! Thrusters warm. The Reach is yours to chart.');
  }

  addLog(text) {
    this.log.push({ text, at: this.elapsed });
    if (this.log.length > 40) this.log.shift();
  }

  charted() {
    return chartedCount(this.sector);
  }

  liveScore() {
    return this.credits + this.ore * 2 + this.data + this.charted() * 50;
  }

  target() {
    return this.targetId ? siteById(this.sector, this.targetId) : null;
  }

  dockableSite() {
    let best = null;
    let bestD = Infinity;
    for (const s of this.sector.sites) {
      if (s.hidden) continue;
      const d = dist(this.ship.x, this.ship.y, s.x, s.y);
      if (d < s.radius + DOCK_RANGE && shipSpeed(this.ship) < DOCK_MAX_SPEED && d < bestD) {
        best = s;
        bestD = d;
      }
    }
    return best;
  }

  scan() {
    if (this.scanCooldown > 0) return;
    this.scanCooldown = SCAN_COOLDOWN;
    let best = null;
    let bestD = Infinity;
    for (const s of this.sector.sites) {
      if (s.hidden || s.scanned) continue;
      const d = dist(this.ship.x, this.ship.y, s.x, s.y);
      if (d < SCAN_RANGE && d < bestD) {
        best = s;
        bestD = d;
      }
    }
    if (!best) {
      this.addLog('Scan: nothing new within range. Fly closer to a world.');
      this.sound.blip();
      return;
    }
    best.scanned = true;
    this.stats.scans += 1;
    this.scanPulse = { x: this.ship.x, y: this.ship.y, t: 0 };
    this.sound.scanPing();
    this.addLog(`Scan: ${best.name} — ${best.resource} ${best.amount || ''} · ${best.note}`);
    if (best.kind === 'spire') {
      const choir = siteById(this.sector, 'choir');
      choir.hidden = false;
      this.addLog('Signal triangulated! A derelict ark drifts at the far edge — The Hollow Choir.');
      this.banner = {
        kind: 'signal', title: 'HIDDEN SITE REVEALED', sub: 'The Hollow Choir — a derelict ark at the edge of the map', t: 0, dur: 4,
      };
    }
  }

  tryDock(silent) {
    const s = this.dockableSite();
    if (!s) {
      if (!silent) this.addLog('No dock in range — slow down near a world and press E.');
      return false;
    }
    this.stats.docks += 1;
    this.sound.dockClunk();
    this.ship.vx = 0;
    this.ship.vy = 0;
    const out = s.radius + DOCK_RANGE + 6;
    const d = Math.max(1, dist(this.ship.x, this.ship.y, s.x, s.y));
    this.ship.x = s.x + ((this.ship.x - s.x) / d) * out;
    this.ship.y = s.y + ((this.ship.y - s.y) / d) * out;
    if (s.kind === 'port') {
      this.fuel = FUEL_MAX;
      const earned = this.ore * ORE_SELL_PRICE;
      if (this.ore > 0) {
        this.addLog(`Docked at Port Meridian — sold ${this.ore} ore for ${earned} credits, tanks refilled.`);
        this.credits += earned;
        this.ore = 0;
      } else {
        this.addLog('Docked at Port Meridian — tanks refilled, no ore to sell.');
      }
      return true;
    }
    if (s.charted) {
      this.addLog(`Already charted ${s.name} — nothing new to take.`);
      return true;
    }
    s.charted = true;
    if (s.resource === 'ORE') this.ore += s.amount;
    if (s.resource === 'DATA') this.data += s.amount;
    if (s.resource === 'FUEL') this.fuel = Math.min(FUEL_MAX, this.fuel + s.amount);
    if (s.resource === 'CREDITS') this.credits += s.amount;
    if (s.kind === 'relic') {
      this.timeLeft = Math.max(0, this.timeLeft - 20);
      this.addLog(`Relic Vault opened — +${s.amount} credits, but its locks ate 20 seconds of the window.`);
    } else {
      this.addLog(`Charted ${s.name} — +${s.amount} ${s.resource}. ${s.note}`);
    }
    this.banner = {
      kind: 'discovery', title: `DISCOVERY — ${s.name.toUpperCase()}`,
      sub: `+${s.amount} ${s.resource} · ${this.charted()} of ${CHARTABLE_COUNT} sites charted`, t: 0, dur: 3.5,
    };
    this.sound.discoveryChime();
    return true;
  }

  handleClick(click) {
    if (click.x >= SCAN_BUTTON.x && click.x <= SCAN_BUTTON.x + SCAN_BUTTON.w
      && click.y >= SCAN_BUTTON.y && click.y <= SCAN_BUTTON.y + SCAN_BUTTON.h) {
      this.scan();
      return;
    }
    if (click.x >= SOUND_BUTTON.x && click.x <= SOUND_BUTTON.x + SOUND_BUTTON.w
      && click.y >= SOUND_BUTTON.y && click.y <= SOUND_BUTTON.y + SOUND_BUTTON.h) {
      const muted = this.sound.toggleMute();
      this.addLog(muted ? 'Sound muted.' : 'Sound on.');
      return;
    }
    const wx = click.x + this.camera.x;
    const wy = click.y + this.camera.y;
    let best = null;
    let bestD = Infinity;
    for (const s of this.sector.sites) {
      if (s.hidden) continue;
      const d = dist(wx, wy, s.x, s.y);
      if (d < s.radius + 26 && d < bestD) {
        best = s;
        bestD = d;
      }
    }
    if (best) {
      this.targetId = best.id;
      this.addLog(`Course plotted to ${best.name} — ${Math.round(dist(this.ship.x, this.ship.y, best.x, best.y))} units out.`);
      this.sound.blip();
    } else {
      this.targetId = null;
    }
  }

  endMission(reason) {
    this.screen = SCREEN_OVER;
    this.endReason = reason;
    this.score = this.liveScore();
    this.rank = rankForScore(this.score);
    this.sound.setThrust(false);
    this.addLog(`Expedition over — ${reason}`);
  }

  update(dt, input, auto) {
    const pressed = takePressed(input);
    const clicks = takeClicks(input);
    if (this.screen === SCREEN_TITLE) {
      if (pressed.includes('Enter') || pressed.includes('Space') || clicks.length > 0) this.start();
      return;
    }
    if (this.screen === SCREEN_OVER) {
      if (pressed.includes('KeyR') || clicks.length > 0) {
        this.reset();
        this.start();
      }
      return;
    }
    if (this.screen === SCREEN_PAUSE) {
      if (pressed.includes('KeyP') || pressed.includes('Escape')) this.screen = SCREEN_PLAY;
      return;
    }
    // SCREEN_PLAY
    if (pressed.includes('KeyP') || pressed.includes('Escape')) {
      this.screen = SCREEN_PAUSE;
      return;
    }
    if (pressed.includes('KeyM')) {
      const muted = this.sound.toggleMute();
      this.addLog(muted ? 'Sound muted.' : 'Sound on.');
    }
    for (const c of clicks) this.handleClick(c);
    let tx = 0;
    let ty = 0;
    if (auto) {
      tx = auto.tx || 0;
      ty = auto.ty || 0;
      if (auto.scan) this.scan();
      if (auto.dock) this.tryDock(true);
    } else {
      const k = input.keys;
      if (k.has('KeyW') || k.has('ArrowUp')) ty -= 1;
      if (k.has('KeyS') || k.has('ArrowDown')) ty += 1;
      if (k.has('KeyA') || k.has('ArrowLeft')) tx -= 1;
      if (k.has('KeyD') || k.has('ArrowRight')) tx += 1;
      if (pressed.includes('Space')) this.scan();
      if (pressed.includes('KeyE')) this.tryDock(false);
    }
    const mag = Math.hypot(tx, ty);
    if (mag > 0) {
      tx /= mag;
      ty /= mag;
    }
    const thrusting = mag > 0 && this.fuel > 0;
    if (thrusting) {
      this.fuel = Math.max(0, this.fuel - THRUST_FUEL_PER_SECOND * dt);
      this.sound.setThrust(true);
    } else {
      this.sound.setThrust(false);
    }
    updateShip(this.ship, tx, ty, thrusting, dt);
    this.elapsed += dt;
    this.timeLeft -= dt;
    this.scanCooldown = Math.max(0, this.scanCooldown - dt);
    for (const s of this.sector.sites) {
      if (s.hazard && !s.hidden && dist(this.ship.x, this.ship.y, s.x, s.y) < s.radius + 120) {
        this.fuel = Math.max(0, this.fuel - HAZARD_FUEL_PER_SECOND * dt);
      }
    }
    if (this.fuel < 20 && !this.lowFuelWarned) {
      this.lowFuelWarned = true;
      this.addLog('WARNING: fuel below 20 — head for Port Meridian or a fuel cache.');
      this.sound.alarm();
    }
    if (this.fuel >= 25) this.lowFuelWarned = false;
    this.nearSite = this.dockableSite();
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    if (this.scanPulse) {
      this.scanPulse.t += dt;
      if (this.scanPulse.t > 1.2) this.scanPulse = null;
    }
    this.camera.x = clamp(this.ship.x - VIEW_WIDTH / 2, 0, WORLD_WIDTH - VIEW_WIDTH);
    this.camera.y = clamp(this.ship.y - VIEW_HEIGHT / 2, 0, WORLD_HEIGHT - VIEW_HEIGHT);
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.endMission('Charter window closed — the survey fleet recalls all ships.');
    }
  }
}

export { formatClock };
