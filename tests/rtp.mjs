// RTP / feature frequency simulator (not shipped to the browser).
import { resolveSpin, MAX_WIN_UNITS } from '../js/engine.js';
import { PAYLINE_COUNT } from '../js/paylines.js';

const SPINS = Number(process.argv[2] || 30000);
const BET = 1; // total bet in credits
const LINE_BET = BET / PAYLINE_COUNT;

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rng = seededRandom(1083);

let baseStake = 0;
let baseReturn = 0;
let featureCount = 0;
let freeSpinsPlayed = 0;
let baseHits = 0;
let maxCascade = 0;
let totalCascades = 0;
let goldenCount = 0;
let scatterCountSum = 0;
let maxWinCount = 0;
let tiers = { zero: 0, small: 0, medium: 0, big: 0, huge: 0 };

for (let i = 0; i < SPINS; i += 1) {
  baseStake += BET;
  const base = resolveSpin({ mode: 'base', rng, remainingCapUnits: MAX_WIN_UNITS });
  let winUnits = base.winUnits;
  let capLeft = MAX_WIN_UNITS - winUnits;
  totalCascades += base.cascades;
  maxCascade = Math.max(maxCascade, base.cascades);
  goldenCount += base.steps.reduce((a, s) => a + s.goldenCollect.length, 0);
  scatterCountSum += base.scatterCount;
  if (base.hasWin) baseHits += 1;

  if (base.freeSpinsAwarded > 0 && !base.maxWinReached) {
    featureCount += 1;
    let left = base.freeSpinsAwarded;
    let freeMult = 0;
    let played = 0;
    let freeWin = 0;
    while (left > 0 && capLeft > 0 && played < 400) {
      left -= 1;
      played += 1;
      freeSpinsPlayed += 1;
      const fr = resolveSpin({ mode: 'free', rng, freeMultStart: freeMult, remainingCapUnits: capLeft });
      winUnits += fr.winUnits;
      capLeft -= fr.winUnits;
      freeWin += fr.winUnits;
      freeMult = fr.freeMultEnd;
      if (fr.freeSpinsAwarded > 0) left = Math.min(50, left + fr.freeSpinsAwarded);
    }
    if (capLeft <= 0) maxWinCount += 1;
  }

  const credits = winUnits * LINE_BET;
  baseReturn += credits;
  const x = credits / BET;
  if (x === 0) tiers.zero += 1;
  else if (x < 2) tiers.small += 1;
  else if (x < 10) tiers.medium += 1;
  else if (x < 50) tiers.big += 1;
  else tiers.huge += 1;
}

const rtp = (baseReturn / baseStake) * 100;
console.log(`spins=${SPINS}  RTP=${rtp.toFixed(2)}%  hits=${((baseHits / SPINS) * 100).toFixed(1)}%  feature=1/${(SPINS / Math.max(1, featureCount)).toFixed(0)} (${featureCount})  freeSpins=${freeSpinsPlayed}`);
console.log(`avgCascades=${(totalCascades / SPINS).toFixed(2)}  maxCascade=${maxCascade}  goldenCells=${goldenCount}  avgScatter=${(scatterCountSum / SPINS).toFixed(3)}  maxWinCount=${maxWinCount}`);
console.log('payout tiers:', Object.fromEntries(Object.entries(tiers).map(([k, v]) => [k, `${((v / SPINS) * 100).toFixed(2)}%`])));

// Buy feature RTP: pay 75x total bet, receive a 15-spin free game session.
const BUY_SPINS = Math.max(5000, Math.floor(SPINS / 4));
let buyCost = 0;
let buyReturn = 0;
for (let i = 0; i < BUY_SPINS; i += 1) {
  buyCost += 75 * BET;
  let capLeft = MAX_WIN_UNITS;
  let left = 15;
  let freeMult = 0;
  let winUnits = 0;
  let played = 0;
  while (left > 0 && capLeft > 0 && played < 400) {
    left -= 1;
    played += 1;
    const fr = resolveSpin({ mode: 'free', rng, freeMultStart: freeMult, remainingCapUnits: capLeft });
    winUnits += fr.winUnits;
    capLeft -= fr.winUnits;
    freeMult = fr.freeMultEnd;
    if (fr.freeSpinsAwarded > 0) left = Math.min(50, left + fr.freeSpinsAwarded);
  }
  buyReturn += winUnits * LINE_BET;
}
console.log(`buyFeature RTP=${((buyReturn / buyCost) * 100).toFixed(2)}%  avgReturn=${(buyReturn / BUY_SPINS / BET).toFixed(1)}x  (cost 75x)`);
