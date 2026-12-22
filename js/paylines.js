// Game math tables for the fan-made Bone Bone Fiesta clone.
// Paytable values are in "line-bet" multiples (total bet / 20), matching the
// 20-payline layout described on the original game's help page.

export const GRID = { reels: 5, rows: 3 };
export const PAYLINE_COUNT = 20;
export const MAX_WIN_MULTIPLIER = 10000;
export const BUY_FEATURE_MULTIPLIER = 75;
export const STRONG_SKULL_MIN_MULTIPLE = 30;
export const FREE_SPINS_BASE = 15;
export const FREE_SPINS_PER_EXTRA_SCATTER = 2;
export const FREE_SPINS_MAX = 50;
export const SCATTER_TRIGGER = 3;

// Row indices (0 = top, 1 = middle, 2 = bottom) for each of the 20 paylines.
export const PAYLINES = [
  [1, 1, 1, 1, 1], // 1  centre line
  [0, 0, 0, 0, 0], // 2  top line
  [2, 2, 2, 2, 2], // 3  bottom line
  [0, 1, 2, 1, 0], // 4  V
  [2, 1, 0, 1, 2], // 5  inverted V
  [0, 0, 1, 0, 0], // 6
  [2, 2, 1, 2, 2], // 7
  [1, 2, 2, 2, 1], // 8
  [1, 0, 0, 0, 1], // 9
  [0, 1, 1, 1, 0], // 10
  [2, 1, 1, 1, 2], // 11
  [1, 1, 0, 1, 1], // 12
  [1, 1, 2, 1, 1], // 13
  [1, 0, 1, 0, 1], // 14
  [1, 2, 1, 2, 1], // 15
  [0, 1, 0, 1, 0], // 16
  [2, 1, 2, 1, 2], // 17
  [0, 0, 1, 2, 2], // 18
  [2, 2, 1, 0, 0], // 19
  [0, 2, 0, 2, 0], // 20
];

// Payouts for 3 / 4 / 5 of a kind, in line-bet multiples.
export const PAYTABLE = {
  M1: { 3: 100, 4: 500, 5: 2000 },
  M2: { 3: 75, 4: 250, 5: 1000 },
  M3: { 3: 50, 4: 200, 5: 500 },
  M4: { 3: 40, 4: 100, 5: 500 },
  M5: { 3: 20, 4: 50, 5: 250 },
  A: { 3: 10, 4: 40, 5: 100 },
  K: { 3: 10, 4: 40, 5: 100 },
  Q: { 3: 10, 4: 40, 5: 100 },
  J: { 3: 10, 4: 40, 5: 100 },
};

// Help-page style rows (M6–M9 are the visual A/K/Q/J royals).
export const PAYTABLE_ROWS = [
  { id: 'M1', label: 'M1 · Guitar', pays: [2000, 500, 100] },
  { id: 'M2', label: 'M2 · Maracas', pays: [1000, 250, 75] },
  { id: 'M3', label: 'M3 · Sombrero', pays: [500, 200, 50] },
  { id: 'M4', label: 'M4 · Taco', pays: [500, 100, 40] },
  { id: 'M5', label: 'M5 · Calavera', pays: [250, 50, 20] },
  { id: 'A', label: 'M6 · A', pays: [100, 40, 10] },
  { id: 'K', label: 'M7 · K', pays: [100, 40, 10] },
  { id: 'Q', label: 'M8 · Q', pays: [100, 40, 10] },
  { id: 'J', label: 'M9 · J', pays: [100, 40, 10] },
];

export const PAYING_SYMBOLS = ['M1', 'M2', 'M3', 'M4', 'M5', 'A', 'K', 'Q', 'J'];
export const WILD_SYMBOLS = new Set(['WW', 'WW2']);

// Reel strips are weighted bags (weighted random draws) instead of long fixed
// strips. Reels 2, 3 and 4 (indexes 1–3) can hold WW / WW2; C1 can land anywhere.
export const REEL_WEIGHTS = [
  // reel 1
  [
    ['A', 9], ['K', 9], ['Q', 9], ['J', 9], ['M5', 6.4], ['M4', 4.5],
    ['M3', 4.0], ['M2', 3.3], ['M1', 2.9], ['C1', 1.25],
  ],
  // reel 2
  [
    ['A', 9], ['K', 9], ['Q', 9], ['J', 9], ['M5', 6.4], ['M4', 4.5],
    ['M3', 4.0], ['M2', 3.3], ['M1', 2.9], ['WW', 0.2], ['WW2', 0.1], ['C1', 1.25],
  ],
  // reel 3
  [
    ['A', 9], ['K', 9], ['Q', 9], ['J', 9], ['M5', 6.4], ['M4', 4.5],
    ['M3', 4.0], ['M2', 3.3], ['M1', 2.9], ['WW', 0.25], ['WW2', 0.12], ['C1', 1.3],
  ],
  // reel 4
  [
    ['A', 9], ['K', 9], ['Q', 9], ['J', 9], ['M5', 6.4], ['M4', 4.5],
    ['M3', 4.0], ['M2', 3.3], ['M1', 2.9], ['WW', 0.2], ['WW2', 0.1], ['C1', 1.25],
  ],
  // reel 5
  [
    ['A', 9], ['K', 9], ['Q', 9], ['J', 9], ['M5', 6.4], ['M4', 4.5],
    ['M3', 4.0], ['M2', 3.3], ['M1', 2.9], ['C1', 1.25],
  ],
];

// Golden-frame multiplier tiers and relative weights.
export const MULTIPLIER_TIERS = [2, 3, 5, 10, 15, 20, 25, 50, 100, 250, 500, 1000];
export const MULTIPLIER_WEIGHTS = [56, 26, 10.5, 5, 2, 0.9, 0.45, 0.18, 0.06, 0.02, 0.01, 0.004];

export const GOLDEN_FRAME_CHANCE = 0.0065;
export const FREE_GOLDEN_FRAME_CHANCE = 0.105;
export const BLUE_SKULL_CHANCE = 0.05;
export const GREEN_SKULL_CHANCE = 0.07;

export const BET_STEPS = [0.10, 0.20, 0.40, 0.60, 1.00, 2.00, 3.00, 5.00, 10.00, 20.00, 30.00, 50.00];
export const DEFAULT_BET = 1.00;
export const START_BALANCE = 1000.00;
