// The game's rules and state, with no drawing and no browser in it: the ship's
// flight, the planets to survey, the asteroid drift, the pickups, fuel and hull,
// the mission log, and the win and lose conditions. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. The map is one star system, the same
// for a seed, so a screenshot scene always plays the same way.

import {
  ASTEROID_COUNT, ASTEROID_HIT, ASTEROID_MAX_R, ASTEROID_MIN_R, ASTEROID_SPEED,
  CRATE_COUNT, CRATE_VALUE, FIELD, FUEL_CELL, FUEL_CELL_COUNT, FUEL_DRAIN,
  FUEL_MAX, FUEL_TRICKLE, HULL_MAX, LOG_KEPT, NEBULAE, PLANETS, RATING,
  SCAN_SECONDS, SHIP, STAR_COUNT, STATION, STATION_REFUEL, STATION_REPAIR,
  SURVEY_RING,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_SURVEY = 1;
export const EVENT_PICKUP = 2;
export const EVENT_FUEL = 4;
export const EVENT_HIT = 8;
export const EVENT_WIN = 16;
export const EVENT_LOSE = 32;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearPlanet(x, y, clearance) {
  for (const p of PLANETS) {
    if (distance(x, y, p.x, p.y) < p.radius + clearance) return true;
  }
  return false;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, invulnerable: 0 };
  const planets = PLANETS.map((p) => ({ ...p, surveyed: false, scanProgress: 0 }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    const verts = [];
    const count = 8 + Math.floor(random() * 3);
    for (let v = 0; v < count; v += 1) {
      verts.push({ angle: (v / count) * Math.PI * 2, radius: 0.72 + random() * 0.28 });
    }
    asteroids.push({ x: 0, y: 0, vx: 0, vy: 0, radius: 0, rot: 0, rotSpeed: 0, verts });
  }
  const pickups = [];
  for (let i = 0; i < CRATE_COUNT + FUEL_CELL_COUNT; i += 1) {
    pickups.push({ kind: i < CRATE_COUNT ? 'crate' : 'fuel', x: 0, y: 0, active: false, phase: random() * Math.PI * 2 });
  }
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, radius: 0.5 + random() * 1.3, phase: random() * Math.PI * 2 });
  }
  const state = {
    ship, planets, asteroids, pickups, stars,
    nebulae: NEBULAE,
    hull: HULL_MAX, fuel: FUEL_MAX, salvage: 0,
    elapsed: 0, surveyed: 0, status: 'playing', grade: 'C',
    log: [], target: -1, scanTarget: -1, docked: false,
  };

  function addLog(text) {
    state.log.push({ text, at: state.elapsed });
    if (state.log.length > LOG_KEPT) state.log.shift();
  }

  function placeAsteroid(a) {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = 60 + random() * (FIELD.width - 120);
      const y = 60 + random() * (FIELD.height - 120);
      if (distance(x, y, STATION.x, STATION.y) < 170) continue;
      if (distance(x, y, ship.x, ship.y) < 170) continue;
      if (nearPlanet(x, y, 70)) continue;
      a.x = x;
      a.y = y;
      return;
    }
    a.x = 60 + random() * (FIELD.width - 120);
    a.y = 60 + random() * (FIELD.height - 120);
  }

  function placePickup(p) {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = 50 + random() * (FIELD.width - 100);
      const y = 50 + random() * (FIELD.height - 100);
      if (distance(x, y, STATION.x, STATION.y) < 130) continue;
      if (distance(x, y, ship.x, ship.y) < 120) continue;
      if (nearPlanet(x, y, 70)) continue;
      p.x = x;
      p.y = y;
      return;
    }
    p.x = 50 + random() * (FIELD.width - 100);
    p.y = 50 + random() * (FIELD.height - 100);
  }

  function reset() {
    ship.x = STATION.x + 44;
    ship.y = STATION.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    ship.invulnerable = 0;
    for (const p of planets) {
      p.surveyed = false;
      p.scanProgress = 0;
    }
    for (const a of asteroids) {
      a.radius = ASTEROID_MIN_R + random() * (ASTEROID_MAX_R - ASTEROID_MIN_R);
      const dir = random() * Math.PI * 2;
      const speed = ASTEROID_SPEED * (0.6 + random() * 0.8);
      a.vx = Math.cos(dir) * speed;
      a.vy = Math.sin(dir) * speed;
      a.rot = random() * Math.PI * 2;
      a.rotSpeed = (random() - 0.5) * 0.9;
      placeAsteroid(a);
    }
    for (const p of pickups) {
      p.active = true;
      placePickup(p);
    }
    state.hull = HULL_MAX;
    state.fuel = FUEL_MAX;
    state.salvage = 0;
    state.elapsed = 0;
    state.surveyed = 0;
    state.status = 'playing';
    state.grade = 'C';
    state.log.length = 0;
    state.target = -1;
    state.scanTarget = -1;
    state.docked = false;
    addLog('Expedition launched from Haven Station.');
    addLog('Survey all 7 planets. Press SPACE near one to scan it.');
  }

  function surveyRange(planet) {
    return planet.radius + SURVEY_RING;
  }

  function inSurveyRing(planet) {
    return distance(ship.x, ship.y, planet.x, planet.y) <= surveyRange(planet);
  }

  /**
   * One fixed step. thrustX/thrustY are -1, 0 or 1 (or a blend from the mouse
   * pilot). scan is true while the scan key is held. With `harmless` set (the
   * title screen's backdrop) the drift moves but nothing scores, nothing can
   * hurt the ship and the mission clock does not run.
   */
  function step(dt, thrustX, thrustY, scan, harmless) {
    if (state.status !== 'playing') return 0;
    let events = 0;
    if (!harmless) state.elapsed += dt;

    const thrusting = (thrustX !== 0 || thrustY !== 0) && state.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      const len = Math.hypot(thrustX, thrustY) || 1;
      ship.vx += (thrustX / len) * SHIP.accel * dt;
      ship.vy += (thrustY / len) * SHIP.accel * dt;
      state.fuel = Math.max(0, state.fuel - FUEL_DRAIN * dt);
    }
    state.fuel = Math.min(FUEL_MAX, state.fuel + FUEL_TRICKLE * dt);
    const damp = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
    if (speed > 24) {
      const wanted = Math.atan2(ship.vy, ship.vx);
      let diff = wanted - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
      ship.angle += turn;
    }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Scanning: hold the scan key inside a planet's ring to survey it.
    let scanning = -1;
    if (scan && !harmless) {
      for (let i = 0; i < planets.length; i += 1) {
        const p = planets[i];
        if (!p.surveyed && inSurveyRing(p)) { scanning = i; break; }
      }
    }
    if (scanning >= 0) {
      const p = planets[scanning];
      p.scanProgress += dt / SCAN_SECONDS;
      state.scanTarget = scanning;
      if (p.scanProgress >= 1) {
        p.surveyed = true;
        p.scanProgress = 0;
        state.surveyed += 1;
        state.salvage += p.value;
        state.scanTarget = -1;
        addLog(`Surveyed ${p.name} — ${p.resource} +${p.value}.`);
        events |= EVENT_SURVEY;
        if (state.surveyed === planets.length) {
          state.status = 'won';
          state.grade = RATING.find((band) => state.elapsed <= band.max).grade;
          addLog('All planets surveyed. Expedition complete.');
          events |= EVENT_WIN;
          return events;
        }
      }
    } else {
      state.scanTarget = -1;
      for (const p of planets) if (!p.surveyed) p.scanProgress = 0;
    }

    // Haven Station: docking refuels and repairs. Entering the ring is logged
    // once per visit, not once per step spent inside it.
    const docked = distance(ship.x, ship.y, STATION.x, STATION.y) <= STATION.dockRadius;
    if (docked && !state.docked && !harmless) {
      const last = state.log[state.log.length - 1];
      if (!last || !last.text.startsWith('Docked at Haven Station')) addLog('Docked at Haven Station — refuelling and repairs.');
    }
    state.docked = docked;
    if (docked && !harmless) {
      state.fuel = Math.min(FUEL_MAX, state.fuel + STATION_REFUEL * dt);
      state.hull = Math.min(HULL_MAX, state.hull + STATION_REPAIR * dt);
    }

    // Asteroids drift, wrap at the edges, and hurt on impact.
    for (const a of asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.rotSpeed * dt;
      if (a.x < -a.radius) a.x = FIELD.width + a.radius;
      if (a.x > FIELD.width + a.radius) a.x = -a.radius;
      if (a.y < -a.radius) a.y = FIELD.height + a.radius;
      if (a.y > FIELD.height + a.radius) a.y = -a.radius;
      if (ship.invulnerable === 0 && !harmless && distance(ship.x, ship.y, a.x, a.y) < SHIP.radius + a.radius * 0.85) {
        state.hull = Math.max(0, state.hull - ASTEROID_HIT);
        ship.invulnerable = SHIP.invulnerable;
        const push = Math.atan2(ship.y - a.y, ship.x - a.x);
        ship.vx += Math.cos(push) * 260;
        ship.vy += Math.sin(push) * 260;
        addLog(`Hull -${ASTEROID_HIT} — asteroid impact.`);
        events |= EVENT_HIT;
        placeAsteroid(a);
        if (state.hull === 0) {
          state.status = 'lost';
          addLog('Ship lost. The expedition ends here.');
          events |= EVENT_LOSE;
          return events;
        }
      }
    }

    // Pickups: salvage crates and fuel cells.
    for (const p of pickups) {
      if (!p.active || harmless) continue;
      if (distance(ship.x, ship.y, p.x, p.y) < SHIP.radius + 15) {
        p.active = false;
        if (p.kind === 'crate') {
          state.salvage += CRATE_VALUE;
          addLog(`Salvage +${CRATE_VALUE} — recovered a drifting crate.`);
          events |= EVENT_PICKUP;
        } else {
          state.fuel = Math.min(FUEL_MAX, state.fuel + FUEL_CELL);
          addLog(`Fuel +${FUEL_CELL} — collected a fuel cell.`);
          events |= EVENT_FUEL;
        }
      }
    }
    return events;
  }

  /** The contextual hint the HUD shows under the playfield. */
  function hint() {
    for (const p of planets) {
      if (!p.surveyed && inSurveyRing(p)) return `Press SPACE to scan ${p.name} — ${p.resource}`;
    }
    if (state.fuel < 25) return 'Fuel low — dock at Haven Station or grab a fuel cell';
    if (state.target >= 0) {
      const p = planets[state.target];
      const d = Math.round(distance(ship.x, ship.y, p.x, p.y));
      return `Target: ${p.name} — ${d} km · ${p.surveyed ? 'surveyed' : p.resource}`;
    }
    const left = planets.length - state.surveyed;
    return `Survey ${left} planet${left === 1 ? '' : 's'} left — click a planet to set a course`;
  }

  function setTarget(index) {
    state.target = index;
  }

  reset();
  return { state, reset, step, hint, setTarget, surveyRange };
}
