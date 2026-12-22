// Pure, dependency-free slot engine for the Bone Bone Fiesta fan clone.
// The UI layer consumes the step-by-step trace returned by resolveSpin().

import {
  PAYLINES, PAYTABLE, PAYING_SYMBOLS, WILD_SYMBOLS,
  REEL_WEIGHTS, MULTIPLIER_TIERS, MULTIPLIER_WEIGHTS,
  GOLDEN_FRAME_CHANCE, FREE_GOLDEN_FRAME_CHANCE, BLUE_SKULL_CHANCE, GREEN_SKULL_CHANCE,
  MAX_WIN_MULTIPLIER, FREE_SPINS_BASE, FREE_SPINS_PER_EXTRA_SCATTER,
  FREE_SPINS_MAX, SCATTER_TRIGGER, STRONG_SKULL_MIN_MULTIPLE, PAYLINE_COUNT,
} from './paylines.js';

export const MAX_WIN_UNITS = MAX_WIN_MULTIPLIER * PAYLINE_COUNT;

let uidCounter = 0;
function nextUid() {
  uidCounter += 1;
  return uidCounter;
}

function weightedPick(items, weights, rng) {
  let total = 0;
  for (const w of weights) total += w;
  let roll = rng() * total;
  for (let i = 0; i < items.length; i += 1) {
    roll -= weights[i];
    if (roll < 0) return items[i];
  }
  return items[items.length - 1];
}

export function randomMultiplier(rng = Math.random) {
  return weightedPick(MULTIPLIER_TIERS, MULTIPLIER_WEIGHTS, rng);
}

function makeCell(id, golden = false, mult = 0) {
  return { uid: nextUid(), id, golden, mult };
}

export function cloneCell(cell) {
  return cell ? { ...cell } : null;
}

export function cloneGrid(grid) {
  return grid.map((reel) => reel.map(cloneCell));
}

function rollCell(reelIndex, rng, goldenChance = GOLDEN_FRAME_CHANCE) {
  const table = REEL_WEIGHTS[reelIndex];
  const ids = table.map((entry) => entry[0]);
  const weights = table.map((entry) => entry[1]);
  const id = weightedPick(ids, weights, rng);
  let golden = false;
  let mult = 0;
  // Golden frames only appear on reels 2–4 and never on WW / WW2 / C1.
  if (reelIndex >= 1 && reelIndex <= 3 && PAYING_SYMBOLS.includes(id) && rng() < goldenChance) {
    golden = true;
    mult = randomMultiplier(rng);
  }
  return makeCell(id, golden, mult);
}

export function rollGrid(rng = Math.random, goldenChance = GOLDEN_FRAME_CHANCE) {
  const grid = [];
  for (let r = 0; r < 5; r += 1) {
    const col = [];
    for (let row = 0; row < 3; row += 1) col.push(rollCell(r, rng, goldenChance));
    grid.push(col);
  }
  return grid;
}

export function countSymbol(grid, id) {
  let n = 0;
  for (const col of grid) for (const cell of col) if (cell.id === id) n += 1;
  return n;
}

/**
 * Evaluate all 20 paylines on a grid.
 * Wilds substitute for any paying symbol except C1; a line of only wilds pays
 * nothing. Every winning line pays for its longest leading run (3, 4 or 5).
 */
export function evaluateGrid(grid) {
  const wins = [];
  const winPosMap = new Map();

  for (let l = 0; l < PAYLINES.length; l += 1) {
    const rows = PAYLINES[l];
    const cells = rows.map((row, reel) => grid[reel][row]);
    const ids = cells.map((cell) => cell.id);

    let base = null;
    for (const id of ids) {
      if (!WILD_SYMBOLS.has(id)) {
        base = id;
        break;
      }
    }
    if (!base || base === 'C1' || !PAYTABLE[base]) continue;

    let count = 0;
    for (let i = 0; i < 5; i += 1) {
      const id = ids[i];
      if (WILD_SYMBOLS.has(id) || id === base) count += 1;
      else break;
    }
    if (count < 3) continue;

    const payout = PAYTABLE[base][count];
    const positions = [];
    for (let i = 0; i < count; i += 1) {
      const pos = { reel: i, row: rows[i] };
      positions.push(pos);
      const key = `${i}:${rows[i]}`;
      if (!winPosMap.has(key)) {
        winPosMap.set(key, { reel: i, row: rows[i], cell: cells[i], lines: [] });
      }
      winPosMap.get(key).lines.push(l + 1);
    }
    wins.push({
      lineId: l + 1,
      symbol: base,
      wildSymbols: ids.slice(0, count).filter((id) => WILD_SYMBOLS.has(id)),
      count,
      payout,
      positions,
      displaySymbol: base,
    });
  }

  let winUnits = 0;
  const goldenCollect = [];
  const clearPositions = [];
  const transformPositions = [];
  const winningPositions = [];

  for (const win of wins) {
    winUnits += win.payout;
    for (const pos of win.positions) {
      const key = `${pos.reel}:${pos.row}`;
      const entry = winPosMap.get(key);
      if (!entry) continue;
      if (!winningPositions.some((p) => p.reel === pos.reel && p.row === pos.row)) {
        winningPositions.push(pos);
        if (entry.cell.golden) {
          transformPositions.push(pos);
          if (entry.cell.mult > 0) {
            goldenCollect.push({ reel: pos.reel, row: pos.row, mult: entry.cell.mult, uid: entry.cell.uid });
          }
        } else {
          clearPositions.push(pos);
        }
      }
    }
  }

  return {
    wins,
    winUnits,
    goldenCollect,
    clearPositions,
    transformPositions,
    winningPositions,
    winPosMap,
  };
}

