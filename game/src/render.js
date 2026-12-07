// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Canvas shapes and text for the star map, the ship,
// the HUD, the mission log and the panels. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.
import { FIELD, FONT, LOG_SHOWN, PALETTE, PLANETS, STATION } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 660, top: 150, line: 34, bottom: 76 };
const HUD_BAR = 46;

/** Deterministic surface marks for a planet, from its index: stable every frame. */
function surfaceMarks(index) {
  let a = (index + 1) * 2654435761;
  const next = () => {
    a = (a ^ (a >>> 15)) >>> 0;
    a = Math.imul(a, 2246822519) >>> 0;
    a = (a ^ (a >>> 13)) >>> 0;
    return ((a >>> 0) % 1000) / 1000;
  };
  const marks = [];
  for (let i = 0; i < 5; i += 1) {
    marks.push({ angle: next() * Math.PI * 2, dist: 0.15 + next() * 0.55, radius: 0.08 + next() * 0.14 });
  }
  return marks;
}

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const salvageLabel = cachedLabel('SALVAGE ');
  const planetsLabel = cachedLabel('PLANETS ');
  const marksByPlanet = PLANETS.map((_, i) => surfaceMarks(i));

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state, now) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.nebulae) {
      const glow = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, `rgba(${nebula.color}, 0.20)`);
      glow.addColorStop(1, `rgba(${nebula.color}, 0)`);
      context.fillStyle = glow;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of state.stars) {
      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 1.6 + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe8ff';
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(planet, index, state, now) {
    const { x, y, radius } = planet;
    // Survey ring: the zone a scan works in.
    context.setLineDash([4, 7]);
    context.strokeStyle = planet.surveyed ? 'rgba(94, 214, 138, 0.55)' : 'rgba(232, 163, 79, 0.45)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x, y, radius + 55, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);

    // Atmosphere glow, then the body.
    const glow = context.createRadialGradient(x, y, radius * 0.6, x, y, radius * 1.7);
    glow.addColorStop(0, planet.color + '44');
    glow.addColorStop(1, planet.color + '00');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, radius * 1.7, 0, Math.PI * 2);
    context.fill();
    const body = context.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.1, x, y, radius);
    body.addColorStop(0, planet.color);
    body.addColorStop(1, planet.dark);
    context.fillStyle = body;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();

    // Surface marks: craters, bands, or a storm spot, by kind.
    const marks = marksByPlanet[index];
    if (planet.name === 'Nimbus') {
      context.strokeStyle = 'rgba(255, 240, 200, 0.35)';
      context.lineWidth = 3;
      for (let b = -1; b <= 1; b += 1) {
        context.beginPath();
        context.ellipse(x, y + b * radius * 0.45, radius * 0.95, radius * 0.28, 0, Math.PI * 1.08, Math.PI * 1.92);
        context.stroke();
      }
      context.fillStyle = 'rgba(190, 90, 40, 0.75)';
      context.beginPath();
      context.ellipse(x + radius * 0.3, y + radius * 0.25, radius * 0.28, radius * 0.16, 0, 0, Math.PI * 2);
      context.fill();
    } else {
      for (const m of marks) {
        const mx = x + Math.cos(m.angle) * m.dist * radius;
        const my = y + Math.sin(m.angle) * m.dist * radius;
        context.fillStyle = planet.dark;
        context.globalAlpha = 0.55;
        context.beginPath();
        context.arc(mx, my, m.radius * radius, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 1;
      }
      if (planet.name === 'Glaciem') {
        context.fillStyle = 'rgba(255, 255, 255, 0.85)';
        context.beginPath();
        context.ellipse(x, y - radius * 0.82, radius * 0.5, radius * 0.22, 0, 0, Math.PI * 2);
        context.fill();
      }
      if (planet.name === 'Pyra') {
        context.strokeStyle = 'rgba(255, 190, 90, 0.9)';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x - radius * 0.5, y + radius * 0.1);
        context.lineTo(x - radius * 0.1, y - radius * 0.2);
        context.lineTo(x + radius * 0.3, y + radius * 0.15);
        context.stroke();
      }
    }

    // Ringed gas giant: a tilted ring behind and in front of the body.
    if (planet.ring) {
      context.strokeStyle = 'rgba(230, 210, 160, 0.75)';
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(x, y, radius * 1.85, radius * 0.5, -0.28, Math.PI * 1.05, Math.PI * 1.95);
      context.stroke();
      context.beginPath();
      context.ellipse(x, y, radius * 1.85, radius * 0.5, -0.28, Math.PI * 0.05, Math.PI * 0.95);
      context.stroke();
    }

    // Scan progress arc while a scan runs on this planet.
    if (state.scanTarget === index) {
      const p = planet.scanProgress;
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(x, y, radius + 12, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      context.stroke();
      text('SCANNING…', x, y - radius - 44, 17, PALETTE.gold, 'center');
    }

    // Name, resource, and a surveyed mark.
    context.textBaseline = 'alphabetic';
    text(planet.name, x, y - radius - 8, 19, PALETTE.text, 'center');
    if (planet.surveyed) {
      text(`✓ ${planet.resource} +${planet.value}`, x, y + radius + 22, 15, PALETTE.green, 'center');
    } else {
      text(planet.resource, x, y + radius + 22, 15, PALETTE.muted, 'center');
    }
  }

  function drawStation(state, now) {
    const { x, y, radius } = STATION;
    context.setLineDash([3, 6]);
    context.strokeStyle = 'rgba(79, 216, 232, 0.4)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x, y, 64, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = '#7fa8c8';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#22344f';
    context.beginPath();
    context.arc(x, y, radius - 6, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#7fa8c8';
    context.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      context.beginPath();
      context.moveTo(x + Math.cos(a) * (radius - 6), y + Math.sin(a) * (radius - 6));
      context.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
      context.stroke();
    }
    const blink = 0.5 + 0.5 * Math.sin(now * 3);
    context.fillStyle = `rgba(79, 216, 232, ${0.4 + 0.6 * blink})`;
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
    context.textBaseline = 'alphabetic';
    text('HAVEN STATION', x, y + radius + 20, 14, PALETTE.cyan, 'center');
    text('dock to refuel + repair', x, y + radius + 38, 12, PALETTE.muted, 'center');
  }

  function drawAsteroids(state) {
    for (const a of state.asteroids) {
      context.save();
      context.translate(a.x, a.y);
      context.rotate(a.rot);
      context.fillStyle = '#6d7686';
      context.strokeStyle = '#4a5261';
      context.lineWidth = 1.5;
      context.beginPath();
      for (let i = 0; i < a.verts.length; i += 1) {
        const v = a.verts[i];
        const px = Math.cos(v.angle) * v.radius * a.radius;
        const py = Math.sin(v.angle) * v.radius * a.radius;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = '#565e6d';
      context.beginPath();
      context.arc(-a.radius * 0.25, -a.radius * 0.2, a.radius * 0.22, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawPickups(state, now) {
    for (const p of state.pickups) {
      if (!p.active) continue;
      const bob = Math.sin(now * 2 + p.phase) * 3;
      const y = p.y + bob;
      const pulse = 0.55 + 0.35 * Math.sin(now * 3 + p.phase);
      if (p.kind === 'crate') {
        context.fillStyle = `rgba(242, 201, 76, ${pulse})`;
        context.fillRect(p.x - 9, y - 9, 18, 18);
        context.strokeStyle = '#7a5c10';
        context.lineWidth = 2;
        context.strokeRect(p.x - 9, y - 9, 18, 18);
        context.beginPath();
        context.moveTo(p.x - 9, y);
        context.lineTo(p.x + 9, y);
        context.moveTo(p.x, y - 9);
        context.lineTo(p.x, y + 9);
        context.stroke();
      } else {
        context.fillStyle = `rgba(79, 216, 232, ${pulse})`;
        context.beginPath();
        context.arc(p.x, y, 9, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#0a3040';
        context.font = 'bold 11px ' + FONT;
        context.textAlign = 'center';
        context.fillText('F', p.x, y + 4);
      }
    }
  }

  function drawShip(state, now) {
    const ship = state.ship;
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 0.75 + 0.25 * Math.sin(now * 34);
      const flame = 22 * flicker;
      const grad = context.createLinearGradient(-10, 0, -10 - flame, 0);
      grad.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
      context.fillStyle = grad;
      context.beginPath();
      context.moveTo(-10, -6);
      context.lineTo(-10 - flame, 0);
      context.lineTo(-10, 6);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-10, -11);
    context.lineTo(-5, 0);
    context.lineTo(-10, 11);
    context.closePath();
    context.fill();
    context.fillStyle = '#2c4a6b';
    context.beginPath();
    context.arc(6, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Navigation target: a dotted course line and a pulsing ring.
    if (state.target >= 0) {
      const planet = state.planets[state.target];
      context.setLineDash([6, 8]);
      context.strokeStyle = 'rgba(232, 238, 247, 0.35)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(ship.x, ship.y);
      context.lineTo(planet.x, planet.y);
      context.stroke();
      context.setLineDash([]);
      const pulse = 0.5 + 0.5 * Math.sin(now * 4);
      context.strokeStyle = `rgba(242, 201, 76, ${0.4 + 0.5 * pulse})`;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 14 + pulse * 4, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawBar(x, y, width, fraction, color, label, valueText) {
    text(label, x, y + 15, 15, PALETTE.muted, 'left');
    const bx = x + 52;
    context.fillStyle = 'rgba(255, 255, 255, 0.14)';
    context.fillRect(bx, y + 4, width, 12);
    context.fillStyle = color;
    context.fillRect(bx, y + 4, Math.max(0, Math.min(1, fraction)) * width, 12);
    text(valueText, bx + width + 8, y + 15, 15, PALETTE.text, 'left');
  }

  function drawHud(state, muted) {
    context.fillStyle = 'rgba(5, 8, 16, 0.72)';
    context.fillRect(0, 0, FIELD.width, HUD_BAR);
    context.textBaseline = 'alphabetic';
    text(salvageLabel(state.salvage), 24, 30, 26, PALETTE.gold, 'left');
    const hullColor = state.hull > 50 ? PALETTE.green : state.hull > 25 ? PALETTE.amber : PALETTE.red;
    drawBar(300, 15, 130, state.hull / 100, hullColor, 'HULL', String(Math.round(state.hull)));
    const fuelColor = state.fuel > 25 ? PALETTE.cyan : PALETTE.red;
    drawBar(560, 15, 130, state.fuel / 100, fuelColor, 'FUEL', String(Math.round(state.fuel)));
    text(planetsLabel(`${state.surveyed}/${state.planets.length}`), 800, 30, 20, PALETTE.text, 'left');
    text(`T+ ${formatTime(state.elapsed)}`, 1000, 30, 20, PALETTE.text, 'left');
    if (muted) text('MUTED', FIELD.width - 24, 30, 16, PALETTE.muted, 'right');
  }

  function drawLog(state) {
    const entries = state.log.slice(-LOG_SHOWN);
    const panelHeight = 30 + entries.length * 20 + 10;
    const x = 16;
    const y = FIELD.height - 16 - panelHeight;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, 440, panelHeight);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, 440, panelHeight);
    context.textBaseline = 'alphabetic';
    text('MISSION LOG', x + 14, y + 22, 14, PALETTE.cyan, 'left');
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      text(`${formatTime(e.at)}  ${e.text}`, x + 14, y + 30 + (i + 1) * 20, 14, PALETTE.log, 'left');
    }
  }

  function drawHint(hintText) {
    context.textBaseline = 'alphabetic';
    text(hintText, FIELD.width / 2 + 120, FIELD.height - 24, 16, PALETTE.gold, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center');
  }

  function drawField(state, now) {
    drawBackground(state, now);
    drawStation(state, now);
    state.planets.forEach((planet, index) => drawPlanet(planet, index, state, now));
    drawAsteroids(state);
    drawPickups(state, now);
    drawShip(state, now);
  }

  /** Paint one frame: the field, then the HUD, log and hint, or a panel for the screen. */
  function draw(state, screen, best, now, hintText, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, now);
    if (screen === SCREEN_TITLE) {
      const lines = [
        'Chart the Veil system. Survey all 7 planets and bring the salvage home.',
        'Thrust with WASD or ← ↑ ↓ →. Scan a planet with SPACE inside its ring.',
        'Click a planet to set a course. Dock at Haven Station to refuel and repair.',
        `Best expedition salvage: ${best}`,
      ];
      drawPanel('STARLIGHT DRIFT', lines, 'Press Space or click to launch');
      return;
    }
    drawHud(state, muted);
    drawLog(state);
    if (screen === SCREEN_PLAY) {
      drawHint(hintText);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The drift will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `Salvage ${state.salvage} · Planets ${state.surveyed}/${state.planets.length} · Time ${formatTime(state.elapsed)}`,
        `Best expedition salvage: ${best}`,
      ];
      drawPanel('Ship Lost', lines, 'Press Space or click to fly again');
    } else if (screen === SCREEN_WIN) {
      const grade = state.grade ?? 'C';
      const lines = [
        `All 7 planets surveyed. Salvage ${state.salvage} · Time ${formatTime(state.elapsed)}`,
        `Expedition rating: ${grade} · Best salvage: ${best}`,
      ];
      drawPanel('Expedition Complete', lines, 'Press Space or click to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, formatTime };
}
