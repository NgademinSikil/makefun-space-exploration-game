// The screenshot scenes behind ?shot=title|flight|discovery|end. Each one plays the
// real rules forward from a fresh sector for a fixed time, steered by a simple
// autopilot (fly to the nearest uncharted world, scan in range, dock slow), so every
// frame is what a short game really looks like and the same seed always gives the
// same frame. Nothing here edits the game: it only flies it.
import { STEP, DOCK_RANGE, SCAN_RANGE, DOCK_MAX_SPEED } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './game.js';
import { shipSpeed } from './ship.js';
import { siteById } from './sector.js';

const SAMPLE = STEP;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest world worth flying to: the closest uncharted site, or Port when the tank runs low. */
function pickTarget(game, reckless) {
  if (!reckless && game.fuel < 25) return siteById(game.sector, 'port');
  let best = null;
  let bestD = Infinity;
  for (const s of game.sector.sites) {
    if (s.hidden || s.charted || s.kind === 'port') continue;
    const d = dist(game.ship.x, game.ship.y, s.x, s.y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best || siteById(game.sector, 'port');
}

/** Thrust toward the target, brake when close and fast; scan and dock when in range. */
function autopilot(game, reckless) {
  const target = pickTarget(game, reckless);
  game.targetId = target ? target.id : null;
  if (!target) return { tx: 0, ty: 0, scan: false, dock: false };
  const dx = target.x - game.ship.x;
  const dy = target.y - game.ship.y;
  const d = Math.hypot(dx, dy);
  const speed = shipSpeed(game.ship);
  const dockR = target.radius + DOCK_RANGE;
  let tx = 0;
  let ty = 0;
  if (d > dockR + 40) {
    tx = dx / d;
    ty = dy / d;
  } else if (speed > 90) {
    tx = -game.ship.vx / speed;
    ty = -game.ship.vy / speed;
  } else if (d > dockR) {
    tx = (dx / d) * 0.5;
    ty = (dy / d) * 0.5;
  }
  return {
    tx,
    ty,
    scan: !target.scanned && d < SCAN_RANGE && game.scanCooldown <= 0,
    dock: d < dockR && speed < DOCK_MAX_SPEED,
  };
}

function runSteps(game, seconds, reckless) {
  const dummy = { keys: new Set(), pressedKeys: [], clicks: [] };
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    game.update(SAMPLE, dummy, autopilot(game, reckless));
    if (game.screen === SCREEN_OVER) break;
  }
}

/**
 * Set `game` to the named scene (title, flight, discovery or end; any other name
 * is title) and return the screen to draw over it.
 */
export function stageShot(name, game) {
  game.reset();
  game.start();
  if (name === 'flight') {
    runSteps(game, 24, false);
    return SCREEN_PLAY;
  }
  if (name === 'discovery') {
    const dummy = { keys: new Set(), pressedKeys: [], clicks: [] };
    for (let i = 0; i < 30000; i += 1) {
      game.update(SAMPLE, dummy, autopilot(game, false));
      if (game.banner && game.banner.kind === 'discovery') {
        game.banner.t = 1.0;
        break;
      }
      if (game.screen === SCREEN_OVER) break;
    }
    return SCREEN_PLAY;
  }
  if (name === 'end') {
    runSteps(game, 400, true);
    return game.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY;
  }
  runSteps(game, 4, false);
  game.screen = SCREEN_TITLE;
  return SCREEN_TITLE;
}
