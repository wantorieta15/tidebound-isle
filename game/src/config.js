// Tidebound Isle — tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. The island itself
// is larger (2560x1600) and the camera follows the castaway.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 100 s of daylight, 50 s of night. */
export const DAY_LENGTH = 150;
export const DAYLIGHT = 100;

export const PLAYER = {
  radius: 15,
  speed: 235,
  gatherRange: 62,
  gatherCooldown: 0.34,
  attackRange: 72,
  attackCooldown: 0.45,
  attackArc: 1.15,
  // Wading through the shallows is slow.
  wadeSpeed: 0.55,
};

export const NEEDS = {
  maxHealth: 100,
  maxHunger: 100,
  maxThirst: 100,
  hungerDay: 100 / 260,
  hungerNight: 100 / 170,
  thirstDay: 100 / 200,
  thirstNight: 100 / 260,
  // Health drains this much per second while starving, parched, or exposed.
  starveDrain: 2.2,
  thirstDrain: 2.8,
  stormDrain: 1.6,
  // Beside a campfire or inside the hut, health recovers this fast.
  fireHeal: 1.4,
  hutHeal: 2.2,
};

export const RESOURCE = {
  palm: { hits: 3, yield: 2, yieldKind: 'wood', radius: 22 },
  coconut: { hits: 1, yield: 2, yieldKind: 'coconut', radius: 20, regrow: 50 },
  rock: { hits: 3, yield: 2, yieldKind: 'stone', radius: 20 },
  vine: { hits: 1, yield: 2, yieldKind: 'fiber', radius: 12 },
  pool: { hits: 1, yield: 2, yieldKind: 'fish', radius: 18, regrow: 40 },
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  spear: { wood: 3, stone: 2, label: 'Fishing Spear', key: '2' },
  hut: { wood: 8, fiber: 4, label: 'Palm Hut', key: '3' },
  barrel: { wood: 4, fiber: 2, label: 'Rain Barrel', key: '4' },
};

export const SHARK = {
  radius: 20,
  speed: 165,
  hp: 2,
  damage: 12,
  attackCooldown: 1.3,
  // Sharks will not come closer than this to a lit campfire on the sand.
  fireKeepOut: 200,
  maxAtOnce: 2,
};

export const EAT = {
  coconutHunger: 16,
  coconutThirst: 22,
  coconutHealth: 3,
  fishHunger: 30,
  fishHealth: 6,
  // Drinking from a barrel that caught rain.
  drinkThirst: 34,
  barrelRange: 160,
};

export const PALETTE = {
  sand: '#e0c98f',
  sandDark: '#cdb47c',
  sandLight: '#ecd9a8',
  grassA: '#7fae5a',
  grassB: '#74a24e',
  grassC: '#8fbf67',
  water: '#2fa8a0',
  waterDeep: '#1f7f96',
  waterShine: '#a5e8dd',
  lagoon: '#37b8ab',
  palmTrunk: '#8a6a44',
  palmLeaf: '#3f8a4a',
  palmLeafLight: '#5cab5e',
  rock: '#9aa0a3',
  rockDark: '#767c80',
  coconutBrown: '#7a5230',
  fishSilver: '#cfd8dc',
  vineGreen: '#6a9a4a',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e5492c',
  ember: '#ffb347',
  playerShirt: '#e8e4d8',
  playerSkin: '#c98d5f',
  playerHat: '#d9b84a',
  shark: '#6b7f8c',
  sharkDark: '#4a5a66',
  sharkBelly: '#d7dee2',
  panel: 'rgba(12, 26, 30, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f4f1e4',
  muted: '#cfc9ae',
  gold: '#ffd23e',
  danger: '#ff5d4d',
  night: 'rgba(8, 14, 38, 0.62)',
  storm: 'rgba(30, 34, 44, 0.30)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tidebound-isle.best';

/** Fixed seed: the same island, the same game, every load without ?seed=. */
export const DEFAULT_SEED = 20261201;