function clearCellsInGrid(grid, clearPositions, transformPositions, rng, goldenChance) {
  const next = cloneGrid(grid);
  for (const pos of transformPositions) {
    // A golden-frame symbol involved in a win transforms into a Wild.
    next[pos.reel][pos.row] = makeCell('WW', false, 0);
  }
  for (const pos of clearPositions) {
    next[pos.reel][pos.row] = rollCell(pos.reel, rng, goldenChance);
  }
  return next;
}

/**
 * Apply Green Skull (multiplier upgrade), Blue Skull (WW -> WW2) and
 * Skull Wild scatter (WW2 jumps to random cells and collects golden
 * multipliers it lands on). Mutates grid in place and returns events.
 */
export function applySkullEvents(grid, ctx, rng = Math.random) {
  const events = [];
  let collected = 0;

  // Blue Skull — randomly converts one WW into WW2 (once per spin).
  if (!ctx.blueUsed && rng() < BLUE_SKULL_CHANCE) {
    const ww = [];
    for (let r = 0; r < 5; r += 1) for (let row = 0; row < 3; row += 1) {
      if (grid[r][row].id === 'WW') ww.push({ reel: r, row });
    }
    if (ww.length) {
      const pick = ww[Math.floor(rng() * ww.length)];
      grid[pick.reel][pick.row] = makeCell('WW2', false, 0);
      ctx.blueUsed = true;
      events.push({ type: 'blue', positions: [pick] });
    }
  }

  // Green Skull — upgrades one or two golden-frame multipliers (once per spin).
  if (!ctx.greenUsed && rng() < GREEN_SKULL_CHANCE) {
    const golden = [];
    for (let r = 1; r <= 3; r += 1) for (let row = 0; row < 3; row += 1) {
      const cell = grid[r][row];
      if (cell.golden && cell.mult >= 2) golden.push({ reel: r, row });
    }
    if (golden.length) {
      const count = golden.length > 1 && rng() < 0.45 ? 2 : 1;
      const upgraded = [];
      for (let i = 0; i < count; i += 1) {
        const pick = golden.splice(Math.floor(rng() * golden.length), 1)[0];
        const cell = grid[pick.reel][pick.row];
        const idx = MULTIPLIER_TIERS.indexOf(cell.mult);
        const jump = 1 + Math.floor(rng() * 3);
        const nextIdx = Math.min(MULTIPLIER_TIERS.length - 1, Math.max(0, idx) + jump);
        const from = cell.mult;
        cell.mult = MULTIPLIER_TIERS[nextIdx];
        upgraded.push({ reel: pick.reel, row: pick.row, from, to: cell.mult });
      }
      ctx.greenUsed = true;
      events.push({ type: 'green', positions: upgraded });
    }
  }

  // Skull Wild — if any WW2 is on the grid, a few more scatter onto the reels.
  const existing = [];
  const candidates = [];
  for (let r = 0; r < 5; r += 1) for (let row = 0; row < 3; row += 1) {
    const cell = grid[r][row];
    if (cell.id === 'WW2') existing.push({ reel: r, row, uid: cell.uid });
    else if (cell.id !== 'C1') candidates.push({ reel: r, row });
  }
  if (existing.length > 0 && candidates.length > 0) {
    const extra = Math.min(candidates.length, 1 + Math.floor(rng() * 2));
    const landings = [];
    const collects = [];
    for (let i = 0; i < extra; i += 1) {
      const pick = candidates.splice(Math.floor(rng() * candidates.length), 1)[0];
      const target = grid[pick.reel][pick.row];
      const pos = { reel: pick.reel, row: pick.row };
      if (target.golden && target.mult > 0) {
        collected += target.mult;
        collects.push({ ...pos, mult: target.mult, uid: target.uid });
      }
      grid[pick.reel][pick.row] = makeCell('WW2', false, 0);
      landings.push(pos);
    }
    events.push({ type: 'ww2', positions: landings, from: existing, collects });
  }

  return { events, collected };
}

