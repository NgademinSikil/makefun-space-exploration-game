// The survey ship: thrust, drift and the fuel it burns. Physics is plain
// Newtonian drift with a little drag, so every route is a decision about speed.
import {
  THRUST_ACCEL, SHIP_MAX_SPEED, SHIP_DRAG, WORLD_WIDTH, WORLD_HEIGHT,
} from './config.js';

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    flame: 0,
    trail: [],
  };
}

function turnToward(ship, targetAngle, dt) {
  let diff = targetAngle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = Math.max(-6 * dt, Math.min(6 * dt, diff));
  ship.angle += step;
}

export function updateShip(ship, tx, ty, thrusting, dt) {
  ship.thrusting = thrusting;
  if (thrusting) {
    turnToward(ship, Math.atan2(ty, tx), dt);
    ship.vx += tx * THRUST_ACCEL * dt;
    ship.vy += ty * THRUST_ACCEL * dt;
    ship.flame = 0.7 + Math.random() * 0.6;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 4);
  }
  const drag = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD_WIDTH - 20) { ship.x = WORLD_WIDTH - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD_HEIGHT - 20) { ship.y = WORLD_HEIGHT - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }
  if (thrusting) {
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
    if (ship.trail.length > 40) ship.trail.shift();
  }
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
