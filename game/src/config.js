// Every tuning number, name and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. The map is one star system: Haven Station (home),
// seven planets to survey, an asteroid drift, and scattered salvage.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  accel: 430,
  drag: 0.55,
  maxSpeed: 330,
  turnRate: 9,
  invulnerable: 1.5,
};

export const HULL_MAX = 100;
export const FUEL_MAX = 100;
export const FUEL_DRAIN = 5;
export const FUEL_TRICKLE = 1;
export const FUEL_CELL = 25;
export const CRATE_VALUE = 15;
export const ASTEROID_HIT = 15;
export const SCAN_SECONDS = 0.8;

/** One survey target each: name, kind, colour, position, radius, resource, value. */
export const PLANETS = [
  { name: 'Thalassa', kind: 'Ocean world', color: '#3f8fd2', dark: '#1d4e79', x: 420, y: 200, radius: 34, resource: 'Water Ice', value: 40 },
  { name: 'Pyra', kind: 'Volcanic world', color: '#e2603a', dark: '#7a2410', x: 700, y: 150, radius: 30, resource: 'Magma Crystals', value: 60 },
  { name: 'Verdant', kind: 'Jungle world', color: '#57b25e', dark: '#1f5c2a', x: 950, y: 240, radius: 36, resource: 'Bio Samples', value: 50 },
  { name: 'Glaciem', kind: 'Frozen world', color: '#bcd8e8', dark: '#5d7f95', x: 1150, y: 420, radius: 30, resource: 'Helium-3', value: 70 },
  { name: 'Ferrum', kind: 'Desert world', color: '#c98a4b', dark: '#6e4420', x: 880, y: 520, radius: 32, resource: 'Titanium Ore', value: 45 },
  { name: 'Nimbus', kind: 'Ringed gas giant', color: '#d8b36a', dark: '#8a6a2e', x: 560, y: 480, radius: 48, resource: 'Storm Gas', value: 80, ring: true },
  { name: 'Umbra', kind: 'Dark outer world', color: '#8a6fd0', dark: '#3d2a6e', x: 240, y: 130, radius: 26, resource: 'Void Shards', value: 120 },
];

export const STATION = { name: 'Haven Station', x: 150, y: 600, radius: 26, dockRadius: 64 };
export const SURVEY_RING = 55;
export const STATION_REFUEL = 25;
export const STATION_REPAIR = 12;

export const ASTEROID_COUNT = 14;
export const ASTEROID_MIN_R = 10;
export const ASTEROID_MAX_R = 22;
export const ASTEROID_SPEED = 26;

export const CRATE_COUNT = 8;
export const FUEL_CELL_COUNT = 6;

export const STAR_COUNT = 150;
export const NEBULAE = [
  { x: 300, y: 180, r: 260, color: '88, 60, 160' },
  { x: 1000, y: 540, r: 300, color: '20, 110, 130' },
  { x: 900, y: 120, r: 200, color: '170, 80, 40' },
];

/** Rating bands for a finished expedition, by mission time in seconds. */
export const RATING = [
  { max: 150, grade: 'S' },
  { max: 210, grade: 'A' },
  { max: 300, grade: 'B' },
  { max: Infinity, grade: 'C' },
];

export const PALETTE = {
  backdrop: '#05070f',
  skyTop: '#0a1024',
  skyBottom: '#04060d',
  panel: 'rgba(10, 16, 32, 0.88)',
  panelEdge: '#2c3a58',
  text: '#e8eef7',
  muted: '#93a1b8',
  gold: '#f2c94c',
  cyan: '#4fd8e8',
  green: '#5ed68a',
  red: '#e5534b',
  amber: '#e8a34f',
  ship: '#dfe7f2',
  flame: '#ffb347',
  log: '#b9c6d8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best completed-expedition salvage is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-drift.best';

/** How many log lines the panel shows; the world keeps a few more. */
export const LOG_SHOWN = 5;
export const LOG_KEPT = 30;