function countScatter(grid) {
  return countSymbol(grid, 'C1');
}

/**
 * Resolve a complete base or free spin trace.
 *
 * @param {object} opts
 * @param {'base'|'free'} [opts.mode]
 * @param {() => number} [opts.rng]
 * @param {number} [opts.freeMultStart] accumulated free-game multiplier before this spin
 * @param {number} [opts.remainingCapUnits] units left before the 10,000x max win cap
 * @returns {object} full result trace consumed by the UI
 */
export function resolveSpin(opts = {}) {
  const {
    mode = 'base',
    rng = Math.random,
    freeMultStart = 0,
    remainingCapUnits = MAX_WIN_UNITS,
  } = opts;

  const goldenChance = mode === 'free' ? FREE_GOLDEN_FRAME_CHANCE : GOLDEN_FRAME_CHANCE;
  const landingGrid = rollGrid(rng, goldenChance);
  const grid = cloneGrid(landingGrid);
  const ctx = { blueUsed: false, greenUsed: false, mode };

  const intro = applySkullEvents(grid, ctx, rng);
  const introEvents = intro.events;
  const introGrid = cloneGrid(grid);
  let collected = intro.collected;
  const scatterSeen = Math.max(countScatter(landingGrid), countScatter(grid));

  let scatterMax = scatterSeen;
  let totalBaseUnits = 0;
  let cascadesCount = 0;
  const steps = [];
  let finalGrid = null;
  let stepEvents = introEvents;
  let stepCollected = intro.collected;

  for (let cascade = 0; cascade < 80; cascade += 1) {
    const evalResult = evaluateGrid(grid);
    if (evalResult.wins.length === 0) {
      finalGrid = cloneGrid(grid);
      break;
    }

    cascadesCount += 1;
    const goldenCollect = evalResult.goldenCollect;
    let stepGoldenSum = 0;
    for (const gc of goldenCollect) stepGoldenSum += gc.mult;

    const step = {
      index: cascadesCount,
      grid: cloneGrid(grid),
      wins: evalResult.wins,
      winUnits: evalResult.winUnits,
      goldenCollect,
      goldenSum: stepGoldenSum,
      wonPositions: evalResult.winningPositions,
      clearPositions: evalResult.clearPositions,
      transformPositions: evalResult.transformPositions,
      events: stepEvents,
      collectedBefore: stepCollected,
      nextGrid: null,
      postEvents: [],
      postCollected: 0,
    };

    totalBaseUnits += evalResult.winUnits;
    collected += stepGoldenSum;

    const nextGrid = clearCellsInGrid(grid, evalResult.clearPositions, evalResult.transformPositions, rng, goldenChance);
    const post = applySkullEvents(nextGrid, ctx, rng);
    collected += post.collected;
    scatterMax = Math.max(scatterMax, countScatter(nextGrid));

    step.nextGrid = cloneGrid(nextGrid);
    step.postEvents = post.events;
    step.postCollected = post.collected;
    steps.push(step);

    grid.splice(0, grid.length, ...nextGrid);
    finalGrid = cloneGrid(grid);
    stepEvents = post.events;
    stepCollected = post.collected;
  }

  if (!finalGrid) finalGrid = cloneGrid(grid);

  const rawMultiplier = mode === 'free' ? freeMultStart + collected : collected;
  const multiplier = Math.max(1, rawMultiplier);
  const rawWinUnits = totalBaseUnits * multiplier;
  const cap = Math.max(0, remainingCapUnits);
  const winUnits = Math.min(rawWinUnits, cap);
  const capped = rawWinUnits > cap;
  const freeMultEnd = mode === 'free' ? freeMultStart + collected : 0;

  let freeSpinsAwarded = 0;
  if (scatterMax >= SCATTER_TRIGGER) {
    freeSpinsAwarded = Math.min(
      FREE_SPINS_MAX,
      FREE_SPINS_BASE + FREE_SPINS_PER_EXTRA_SCATTER * (scatterMax - SCATTER_TRIGGER),
    );
  }

  return {
    mode,
    landingGrid,
    introGrid,
    introEvents,
    introCollected: intro.collected,
    steps,
    finalGrid,
    cascades: cascadesCount,
    totalBaseUnits,
    collectedMultiplier: collected,
    freeMultStart,
    freeMultEnd,
    multiplier,
    rawWinUnits,
    winUnits,
    capped,
    maxWinReached: capped && cap > 0,
    scatterCount: scatterMax,
    freeSpinsAwarded,
    hasWin: winUnits > 0,
    strongSkull: winUnits >= STRONG_SKULL_MIN_MULTIPLE * PAYLINE_COUNT,
    totalEvents: [...introEvents, ...steps.flatMap((s) => [...(s.events || []), ...(s.postEvents || [])])],
  };
}

export { uidCounter };
