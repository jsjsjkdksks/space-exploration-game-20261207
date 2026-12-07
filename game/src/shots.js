// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (fly to the nearest unsurveyed planet, brake inside its ring and scan,
// dodge the drift, dock at Haven Station when fuel or hull runs low), so the frame
// is what a real game looks like and the same seed always gives the same frame.
import { STEP, STATION } from './config.js';
import { EVENT_LOSE, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 32;
const END_LIMIT_SECONDS = 600;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * The autopilot's move for this step: a thrust vector and whether to scan.
 * It flies to the nearest unsurveyed planet, brakes inside its survey ring and
 * scans; it docks at Haven Station when fuel or hull runs low.
 */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;

  // Inside a survey ring, the scan comes first: it is 0.8 s and the find is
  // worth finishing, whatever the fuel gauge says.
  let target = null;
  let best = Infinity;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const d = distance(ship.x, ship.y, p.x, p.y);
    if (d < best) {
      best = d;
      target = p;
    }
  }
  if (target) {
    const ring = world.surveyRange(target);
    if (best < ring * 0.85) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 30) return { x: -ship.vx / speed, y: -ship.vy / speed, scan: true };
      return { x: 0, y: 0, scan: true };
    }
  }

  // Low fuel or hull, and not mid-scan: go home, dock, and wait until refuelled and repaired.
  const needDock = state.fuel < 45 || state.hull < 40;
  const docked = distance(ship.x, ship.y, STATION.x, STATION.y) <= 64;
  if (needDock && !(docked && state.fuel > 95 && state.hull > 70)) {
    return flyTo(world, STATION.x, STATION.y, false);
  }

  if (!target) return { x: 0, y: 0, scan: false };
  return flyTo(world, target.x, target.y, true);
}

/** Steer toward a point with arrival slowdown and asteroid avoidance. */
function flyTo(world, tx, ty, scan) {
  const state = world.state;
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const desired = Math.min(300, Math.max(60, dist * 0.9));
  let thrustX = ((dx / dist) * desired - ship.vx) / 200;
  let thrustY = ((dy / dist) * desired - ship.vy) / 200;
  // Push away from any asteroid close ahead.
  for (const a of state.asteroids) {
    const ad = distance(ship.x, ship.y, a.x, a.y);
    if (ad < 130 && ad > 0.01) {
      thrustX += ((ship.x - a.x) / ad) * 1.3;
      thrustY += ((ship.y - a.y) / ad) * 1.3;
    }
  }
  return { x: clamp(thrustX, -1, 1), y: clamp(thrustY, -1, 1), scan };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best salvage to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, 0, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const move = autopilot(world);
    const events = world.step(STEP, move.x, move.y, move.scan, false);
    if (events & (EVENT_WIN | EVENT_LOSE)) break;
  }
  const won = world.state.status === 'won';
  const lost = world.state.status === 'lost';
  return { screen: won ? SCREEN_WIN : lost ? SCREEN_OVER : SCREEN_PLAY, best: world.state.salvage };
}
