// Unit tests for the pure slot engine (run with `npm test`).
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PAYLINES, PAYTABLE_ROWS, PAYLINE_COUNT, MULTIPLIER_TIERS, BET_STEPS,
  FREE_SPINS_BASE, FREE_SPINS_MAX, MAX_WIN_MULTIPLIER, BUY_FEATURE_MULTIPLIER,
  GOLDEN_FRAME_CHANCE, FREE_GOLDEN_FRAME_CHANCE,
} from '../js/paylines.js';
import {
  evaluateGrid, applySkullEvents, rollGrid, resolveSpin, MAX_WIN_UNITS, randomMultiplier,
} from '../js/engine.js';

function rngFromSeed(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uid = 0;
function cell(id, golden = false, mult = 0) {
  uid += 1;
  return { uid, id, golden, mult };
}

// Build a grid from 3 rows × 5 strings, e.g. makeGrid([['A','K',...], [...], [...]])
function makeGrid(rows) {
  const grid = [];
  for (let r = 0; r < 5; r += 1) {
    const col = [];
    for (let row = 0; row < 3; row += 1) {
      const id = rows[row][r];
      col.push(Array.isArray(id) ? cell(id[0], true, id[1]) : cell(id));
    }
    grid.push(col);
  }
  return grid;
}

const DEAD_TOP = ['K', 'Q', 'J', 'A', 'K'];
const DEAD_BOTTOM = ['Q', 'J', 'A', 'K', 'J'];

test('payline table matches the 20 line layout and paytable rows', () => {
  assert.equal(PAYLINE_COUNT, 20);
  assert.equal(PAYLINES.length, 20);
  assert.deepEqual(PAYLINES[0], [1, 1, 1, 1, 1]);
  assert.deepEqual(PAYLINES[19], [0, 2, 0, 2, 0]);
  for (const line of PAYLINES) {
    assert.equal(line.length, 5);
    for (const row of line) assert.ok(row === 0 || row === 1 || row === 2);
  }
  assert.equal(PAYTABLE_ROWS.length, 9);
  assert.equal(BET_STEPS.length, 12);
  assert.ok(MULTIPLIER_TIERS.every((m, i) => i === 0 || m > MULTIPLIER_TIERS[i - 1]));
});

test('centre line pays the longest wild-assisted run (4 of a kind)', () => {
  const grid = makeGrid([DEAD_TOP, ['M1', 'M1', 'WW', 'M1', 'K'], DEAD_BOTTOM]);
  const result = evaluateGrid(grid);
  const line1 = result.wins.find((w) => w.lineId === 1);
  assert.ok(line1, 'line 1 should win');
  assert.equal(line1.symbol, 'M1');
  assert.equal(line1.count, 4);
  assert.equal(line1.payout, 500);
  assert.equal(result.winUnits, 500);
});

test('five of a kind pays the top prize and wild-only / scatter lines pay nothing', () => {
  const five = makeGrid([DEAD_TOP, ['M2', 'WW', 'M2', 'WW2', 'M2'], DEAD_BOTTOM]);
  const r5 = evaluateGrid(five);
  const win = r5.wins.find((w) => w.lineId === 1);
  assert.ok(win);
  assert.equal(win.count, 5);
  assert.equal(win.payout, 1000);

  const wildOnly = makeGrid([DEAD_TOP, ['WW', 'WW', 'WW', 'WW', 'WW'], DEAD_BOTTOM]);
  assert.equal(evaluateGrid(wildOnly).wins.some((w) => w.lineId === 1), false);

  const withScatter = makeGrid([DEAD_TOP, ['C1', 'WW', 'WW', 'M1', 'M1'], DEAD_BOTTOM]);
  assert.equal(evaluateGrid(withScatter).wins.some((w) => w.lineId === 1), false);
});

test('only the leftmost leading run pays (no pays for gaps)', () => {
  const gap = makeGrid([DEAD_TOP, ['M3', 'M3', 'K', 'M3', 'M3'], DEAD_BOTTOM]);
  const result = evaluateGrid(gap);
  assert.equal(result.wins.some((w) => w.lineId === 1), false);
  assert.equal(result.winUnits, 0);
});

test('golden winners collect their multiplier and turn into Wilds instead of popping', () => {
  const grid = makeGrid([DEAD_TOP, ['M1', 'M1', ['M1', 5], 'K', 'Q'], DEAD_BOTTOM]);
  const result = evaluateGrid(grid);
  assert.equal(result.winUnits, 100); // 3 x M1 pays 100 line-bet units
  assert.equal(result.goldenCollect.length, 1);
  assert.deepEqual(result.goldenCollect[0].mult, 5);
  assert.equal(result.goldenCollect[0].reel, 2);
  assert.equal(result.goldenCollect[0].row, 1);
  assert.deepEqual(result.transformPositions, [{ reel: 2, row: 1 }]);
  assert.deepEqual(result.clearPositions.map((p) => `${p.reel}:${p.row}`).sort(), ['0:1', '1:1']);
});

test('applySkullEvents: Blue Skull upgrades a Wild and does not spread twice', () => {
  const gridRows = [['C1', 'C1', 'C1', 'C1', 'C1'], ['C1', 'C1', 'WW', 'C1', 'C1'], ['C1', 'C1', 'C1', 'C1', 'C1']];
  const grid = makeGrid(gridRows);
  const ctx = { blueUsed: false, greenUsed: true };
  const out = applySkullEvents(grid, ctx, () => 0);
  assert.equal(ctx.blueUsed, true);
  assert.equal(grid[2][1].id, 'WW2');
  assert.equal(out.events.filter((e) => e.type === 'blue').length, 1);
  assert.equal(out.events.some((e) => e.type === 'green'), false);
  // No eligible WW2 landing spots except Scatters, so only the blue event fires.
  assert.equal(out.events.some((e) => e.type === 'ww2'), false);
});

test('applySkullEvents: Green Skull upgrades golden multipliers by tiers', () => {
  const grid = makeGrid([
    DEAD_TOP,
    ['A', ['K', 2], 'Q', ['J', 3], 'A'],
    DEAD_BOTTOM,
  ]);
  const ctx = { blueUsed: true, greenUsed: false };
  const out = applySkullEvents(grid, ctx, () => 0);
  const green = out.events.find((e) => e.type === 'green');
  assert.ok(green, 'green event expected');
  assert.equal(ctx.greenUsed, true);
  assert.equal(green.positions.length, 2);
  assert.deepEqual(green.positions.map((p) => [p.from, p.to]), [[2, 3], [3, 5]]);
  assert.equal(grid[1][1].mult, 3);
  assert.equal(grid[3][1].mult, 5);
});

test('applySkullEvents: Skull Wild spreads onto the reels and collects golden multipliers it covers', () => {
  const grid = makeGrid([
    DEAD_TOP,
    ['A', 'WW2', ['K', 10], 'Q', 'A'],
    DEAD_BOTTOM,
  ]);
  const ctx = { blueUsed: true, greenUsed: true };
  // rng() = 0 → picks the only strongest candidate sequence: extra 1 landing, picks candidate 0 (reel 0,row 0).
  const out = applySkullEvents(grid, ctx, () => 0);
  const ww2 = out.events.find((e) => e.type === 'ww2');
  assert.ok(ww2);
  assert.equal(ww2.positions.length, 1);
  assert.deepEqual(ww2.positions[0], { reel: 0, row: 0 });
  assert.equal(grid[0][0].id, 'WW2');
  assert.equal(out.collected, 0);

  // Now place the Skull Wild so the deterministic pick covers the golden ×10 cell.
  const grid2 = makeGrid([
    ['A', 'K', 'Q', 'J', 'A'],
    ['Q', 'A', 'K', 'J', 'Q'],
    ['J', 'Q', 'A', 'K', 'J'],
  ]);
  // Candidates are scanned reel by reel, top to bottom. With the WW2 at (0,0) the golden ×10 cell at
  // (1,1) is candidate index 3, so an rng of 0.25 selects it after the extra-count roll of 0.
  grid2[0][0] = cell('WW2');
  grid2[1][1] = cell('K', true, 10);
  let calls = 0;
  const seqRng = () => { calls += 1; return calls === 2 ? 0.25 : 0; };
  const out2 = applySkullEvents(grid2, { blueUsed: true, greenUsed: true }, seqRng);
  const ev2 = out2.events.find((e) => e.type === 'ww2');
  assert.ok(ev2);
  assert.equal(out2.collected, 10);
  assert.equal(ev2.collects[0].mult, 10);
  assert.equal(grid2[1][1].id, 'WW2');
  assert.equal(grid2[1][1].golden, false);
});

test('rollGrid produces 5×3 grids and golden frames only on reels 2–4', () => {
  const rng = rngFromSeed(777);
  for (let i = 0; i < 400; i += 1) {
    const grid = rollGrid(rng, 0.4);
    assert.equal(grid.length, 5);
    for (let r = 0; r < 5; r += 1) {
      assert.equal(grid[r].length, 3);
      for (const c of grid[r]) {
        assert.ok(['M1', 'M2', 'M3', 'M4', 'M5', 'A', 'K', 'Q', 'J', 'WW', 'WW2', 'C1'].includes(c.id));
        if (c.golden) {
          assert.ok(r >= 1 && r <= 3, 'golden only on reels 2–4');
          assert.ok(MULTIPLIER_TIERS.includes(c.mult));
          assert.ok(!['WW', 'WW2', 'C1'].includes(c.id));
        } else {
          assert.equal(c.mult, 0);
        }
      }
    }
    if (grid[0].some((c) => c.id === 'WW' || c.id === 'WW2')) assert.fail('reel 1 cannot hold wilds');
  }
  // Sanity on constants
  assert.ok(GOLDEN_FRAME_CHANCE > 0 && GOLDEN_FRAME_CHANCE < FREE_GOLDEN_FRAME_CHANCE);
  assert.ok(randomMultiplier(rng) >= 2);
});

test('resolveSpin base trace is internally consistent (multiplier, cascades, steps)', () => {
  const rng = rngFromSeed(4242);
  let shownCascade = false;
  for (let i = 0; i < 250; i += 1) {
    const res = resolveSpin({ mode: 'base', rng });
    assert.equal(res.landingGrid.length, 5);
    assert.equal(res.finalGrid.length, 5);
    assert.equal(res.steps.length, res.cascades);
    if (res.steps.length > 1) shownCascade = true;
    let sum = 0;
    let collected = res.introCollected;
    for (const step of res.steps) {
      sum += step.winUnits;
      collected += step.goldenSum + (step.postCollected || 0);
      assert.ok(step.wins.length > 0);
      assert.ok(step.wonPositions.length > 0);
      if (step.goldenCollect.length > 0) {
        assert.ok(step.goldenSum > 0);
        for (const gc of step.goldenCollect) assert.ok(MULTIPLIER_TIERS.includes(gc.mult));
      }
      // Golden winning cells never get cleared directly.
      for (const t of step.transformPositions) {
        assert.ok(step.goldenCollect.some((gc) => gc.reel === t.reel && gc.row === t.row));
      }
    }
    assert.equal(res.totalBaseUnits, sum);
    assert.equal(res.collectedMultiplier, collected);
    assert.equal(res.multiplier, Math.max(1, collected));
    assert.equal(res.rawWinUnits, res.totalBaseUnits * res.multiplier);
    assert.equal(res.winUnits, Math.min(res.rawWinUnits, MAX_WIN_UNITS));
    assert.equal(res.hasWin, res.winUnits > 0);
    assert.equal(res.freeMultStart, 0);
    assert.equal(res.freeMultEnd, 0);
  }
  assert.ok(shownCascade, 'expected at least one cascading win in 250 seeded spins');
});

test('free-mode trace: multiplier carries in, collected multipliers add, and results are capped', () => {
  const rng = rngFromSeed(9091);
  let wins = 0;
  for (let i = 0; i < 400; i += 1) {
    const start = 7;
    const res = resolveSpin({ mode: 'free', rng, freeMultStart: start, remainingCapUnits: MAX_WIN_UNITS - 1000 });
    assert.equal(res.freeMultStart, start);
    assert.equal(res.freeMultEnd, start + res.collectedMultiplier);
    assert.equal(res.multiplier, Math.max(1, start + res.collectedMultiplier));
    assert.equal(res.rawWinUnits, res.totalBaseUnits * res.multiplier);
    assert.equal(res.winUnits, Math.min(res.rawWinUnits, MAX_WIN_UNITS - 1000));
    if (res.winUnits > 0) {
      wins += 1;
      assert.equal(res.hasWin, true);
    }
  }
  assert.ok(wins > 50, 'free spins should win frequently');
});

test('max-win cap clamps payouts and flags annotations', () => {
  // Search for a natural spin whose raw win exceeds a tiny artificial cap.
  const rng = rngFromSeed(1337);
  let capped = null;
  for (let i = 0; i < 4000 && !capped; i += 1) {
    const probe = resolveSpin({ mode: 'base', rng, remainingCapUnits: 1 });
    if (probe.rawWinUnits > 1) {
      assert.equal(probe.capped, true);
      assert.equal(probe.winUnits, 1);
      assert.equal(probe.maxWinReached, true);
      capped = probe;
    }
  }
  assert.ok(capped, 'expected a winning spin in 4000 seeds');
  assert.equal(MAX_WIN_UNITS, MAX_WIN_MULTIPLIER * PAYLINE_COUNT);
  assert.equal(BUY_FEATURE_MULTIPLIER, 75);
});

test('three or more scatters award free spins with +2 for extra scatters', () => {
  const rng = rngFromSeed(1083);
  let found = 0;
  for (let i = 0; i < 6000 && found < 3; i += 1) {
    const res = resolveSpin({ mode: 'base', rng });
    if (res.freeSpinsAwarded > 0) {
      found += 1;
      assert.ok(res.scatterCount >= 3);
      const expected = Math.min(FREE_SPINS_MAX, FREE_SPINS_BASE + 2 * (res.scatterCount - 3));
      assert.equal(res.freeSpinsAwarded, expected);
      assert.ok(res.freeSpinsAwarded >= 15 && res.freeSpinsAwarded <= 50);
    }
  }
  assert.ok(found >= 1, 'expected to observe at least one natural scatter trigger');
});
