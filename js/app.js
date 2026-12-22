// Bone Bone Fiesta — fan-made playable clone: UI controller, presentation and audio wiring.
// Pure ES module, no build step, no external runtime dependencies.

import {
  PAYLINES, PAYTABLE_ROWS, PAYLINE_COUNT, MAX_WIN_MULTIPLIER, BUY_FEATURE_MULTIPLIER,
  BET_STEPS, DEFAULT_BET, START_BALANCE, FREE_SPINS_BASE, FREE_SPINS_MAX,
  PAYING_SYMBOLS,
} from './paylines.js';
import { resolveSpin, MAX_WIN_UNITS } from './engine.js';
import { SYMBOL_META, SYMBOL_LABELS, symbolSVG } from './symbols.js';
import { audio } from './audio.js';

const STORAGE_KEY = 'bbf-clone-v1';
const REELS = 5;
const ROWS = 3;
const CELL_W = 84;
const CELL_H = 106;
const STRIP_TRAVEL = 13; // filler cells per reel while spinning

const SPEED_ORDER = ['normal', 'quick', 'turbo'];
const SPEED_FACTORS = { normal: 1, quick: 0.55, turbo: 0.3 };
const SPEED_LABELS = { normal: 'Normal', quick: 'Quick', turbo: 'Turbo' };
const SPEED_HINTS = {
  normal: 'Speed: Normal',
  quick: 'Speed: Quick — snappier spins',
  turbo: 'Speed: Turbo — fastest action',
};
const TIER_LIST = [
  { name: 'SUPER WIN', min: 30, kicker: '¡ESPECTACULAR!' },
  { name: 'MEGA WIN', min: 60, kicker: '¡INCREÍBLE!' },
  { name: 'BIG WIN', min: 15, kicker: '¡QUÉ BUENO!' },
];
const FILLER_IDS = ['M1', 'M2', 'M3', 'M4', 'M5', 'A', 'K', 'Q', 'J', 'A', 'K', 'Q', 'J', 'WW', 'M5', 'M4', 'M3', 'C1'];
const CONFETTI_COLORS = ['#ff3d8f', '#ffd45a', '#2fd7cb', '#ff9a1f', '#9a6bff', '#fff3c4', '#ff6b5e'];
const DEFAULT_INFO = '20 PAYLINES • CASCADES • GOLDEN FRAMES • SKULL WILD';
const AUTO_OPTIONS = [10, 25, 50, 75, 100];

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const state = {
  balance: START_BALANCE,
  bet: DEFAULT_BET,
  betIndex: BET_STEPS.indexOf(DEFAULT_BET),
  speed: 'normal',
  sfx: true,
  music: true,
  entered: false,
  busy: false,
  free: null,            // { spinsLeft, spinsTotal, mult, winUnits, spinsPlayed, retriggers, retriggerSpins, bought }
  autoplay: { remaining: 0, total: 0 },
  autoTimer: null,
  sessionWinUnits: 0,    // max-win cap tracking for the whole paid round (base spin + free games)
  grid: null,            // currently displayed grid
  ctx: null,             // fast-forward context of the active presentation
  winMoney: 0,
  modal: null,
  overlayDismiss: null,
  scale: 1,
  toastTimer: null,
  autoChoice: 25,
  lastRoundWin: 0,
};

let refs = {};

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function fmtMoney(value) {
  const v = Math.abs(value) < 0.005 ? 0 : value;
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtMult(value) {
  if (!Number.isFinite(value)) return '1';
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function fmtMultiple(value) {
  if (value >= MAX_WIN_MULTIPLIER - 1e-9) return `${MAX_WIN_MULTIPLIER.toLocaleString('en-US')}×`;
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded.toLocaleString('en-US')}×` : `${rounded.toFixed(1)}×`;
}

function lineBet() {
  return state.bet / PAYLINE_COUNT;
}

function buyCost() {
  return round2(state.bet * BUY_FEATURE_MULTIPLIER);
}

function getTier(multiple) {
  if (multiple >= MAX_WIN_MULTIPLIER - 1e-9) return { name: 'MAX WIN', kicker: '¡LA FIESTA MÁXIMA!', max: true };
  for (const tier of TIER_LIST) if (multiple >= tier.min) return tier;
  return null;
}

function speedFactor() {
  const base = SPEED_FACTORS[state.speed] || 1;
  return state.free ? base * 0.85 : base;
}

function makeCtx() {
  const ctx = {
    fast: false,
    timers: new Set(),
    resolvers: new Set(),
    wait(ms) {
      return new Promise((resolve) => {
        if (ctx.fast || ms <= 0) { resolve(); return; }
        const done = () => {
          ctx.timers.delete(timer);
          ctx.resolvers.delete(done);
          resolve();
        };
        const timer = setTimeout(done, ms);
        ctx.timers.add(timer);
        ctx.resolvers.add(done);
      });
    },
    fastForward() {
      if (ctx.fast) return;
      ctx.fast = true;
      for (const timer of ctx.timers) clearTimeout(timer);
      ctx.timers.clear();
      const pending = Array.from(ctx.resolvers);
      ctx.resolvers.clear();
      pending.forEach((fn) => fn());
    },
  };
  return ctx;
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      balance: round2(state.balance),
      bet: state.bet,
      speed: state.speed,
      sfx: state.sfx,
      music: state.music,
    }));
  } catch (err) { /* storage may be unavailable (private mode) */ }
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.balance === 'number' && Number.isFinite(data.balance) && data.balance >= 0) {
      state.balance = round2(data.balance);
    }
    if (typeof data.bet === 'number' && BET_STEPS.includes(data.bet)) {
      state.bet = data.bet;
      state.betIndex = BET_STEPS.indexOf(data.bet);
    }
    if (SPEED_ORDER.includes(data.speed)) state.speed = data.speed;
    if (typeof data.sfx === 'boolean') state.sfx = data.sfx;
    if (typeof data.music === 'boolean') state.music = data.music;
  } catch (err) { /* ignore corrupt storage */ }
}

// ---------------------------------------------------------------------------
// Toasts / live region
// ---------------------------------------------------------------------------

function toast(message, ms = 2400) {
  const node = refs.toast;
  if (!node) return;
  clearTimeout(state.toastTimer);
  node.textContent = message;
  node.classList.add('show');
  state.toastTimer = setTimeout(() => node.classList.remove('show'), ms);
}

function announce(message) {
  if (refs.srLive) refs.srLive.textContent = message;
}

// ---------------------------------------------------------------------------
// Stage scaling
// ---------------------------------------------------------------------------

function fitStage() {
  const vw = window.innerWidth || 450;
  const vh = window.innerHeight || 800;
  const raw = Math.min(vw / 450, vh / 800);
  const scale = Math.min(raw * (raw < 1 ? 1 : 0.96), 1.3);
  state.scale = scale;
  document.documentElement.style.setProperty('--stage-scale', String(scale));
  document.documentElement.classList.toggle('is-scaled', raw < 0.999);
}

function stagePoint(clientX, clientY) {
  const rect = refs.app.getBoundingClientRect();
  const s = state.scale || 1;
  return { x: (clientX - rect.left) / s, y: (clientY - rect.top) / s };
}

// ---------------------------------------------------------------------------
// Petals (ambient foreground)
// ---------------------------------------------------------------------------

function initPetals() {
  const host = refs.petals;
  if (!host) return;
  const colors = ['#ff9d1f', '#ff5d8f', '#ffc23d', '#ff7a3d', '#ff6b9e', '#ffe27a'];
  for (let i = 0; i < 16; i += 1) {
    const petal = document.createElement('span');
    petal.className = 'petal';
    const size = 6 + Math.random() * 6;
    petal.style.left = `${Math.random() * 100}%`;
    petal.style.width = `${size}px`;
    petal.style.height = `${size * 0.58}px`;
    petal.style.background = colors[i % colors.length];
    petal.style.animationDuration = `${10 + Math.random() * 10}s`;
    petal.style.animationDelay = `${-Math.random() * 18}s`;
    petal.style.setProperty('--dx', `${(Math.random() * 2 - 1) * 90}px`);
    petal.style.setProperty('--rot', `${300 + Math.random() * 420}deg`);
    host.appendChild(petal);
  }
}

// ---------------------------------------------------------------------------
// Help / paytable / paylines / autoplay content builders
// ---------------------------------------------------------------------------

function miniBadge(id, extra = '') {
  const meta = SYMBOL_META[id] || SYMBOL_META.M5;
  return `<div class="symbol-tile sym-${id} theme-${meta.theme} ${extra}" data-symbol="${id}">
    <div class="tile-pattern"></div><div class="tile-icon">${symbolSVG(id)}</div>
  </div>`;
}

function buildHelpContent() {
  const how = $('#howPanel');
  const paytable = $('#paytablePanel');
  const paylines = $('#paylinesPanel');
  if (!how || !paytable || !paylines) return;

  how.innerHTML = `
    <p class="help-intro">It's the <strong>Día de los Muertos fiesta</strong>! Spin 5 reels across 20 fixed paylines, pop the winning symbols and let the cascades refill the grid for more chances to win. Every wild is a decorated calavera with a fiery attitude.</p>
    <div class="help-cards">
      <div class="help-card">
        <div class="hc-icon hc-gold">${symbolSVG('M5')}</div>
        <div><h4>GOLDEN FRAMES</h4><p>On reels 2, 3 and 4 some symbols land inside a glowing golden frame with a multiplier badge (×2 up to ×1000). When that symbol is part of a win, the multiplier is <b>collected</b> and its frame becomes a <b>Wild</b> for the next cascade.</p></div>
      </div>
      <div class="help-card">
        <div class="hc-icon hc-blue">${symbolSVG('WW2')}</div>
        <div><h4>SKULL WILD &amp; BLUE SKULL</h4><p><b>WW</b> substitutes for every paying symbol (never for Scatter). The <b>Blue Skull</b> can appear at random and upgrade one WW into a <b>Skull Wild (WW2)</b>. A Skull Wild then scatters extra copies of itself onto the reels.</p></div>
      </div>
      <div class="help-card">
        <div class="hc-icon hc-green">${symbolSVG('M5')}</div>
        <div><h4>GREEN SKULL</h4><p>The <b>Green Skull</b> randomly upgrades one or two golden-frame multipliers on the grid by one to three tiers — turning a ×3 into a ×5, ×10 or more.</p></div>
      </div>
      <div class="help-card">
        <div class="hc-icon">${symbolSVG('C1')}</div>
        <div><h4>SCATTER &amp; FREE GAMES</h4><p>Land <b>3 or more Scatters</b> anywhere to win <b>15 free spins</b> (+2 for every extra Scatter). Free games can be retriggered and the multiplier you build carries over for the whole bonus.</p></div>
      </div>
      <div class="help-card">
        <div class="hc-icon">${symbolSVG('M2')}</div>
        <div><h4>CASCADING REELS</h4><p>Winning symbols pop and disappear, and new symbols drop in from above. If the new grid wins again, the cascade continues — with golden multipliers stacking higher and higher.</p></div>
      </div>
    </div>
    <h3 class="help-sub">HOW A SPIN PLAYS OUT</h3>
    <ol class="help-list">
      <li>Choose your <b>total bet</b> with − / +. All 20 paylines are always active; the paytable shows line-bet multiples (1 line bet = total bet ÷ 20).</li>
      <li>Wins pay from the <b>leftmost reel</b> for 3, 4 or 5 matching symbols on a payline. Wilds substitute for all paying symbols.</li>
      <li>Winning symbols pop and are replaced; golden-frame winners pay their multiplier and become Wilds instead of disappearing.</li>
      <li>In <b>Free Games</b>, every golden multiplier you collect is added to your free-game multiplier. Scatters retrigger more free spins.</li>
      <li>Winnings are capped at <b>10,000× total bet</b> per paid round. <b>Buy Free Game</b> lets you jump straight into 15 free spins for 75× the current bet.</li>
    </ol>
    <h3 class="help-sub">CONTROLS</h3>
    <ul class="help-list">
      <li><b>SPIN</b> starts a spin; while the reels or a bonus are running it shows a stop icon and <b>fast-forwards</b> the presentation.</li>
      <li><b>Auto</b> runs 10–100 paid spins automatically (free games always play out in full). <b>Speed</b> switches Normal / Quick / Turbo.</li>
      <li><b>Space / Enter</b> spins, <b>Esc</b> closes dialogs, <b>↑ / ↓</b> change the bet.</li>
    </ul>
    <p class="help-note">Fan-made play-money demo. Not affiliated with, endorsed by or connected to Yellow Bat or the original game. All code, vector art, backgrounds and sounds in this clone are original and created for educational and entertainment purposes. No real money can be won or lost.</p>
  `;

  let pt = `<div class="pt-head"><span>Symbol</span><span>Name</span><span>×3</span><span>×4</span><span>×5</span></div>`;
  for (const row of PAYTABLE_ROWS) {
    const name = SYMBOL_LABELS[row.id] || row.id;
    const sub = row.id.startsWith('M') ? `${row.id} · line bet pays` : `${row.label.split(' · ')[0]} · royal`;
    pt += `<div class="pt-row">
      ${miniBadge(row.id, 'tile-mini')}
      <div class="pt-name">${name}<small>${sub}</small></div>
      ${row.pays.map((p) => `<div class="pt-pay">${p.toLocaleString('en-US')}</div>`).join('')}
    </div>`;
  }
  pt += `
    <p class="pt-note">Payouts are shown as multiples of the <b>line bet</b> (total bet ÷ 20). All 20 paylines pay from left to right; only the longest winning run on each line is paid. Wild-only lines do not pay.</p>
    <h3 class="help-sub">SPECIAL SYMBOLS</h3>
    <div class="pt-section">
      <div class="pt-card">${miniBadge('WW')}<div><h4>WILD (WW)</h4><p>Substitutes for every paying symbol. Golden-frame winners on reels 2–4 turn into Wilds.</p></div></div>
      <div class="pt-card">${miniBadge('WW2')}<div><h4>SKULL WILD (WW2)</h4><p>A super wild created by the Blue Skull. It scatters more Skull Wilds onto the reels.</p></div></div>
      <div class="pt-card">${miniBadge('C1')}<div><h4>SCATTER (C1)</h4><p>Pays nothing itself. 3, 4 or 5 Scatters award 15, 17 or 19 free spins (+2 each).</p></div></div>
      <div class="pt-card">${miniBadge('M5')}<div><h4>GOLDEN FRAME</h4><p>Collect ×2–×1000 when its symbol wins. In free games every collected multiplier sticks.</p></div></div>
      <div class="pt-card"><div class="hc-icon hc-blue">${symbolSVG('WW2')}</div><div><h4>BLUE SKULL</h4><p>Randomly upgrades a WW into a Skull Wild once per spin.</p></div></div>
      <div class="pt-card"><div class="hc-icon hc-green">${symbolSVG('M5')}</div><div><h4>GREEN SKULL</h4><p>Randomly upgrades 1–2 golden multipliers by 1–3 tiers, once per spin.</p></div></div>
    </div>
    <p class="pt-note">Buy Free Game costs 75× the total bet and awards 15 free spins. Free spins are played at the bet active at the time of purchase. Max win: 10,000× total bet per paid round.</p>
  `;
  paytable.innerHTML = pt;

  let pl = `<p class="pl-hint">All 20 paylines are always active. Wins pay from the leftmost reel when 3, 4 or 5 matching symbols (with Wilds substituting) land on a line.</p><div class="pl-grid-wrap">`;
  PAYLINES.forEach((rows, idx) => {
    let cells = '';
    for (let row = 0; row < ROWS; row += 1) {
      for (let reel = 0; reel < REELS; reel += 1) {
        cells += `<span class="pl-cell${rows[reel] === row ? ' on' : ''}"></span>`;
      }
    }
    pl += `<div class="pl-card"><div class="pl-num">${idx + 1}</div><div class="pl-grid">${cells}</div></div>`;
  });
  pl += '</div>';
  paylines.innerHTML = pl;

  // Autoplay options
  const opts = $('#autoOptions');
  if (opts) {
    opts.innerHTML = AUTO_OPTIONS.map((n) => `<button type="button" class="auto-opt" data-spins="${n}"><strong>${n}</strong><small>spins</small></button>`).join('');
    opts.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.auto-opt');
      if (!btn) return;
      state.autoChoice = Number(btn.dataset.spins) || 25;
      updateAutoModal();
      audio.sfx('clickSoft');
    });
  }
}

function updateAutoModal() {
  $$('#autoOptions .auto-opt').forEach((btn) => {
    btn.classList.toggle('is-selected', Number(btn.dataset.spins) === state.autoChoice);
  });
  const active = state.autoplay.remaining > 0;
  const note = $('#autoNote');
  const startBtn = $('#autoStartBtn');
  const stopBtn = $('#autoStopBtn');
  if (active) {
    if (note) note.textContent = `Autoplay is running — ${state.autoplay.remaining} of ${state.autoplay.total} paid spins remaining. Free games always finish in full.`;
    if (startBtn) startBtn.textContent = `RESTART WITH ${state.autoChoice} SPINS`;
    if (stopBtn) stopBtn.hidden = false;
  } else {
    if (note) note.textContent = 'Autoplay stops automatically if the demo balance runs out or the 10,000× max win is reached. You can stop it at any time.';
    if (startBtn) startBtn.textContent = 'START AUTOPLAY';
    if (stopBtn) stopBtn.hidden = true;
  }
}

// ---------------------------------------------------------------------------
// Reel rendering
// ---------------------------------------------------------------------------

function tileHTML(cell, tileClass = '') {
  const meta = SYMBOL_META[cell.id] || SYMBOL_META.M5;
  const golden = !!cell.golden;
  const longCls = cell.mult >= 100 ? ' is-long' : '';
  return `<div class="symbol-tile sym-${cell.id} theme-${meta.theme}${golden ? ' is-golden' : ''}${tileClass ? ` ${tileClass}` : ''}" data-symbol="${cell.id}">
    <div class="tile-pattern"></div>
    <div class="tile-icon">${symbolSVG(cell.id)}</div>
    ${golden ? '<div class="gold-frame"></div>' : ''}
    ${golden && cell.mult ? `<div class="mult-badge${longCls}">×${fmtMult(cell.mult)}</div>` : ''}
  </div>`;
}

function cellMarkup(cell, reel, row, cellClass = '', dropDelay = 0, tileClass = '') {
  const style = dropDelay ? ` style="--drop-delay:${dropDelay}ms"` : '';
  return `<div class="cell${cellClass ? ` ${cellClass}` : ''}" data-reel="${reel}" data-row="${row}" data-uid="${cell.uid}"${style}>${tileHTML(cell, tileClass)}</div>`;
}

function cellNode(reel, row) {
  return $(`#reels .cell[data-reel="${reel}"][data-row="${row}"]`);
}

function eventPositionSets(events) {
  const flash = new Set();
  const upgrade = new Set();
  for (const ev of events || []) {
    if (!ev || !ev.positions) continue;
    if (ev.type === 'green') {
      for (const p of ev.positions) { flash.add(`${p.reel}:${p.row}`); upgrade.add(`${p.reel}:${p.row}`); }
    } else if (ev.type === 'blue' || ev.type === 'ww2') {
      for (const p of ev.positions) flash.add(`${p.reel}:${p.row}`);
    }
  }
  return { flash, upgrade };
}

/**
 * Render a full 5×3 grid. When `animate` and `oldGrid` are supplied, new cells
 * drop in from above and golden→Wild transformations play a morph pop.
 */
function renderGrid(grid, { oldGrid = null, events = [], animate = false, tileExtras = new Map() } = {}) {
  const reelsEl = refs.reels;
  const { flash, upgrade } = eventPositionSets(events);
  for (let r = 0; r < REELS; r += 1) {
    const reel = reelsEl.children[r];
    reel.classList.remove('is-spinning', 'is-stopping');
    let html = '<div class="reel-strip">';
    for (let row = 0; row < ROWS; row += 1) {
      const cell = grid[r][row];
      const key = `${r}:${row}`;
      let cls = '';
      let tileCls = tileExtras.get(key) || '';
      let delay = 0;
      if (animate && oldGrid) {
        const old = oldGrid[r][row];
        const same = old && old.uid === cell.uid;
        if (!same) {
          const isMorph = old && old.golden && (cell.id === 'WW' || cell.id === 'WW2') && !cell.golden;
          if (isMorph) { cls = ' is-morph'; tileCls += ' is-morphed'; }
          else { cls = ' is-dropping'; delay = Math.round(row * 32 + r * 14); }
        }
      }
      if (flash.has(key)) { cls += ' is-flash'; tileCls += ' is-flashing'; }
      if (upgrade.has(key)) tileCls += ' is-upgraded';
      html += cellMarkup(cell, r, row, cls.trim(), delay, tileCls.trim());
    }
    html += '</div>';
    reel.innerHTML = html;
  }
  state.grid = grid;
}

function spinFillerCells() {
  const cells = [];
  let uid = 0;
  for (let i = 0; i < STRIP_TRAVEL; i += 1) {
    const row = [];
    for (let r = 0; r < REELS; r += 1) {
      uid -= 1;
      const id = FILLER_IDS[Math.floor(Math.random() * FILLER_IDS.length)];
      row.push({ uid: `f${uid}`, id, golden: false, mult: 0 });
    }
    cells.push(row);
  }
  return cells;
}

async function spinReelsTo(targetGrid, ctx) {
  const f = speedFactor();
  const dur = Math.max(300, 860 * f);
  const stagger = Math.max(45, 112 * f);
  const reelsEl = refs.reels;
  const fillers = spinFillerCells();
  const strips = [];

  for (let r = 0; r < REELS; r += 1) {
    const reel = reelsEl.children[r];
    reel.classList.remove('is-stopping');
    reel.classList.add('is-spinning');
    const strip = document.createElement('div');
    strip.className = 'reel-strip';
    let html = '';
    for (let row = 0; row < ROWS; row += 1) html += cellMarkup(targetGrid[r][row], r, row);
    for (let i = 0; i < STRIP_TRAVEL; i += 1) html += cellMarkup(fillers[i][r], r, -1);
    strip.innerHTML = html;
    strip.style.transition = 'none';
    strip.style.transform = `translate3d(0, ${-STRIP_TRAVEL * CELL_H}px, 0)`;
    reel.replaceChildren(strip);
    strips.push(strip);
  }
  // Force a single layout pass so the start position is committed before transitioning.
  void strips[0].offsetWidth;
  strips.forEach((strip) => {
    strip.style.transition = `transform ${Math.round(dur)}ms cubic-bezier(0.22, 0.62, 0.24, 1)`;
    strip.style.transform = 'translate3d(0, 0, 0)';
  });
  audio.sfx('spinStart', { duration: dur / 1000 });

  await Promise.all(Array.from(reelsEl.children).map(async (reel, r) => {
    await ctx.wait(Math.round(dur + r * stagger + 18));
    reel.classList.remove('is-spinning');
    const clean = document.createElement('div');
    clean.className = 'reel-strip';
    let html = '';
    for (let row = 0; row < ROWS; row += 1) html += cellMarkup(targetGrid[r][row], r, row);
    clean.innerHTML = html;
    reel.replaceChildren(clean);
    if (!ctx.fast) {
      reel.classList.add('is-stopping');
      setTimeout(() => reel.classList.remove('is-stopping'), 240);
    }
    audio.sfx('reelStop', { index: r });
  }));
  state.grid = targetGrid;
}

// ---------------------------------------------------------------------------
// Win / FX layer helpers
// ---------------------------------------------------------------------------

function clearWins() {
  $$('#reels .cell').forEach((cell) => {
    cell.classList.remove('is-win', 'is-win-2', 'is-dim', 'is-clearing', 'is-flash', 'is-morph', 'is-dropping');
    cell.style.transform = '';
    cell.style.transition = '';
  });
  if (refs.fxLayer) refs.fxLayer.innerHTML = '';
  if (refs.lineLayer) refs.lineLayer.innerHTML = '';
}

function clearFxOnly() {
  // Remove win glow, paylines and dimming but keep the grid intact.
  $$('#reels .cell').forEach((cell) => cell.classList.remove('is-win', 'is-win-2', 'is-dim'));
  if (refs.fxLayer) refs.fxLayer.innerHTML = '';
  if (refs.lineLayer) refs.lineLayer.innerHTML = '';
}

function showTicker(main, sub = '', cls = '') {
  const node = refs.ticker;
  if (!node) return;
  node.classList.remove('show');
  // Force the entrance transition to restart even when called twice in a row.
  void node.offsetWidth;
  const big = cls.includes('is-big') || String(main).length >= 9;
  node.className = `win-ticker show${cls ? ` ${cls}` : ''}${big && !cls.includes('is-multi') ? ' is-big' : ''}`;
  node.innerHTML = `${main}${sub ? `<small>${sub}</small>` : ''}`;
}

function hideTicker() {
  if (refs.ticker) refs.ticker.classList.remove('show');
}

function showCallout(text, variant = '') {
  const node = refs.skullCallout;
  if (!node) return;
  node.className = `skull-callout${variant ? ` type-${variant}` : ''}`;
  node.textContent = text;
  void node.offsetWidth;
  node.classList.add('show');
}

function hideCallout() {
  if (refs.skullCallout) refs.skullCallout.classList.remove('show');
}

function showMultBurst(value, label = 'GOLDEN MULTIPLIER', sub = '') {
  const node = refs.multBurst;
  if (!node) return;
  if (refs.multBurstValue) refs.multBurstValue.textContent = value;
  if (refs.multBurstLabel) refs.multBurstLabel.textContent = label;
  if (refs.multBurstSub) refs.multBurstSub.textContent = sub;
  node.classList.remove('show');
  void node.offsetWidth;
  node.classList.add('show');
}

function hideMultBurst() {
  if (refs.multBurst) refs.multBurst.classList.remove('show');
}

function spawnSparks(positions, perCell = 4) {
  const fx = refs.fxLayer;
  if (!fx) return;
  for (const p of positions) {
    for (let i = 0; i < perCell; i += 1) {
      const spark = document.createElement('span');
      spark.className = 'fx-spark';
      spark.style.left = `${p.reel * CELL_W + 12 + Math.random() * (CELL_W - 24)}px`;
      spark.style.top = `${p.row * CELL_H + 16 + Math.random() * (CELL_H - 32)}px`;
      spark.style.setProperty('--sx', `${(Math.random() * 2 - 1) * 42}px`);
      spark.style.setProperty('--sy', `${-18 - Math.random() * 44}px`);
      spark.style.setProperty('--sd', `${0.5 + Math.random() * 0.4}s`);
      spark.style.background = i % 2 ? '#fff4c2' : '#ffd45a';
      fx.appendChild(spark);
      setTimeout(() => spark.remove(), 1000);
    }
  }
}

/**
 * Highlight the winning cells of one cascade, draw up to three paylines and
 * show the cascade win ticker.
 */
function showWins(step, multAtStep, mode) {
  const fx = refs.fxLayer;
  const lineLayer = refs.lineLayer;
  clearWins();
  const winSet = new Set(step.wonPositions.map((p) => `${p.reel}:${p.row}`));
  $$('#reels .cell').forEach((cell) => {
    const key = `${cell.dataset.reel}:${cell.dataset.row}`;
    if (winSet.has(key)) cell.classList.add(step.wins.length > 1 ? 'is-win' : 'is-win');
    else cell.classList.add('is-dim');
  });
  if (fx) {
    for (const p of step.wonPositions) {
      const glow = document.createElement('div');
      glow.className = 'fx-cell-glow';
      glow.style.left = `${p.reel * CELL_W}px`;
      glow.style.top = `${p.row * CELL_H}px`;
      fx.appendChild(glow);
    }
  }
  if (lineLayer) {
    const ns = 'http://www.w3.org/2000/svg';
    const top = [...step.wins].sort((a, b) => b.payout - a.payout).slice(0, 3);
    top.forEach((win, idx) => {
      const pts = win.positions.map((p) => `${p.reel * CELL_W + CELL_W / 2},${p.row * CELL_H + CELL_H / 2}`).join(' ');
      const glow = document.createElementNS(ns, 'polyline');
      glow.setAttribute('points', pts);
      glow.setAttribute('class', 'line-glow');
      glow.style.opacity = String(0.55 - idx * 0.13);
      const core = document.createElementNS(ns, 'polyline');
      core.setAttribute('points', pts);
      core.setAttribute('class', 'line-core');
      core.setAttribute('pathLength', '1');
      core.style.animationDelay = `${idx * 0.08}s`;
      core.style.opacity = String(1 - idx * 0.16);
      lineLayer.appendChild(glow);
      lineLayer.appendChild(core);
    });
  }
  spawnSparks(step.wonPositions, step.wins.length > 2 ? 2 : 4);

  const money = round2(step.winUnits * lineBet() * multAtStep);
  const topWin = [...step.wins].sort((a, b) => b.payout - a.payout)[0];
  const sub = step.wins.length > 1
    ? `${step.wins.length} PAYLINES${multAtStep > 1 ? ` • ×${fmtMult(multAtStep)}` : ''}`
    : `LINE ${topWin.lineId} • ${topWin.count} ${SYMBOL_LABELS[topWin.symbol] || ''}${multAtStep > 1 ? ` • ×${fmtMult(multAtStep)}` : ''}`;
  showTicker(`+${fmtMoney(money)}`, sub, step.wins.length > 1 ? 'is-multi' : '');
  audio.sfx('lineWin');
}

function flashCellPositions(positions) {
  for (const p of positions) {
    const cell = cellNode(p.reel, p.row);
    if (!cell) continue;
    cell.classList.remove('is-flash');
    void cell.offsetWidth;
    cell.classList.add('is-flash');
  }
}

/**
 * Fly golden multiplier badges from their cells to the multiplier readout
 * (free HUD) or the win stat (base game).
 */
function collectFly(collectList, mode) {
  const targetEl = mode === 'free' ? refs.freeMultVal : refs.winVal;
  if (!targetEl) return;
  const tr = targetEl.getBoundingClientRect();
  const target = stagePoint(tr.left + tr.width / 2, tr.top + tr.height / 2);
  const duration = Math.max(0.3, 0.72 * Math.min(1, speedFactor() + 0.25));
  collectList.forEach((gc, i) => {
    const cell = cellNode(gc.reel, gc.row);
    if (!cell) return;
    const cr = cell.getBoundingClientRect();
    const src = stagePoint(cr.left + cr.width / 2, cr.top + cr.height / 2);
    const fly = document.createElement('div');
    fly.className = 'collect-fly';
    fly.textContent = `×${fmtMult(gc.mult)}`;
    fly.style.left = `${src.x}px`;
    fly.style.top = `${src.y}px`;
    fly.style.setProperty('--cf-dx', `${target.x - src.x}px`);
    fly.style.setProperty('--cf-dy', `${target.y - src.y}px`);
    fly.style.setProperty('--cf-dur', `${duration}s`);
    fly.style.animationDelay = `${i * 0.07}s`;
    refs.app.appendChild(fly);
    setTimeout(() => fly.remove(), 1200 + i * 90);
  });
  if (targetEl.closest('.free-stat')) bumpNode(targetEl.closest('.free-stat'));
}

function bumpNode(node) {
  if (!node) return;
  node.classList.remove('is-bumped');
  void node.offsetWidth;
  node.classList.add('is-bumped');
}

// ---------------------------------------------------------------------------
// Spin presentation (landing → skull events → cascades → scatter reveal)
// ---------------------------------------------------------------------------

function describeEvent(ev) {
  if (ev.type === 'blue') return { text: 'BLUE SKULL • WILD BECOMES SKULL WILD', variant: 'blue', sound: 'blueSkull' };
  if (ev.type === 'green') {
    const p = ev.positions[0];
    const text = ev.positions.length > 1
      ? `GREEN SKULL • ×${fmtMult(p.from)}→×${fmtMult(p.to)} & MORE!`
      : `GREEN SKULL • ×${fmtMult(p.from)} → ×${fmtMult(p.to)}`;
    return { text, variant: 'green', sound: 'greenSkull' };
  }
  if (ev.type === 'ww2') {
    const sum = (ev.collects || []).reduce((acc, c) => acc + c.mult, 0);
    if (sum > 0) return { text: `SKULL WILD • GOLDEN +×${fmtMult(sum)}`, variant: 'gold', sound: 'skull', fly: ev.collects };
    return { text: 'SKULL WILD • MORE WILDS!', variant: 'gold', sound: 'skull' };
  }
  return null;
}

async function presentEvents(events, ctx, f, mode) {
  for (const ev of events || []) {
    if (ctx.fast) break;
    const d = describeEvent(ev);
    if (!d) continue;
    audio.sfx(d.sound);
    if (ev.type === 'green') audio.sfx('upgrade');
    showCallout(d.text, d.variant);
    if (d.fly && d.fly.length) collectFly(d.fly, mode);
    await ctx.wait((ev.type === 'green' ? 900 : 820) * f);
  }
  hideCallout();
}

async function presentIntroEvents(result, ctx, f, mode) {
  const events = result.introEvents || [];
  const landing = result.landingGrid;
  const intro = result.introGrid || landing;
  const changed = events.length > 0;
  if (!changed) { state.grid = intro; return; }
  if (!ctx.fast) {
    renderGrid(intro, { oldGrid: landing, events, animate: true });
    await ctx.wait(420 * f);
    await presentEvents(events, ctx, f, mode);
    await ctx.wait(140 * f);
  } else {
    renderGrid(intro);
  }
  state.grid = intro;
}

async function presentSpin(result, ctx, { mode = 'base', freeMultStart = 0 } = {}) {
  const f = speedFactor();

  // 1) Reel spin + landing
  clearWins();
  hideTicker();
  hideCallout();
  hideMultBurst();
  setWinDisplay(0, { lit: false });
  await spinReelsTo(result.landingGrid, ctx);
  state.grid = result.landingGrid;
  await ctx.wait(230 * f);

  // 2) Skull events that fired on the landing grid (Blue / Green / Skull Wild)
  await presentIntroEvents(result, ctx, f, mode);

  // 3) Cascades
  let runningCollected = 0;
  for (let i = 0; i < result.steps.length; i += 1) {
    const step = result.steps[i];
    if (ctx.fast) {
      runningCollected += step.goldenSum + (step.postCollected || 0);
      continue;
    }
    const multBase = mode === 'free' ? freeMultStart : 0;
    const multAtStep = Math.max(1, multBase + runningCollected + step.goldenSum);
    showWins(step, multAtStep, mode);
    await ctx.wait(760 * f);

    // Collect golden-frame multipliers from winning lines
    if (step.goldenCollect.length > 0) {
      runningCollected += step.goldenSum;
      const multNow = Math.max(1, multBase + runningCollected);
      hideTicker();
      showMultBurst(`×${fmtMult(step.goldenSum)}`, step.goldenCollect.length > 1 ? 'GOLDEN FRAMES COLLECTED' : 'GOLDEN FRAME COLLECTED', mode === 'free' ? `FREE MULTIPLIER NOW ×${fmtMult(multNow)}` : `CASCADES NOW WORTH ×${fmtMult(multNow)}`);
      showCallout(step.goldenCollect.length > 1 ? `GOLDEN FRAMES +×${fmtMult(step.goldenSum)}!` : `GOLDEN FRAME ×${fmtMult(step.goldenSum)} COLLECTED!`, 'gold');
      audio.sfx('multiplier');
      collectFly(step.goldenCollect, mode);
      flashCellPositions(step.transformPositions);
      await ctx.wait(980 * f);
      hideMultBurst();
      hideCallout();
    }

    // Pop winning cells, morph golden winners into Wilds, dim the rest
    hideTicker();
    const clearSet = new Set(step.clearPositions.map((p) => `${p.reel}:${p.row}`));
    const transformSet = new Set(step.transformPositions.map((p) => `${p.reel}:${p.row}`));
    $$('#reels .cell').forEach((cell) => {
      const key = `${cell.dataset.reel}:${cell.dataset.row}`;
      if (clearSet.has(key)) {
        cell.classList.add('is-clearing');
      } else if (transformSet.has(key)) {
        cell.classList.remove('is-win', 'is-dim');
        cell.style.transition = 'transform .22s ease';
        cell.style.transform = 'scale(.84)';
      } else {
        cell.classList.remove('is-dim');
      }
    });
    audio.sfx('drop');
    await ctx.wait(300 * f);

    // Refill: drop the next grid (already including post-refill skull events)
    clearWins();
    renderGrid(step.nextGrid, { oldGrid: step.grid, events: step.postEvents || [], animate: true });
    await ctx.wait(440 * f);

    // Post-refill skull events (the cells are already in their new state)
    const postEvents = step.postEvents || [];
    if (postEvents.length > 0) {
      for (const ev of postEvents) {
        if (ev.type === 'green') for (const p of ev.positions) {
          const cell = cellNode(p.reel, p.row);
          const badge = cell ? cell.querySelector('.mult-badge') : null;
          if (badge) {
            badge.classList.remove('is-upgraded');
            void badge.offsetWidth;
            badge.classList.add('is-upgraded');
          }
        } else if (ev.type === 'ww2') flashCellPositions(ev.positions);
        else if (ev.type === 'blue') flashCellPositions(ev.positions);
      }
      await presentEvents(postEvents, ctx, f, mode);
      runningCollected += step.postCollected || 0;
      await ctx.wait(200 * f);
    }
  }

  // 4) Final grid
  renderGrid(result.finalGrid);
  clearWins();
  hideTicker();
  hideCallout();
  hideMultBurst();
  state.grid = result.finalGrid;
  if (!ctx.fast) await ctx.wait(120 * f);

  // 5) Scatter reveal (free-game award in base mode, retrigger in free mode)
  if (result.scatterCount >= 3 && result.freeSpinsAwarded > 0 && !ctx.fast) {
    const scatterPositions = [];
    for (let r = 0; r < REELS; r += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        if (result.finalGrid[r][row].id === 'C1') {
          scatterPositions.push({ reel: r, row });
          const cell = cellNode(r, row);
          if (cell) {
            cell.classList.remove('is-win', 'is-dim');
            cell.classList.add('is-win', 'is-flash');
          }
        }
      }
    }
    for (const p of scatterPositions) {
      const glow = document.createElement('div');
      glow.className = 'fx-cell-glow';
      glow.style.left = `${p.reel * CELL_W}px`;
      glow.style.top = `${p.row * CELL_H}px`;
      refs.fxLayer.appendChild(glow);
    }
    audio.sfx('scatter');
    const label = `${result.scatterCount} SCATTERS • ${result.freeSpinsAwarded} FREE SPINS!`;
    showCallout(label, 'scatter');
    showTicker(mode === 'free' ? `+${result.freeSpinsAwarded} FREE SPINS` : `${result.scatterCount} SCATTERS`, mode === 'free' ? 'RETRIGGER!' : `${result.freeSpinsAwarded} FREE SPINS`, 'is-multi');
    await ctx.wait(1550 * f);
    hideTicker();
    hideCallout();
    clearFxOnly();
    await ctx.wait(120 * f);
  }
}

// ---------------------------------------------------------------------------
// HUD / controls
// ---------------------------------------------------------------------------

function setInfoStrip(text) {
  if (refs.infoStripText) refs.infoStripText.textContent = text;
}

function setWinDisplay(amount, { lit = amount > 0, bump = false } = {}) {
  state.winMoney = amount;
  if (!refs.winVal) return;
  refs.winVal.textContent = fmtMoney(amount);
  if (bump && amount > 0) bumpNode(refs.winVal);
  if (refs.winStat) refs.winStat.classList.toggle('is-lit', !!lit && amount > 0);
}

function updateHUD({ bumpBalance = false, bumpBet = false } = {}) {
  if (refs.balanceVal) {
    refs.balanceVal.textContent = fmtMoney(state.balance);
    if (bumpBalance) bumpNode(refs.balanceVal);
  }
  if (refs.betVal) refs.betVal.textContent = fmtMoney(state.bet);
  if (refs.betBoxVal) refs.betBoxVal.textContent = fmtMoney(state.bet);
  if (refs.betBox && bumpBet) bumpNode(refs.betBox);
}

function updateFreeHud({ bumpSpins = false, bumpMult = false, bumpWin = false } = {}) {
  const fg = state.free;
  if (!refs.freeSpinsLeft) return;
  if (!fg) {
    refs.freeSpinsLeft.textContent = String(FREE_SPINS_BASE);
    refs.freeMultVal.textContent = '×1';
    refs.freeWinVal.textContent = fmtMoney(0);
    return;
  }
  refs.freeSpinsLeft.textContent = String(Math.max(0, fg.spinsLeft));
  refs.freeMultVal.textContent = `×${fmtMult(Math.max(1, fg.mult))}`;
  refs.freeWinVal.textContent = fmtMoney(round2(fg.winUnits * lineBet()));
  if (bumpSpins) bumpNode(refs.freeSpinsLeft.closest('.free-stat'));
  if (bumpMult) bumpNode(refs.freeMultVal.closest('.free-stat'));
  if (bumpWin) bumpNode(refs.freeWinVal.closest('.free-stat'));
}

function swapBackground(free) {
  if (refs.bgBase) refs.bgBase.classList.toggle('is-active', !free);
  if (refs.bgFree) refs.bgFree.classList.toggle('is-active', !!free);
}

function updateControls() {
  const free = !!state.free;
  const busy = state.busy;
  const autoActive = state.autoplay.remaining > 0;
  const cost = buyCost();

  if (refs.buyCostLabel) refs.buyCostLabel.textContent = `${BUY_FEATURE_MULTIPLIER}× BET • ${fmtMoney(cost)}`;
  if (refs.buyBtn) {
    refs.buyBtn.disabled = !state.entered || busy || free;
    refs.buyBtn.classList.toggle('is-locked', autoActive || state.balance + 1e-9 < cost);
  }

  const canSpin = state.entered && !busy && !free && state.balance + 1e-9 >= state.bet;
  if (refs.spinBtn) {
    const cls = ['spin-btn'];
    if (busy) cls.push('is-spinning');
    if (free) cls.push('is-free');
    if (canSpin && !autoActive) cls.push('is-ready');
    if (!busy && !free && state.balance + 1e-9 < state.bet) cls.push('is-disabled');
    refs.spinBtn.className = cls.join(' ');
    refs.spinBtn.setAttribute('aria-label', busy ? 'Stop and fast-forward' : free ? 'Free spins in progress' : autoActive ? 'Stop autoplay' : 'Spin the reels');
  }
  if (refs.spinAutoCount) {
    const showCount = autoActive && !free;
    refs.spinAutoCount.hidden = !showCount;
    if (showCount) refs.spinAutoCount.textContent = String(state.autoplay.remaining);
  }

  const betLocked = busy || free || autoActive || !state.entered;
  if (refs.betDownBtn) refs.betDownBtn.disabled = betLocked || state.betIndex <= 0;
  if (refs.betUpBtn) refs.betUpBtn.disabled = betLocked || state.betIndex >= BET_STEPS.length - 1;
  if (refs.betBox) refs.betBox.disabled = betLocked;

  if (refs.autoBtn) {
    // Keep Auto reachable while autoplay is running so it can be stopped mid-spin.
    refs.autoBtn.disabled = !state.entered || free || (busy && !autoActive);
    refs.autoBtnLabel.textContent = autoActive ? `Auto ${state.autoplay.remaining}` : 'Auto';
    refs.autoBtn.classList.toggle('is-active', autoActive);
  }
  if (refs.speedBtn) {
    refs.speedBtnLabel.textContent = SPEED_LABELS[state.speed];
    refs.speedBtn.classList.toggle('is-active', state.speed !== 'normal');
    refs.speedBtn.setAttribute('aria-label', `Game speed: ${SPEED_LABELS[state.speed]}. Tap to change.`);
  }
  if (refs.soundBtn) {
    const anySound = state.sfx || state.music;
    refs.soundBtn.classList.toggle('is-muted', !anySound);
    refs.soundBtnLabel.textContent = anySound ? 'Sound' : 'Muted';
  }
  if (refs.controlHint) {
    let hint;
    if (free) hint = busy ? 'Free spins play automatically — tap STOP to fast-forward.' : 'Golden multipliers stick for the whole bonus!';
    else if (busy) hint = autoActive ? 'Autoplay running — tap STOP to fast-forward.' : 'Tap STOP to fast-forward the spin.';
    else if (autoActive) hint = `Autoplay running — ${state.autoplay.remaining} paid spin${state.autoplay.remaining === 1 ? '' : 's'} left. Tap SPIN to stop.`;
    else if (state.balance + 1e-9 < state.bet) hint = 'Demo balance too low — reset it in Settings to keep playing.';
    else hint = 'Press SPIN — winning symbols pop and cascades drop in!';
    refs.controlHint.textContent = hint;
  }
  refs.app.classList.toggle('is-busy', busy);
}

function applyAudioSettings() {
  audio.setSfx(state.sfx);
  audio.setMusic(state.music);
  if (refs.setSfx) refs.setSfx.checked = state.sfx;
  if (refs.setMusic) refs.setMusic.checked = state.music;
  updateControls();
}

// ---------------------------------------------------------------------------
// Modals & overlays
// ---------------------------------------------------------------------------

function switchInfoTab(tab) {
  $$('#infoModal .tab-btn').forEach((btn) => {
    const on = btn.dataset.tab === tab;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  $$('#infoModal .tab-panel').forEach((panel) => panel.classList.toggle('is-active', panel.dataset.panel === tab));
  if (refs.infoBody) refs.infoBody.scrollTop = 0;
}

function openModal(id) {
  const node = document.getElementById(id);
  if (!node) return;
  if (state.modal && state.modal !== id) {
    const prev = document.getElementById(state.modal);
    if (prev) { prev.classList.remove('show'); prev.setAttribute('aria-hidden', 'true'); }
  }
  state.modal = id;
  node.classList.add('show');
  node.setAttribute('aria-hidden', 'false');
  updateControls();
}

function closeModal(id = state.modal, { silent = false } = {}) {
  if (!id) return;
  const node = document.getElementById(id);
  if (node) { node.classList.remove('show'); node.setAttribute('aria-hidden', 'true'); }
  if (state.modal === id) state.modal = null;
  updateControls();
  if (!silent && !state.modal && state.autoplay.remaining > 0 && !state.busy && !state.free) scheduleAutoNext(260);
}

function openInfo(tab = 'how') {
  switchInfoTab(tab);
  openModal('infoModal');
  audio.sfx('click');
}

function openSettings() {
  if (refs.setSfx) refs.setSfx.checked = state.sfx;
  if (refs.setMusic) refs.setMusic.checked = state.music;
  $$('#setSpeed button').forEach((b) => b.classList.toggle('is-active', b.dataset.speed === state.speed));
  openModal('settingsModal');
  audio.sfx('click');
}

function openBuyModal() {
  if (!state.entered || state.busy || state.free) return;
  if (state.autoplay.remaining > 0) {
    toast('Stop autoplay before buying the feature');
    audio.sfx('deny');
    return;
  }
  const cost = buyCost();
  if (state.balance + 1e-9 < cost) {
    audio.sfx('deny');
    toast(`Buy Feature costs ${fmtMoney(cost)} — lower the bet or reset your demo balance`);
    return;
  }
  if (refs.buyCost) refs.buyCost.textContent = fmtMoney(cost);
  openModal('buyModal');
  audio.sfx('click');
}

function openAutoModal() {
  if (!state.entered || state.free) return;
  if (state.busy && state.autoplay.remaining <= 0) return;
  updateAutoModal();
  openModal('autoModal');
  audio.sfx('click');
}

/**
 * Show a tap-to-continue overlay (free-game intro, celebration, result board)
 * and resolve when it is tapped, a key is pressed, or the auto timer fires.
 */
function showTapOverlay(selector, { autoMs = 0 } = {}) {
  const node = typeof selector === 'string' ? $(selector) : selector;
  return new Promise((resolve) => {
    if (!node) { resolve(); return; }
    let done = false;
    let timer = null;
    const finish = () => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      node.classList.remove('show');
      node.setAttribute('aria-hidden', 'true');
      node.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      if (state.overlayDismiss === dismiss) state.overlayDismiss = null;
      resolve();
    };
    const onClick = () => finish();
    const onKey = (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Escape') { ev.preventDefault(); finish(); }
    };
    const dismiss = () => finish();
    state.overlayDismiss = dismiss;
    node.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    node.setAttribute('aria-hidden', 'false');
    node.classList.add('show');
    if (autoMs > 0) timer = setTimeout(finish, autoMs);
  });
}

function spawnConfetti(count) {
  const host = refs.bwConfetti;
  if (!host) return;
  let html = '';
  for (let i = 0; i < count; i += 1) {
    const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    const left = Math.random() * 100;
    const dur = 2.1 + Math.random() * 2.1;
    const delay = -Math.random() * 2.6;
    const dx = (Math.random() * 2 - 1) * 80;
    const rot = 360 + Math.random() * 900;
    const w = 6 + Math.random() * 6;
    const h = 9 + Math.random() * 9;
    const round = i % 4 === 0;
    html += `<span class="confetti-piece" style="left:${left.toFixed(1)}%;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;background:${color};border-radius:${round ? '50%' : '2px'};--cd:${dur.toFixed(2)}s;--cdelay:${delay.toFixed(2)}s;--cdx:${dx.toFixed(0)}px;--crot:${rot.toFixed(0)}deg"></span>`;
  }
  host.innerHTML = html;
}

function revealFlash() {
  const flash = document.createElement('div');
  flash.className = 'win-flash';
  refs.app.appendChild(flash);
  setTimeout(() => flash.remove(), 720);
}

async function celebrate(tier, amountMoney, winUnits) {
  const multiple = winUnits / PAYLINE_COUNT;
  if (refs.bwKicker) refs.bwKicker.textContent = tier.kicker || '¡INCREÍBLE!';
  if (refs.bwTitle) {
    refs.bwTitle.textContent = tier.name;
    refs.bwTitle.classList.toggle('is-long', tier.name.length > 7);
  }
  if (refs.bwAmount) refs.bwAmount.textContent = fmtMoney(amountMoney);
  if (refs.bwSub) refs.bwSub.textContent = `${fmtMultiple(multiple)} YOUR BET`;
  spawnConfetti(tier.max ? 72 : 48);
  audio.sfx('bigwin', { tier: tier.name });
  revealFlash();
  if (tier.max) {
    refs.app.classList.add('is-shaking');
    setTimeout(() => refs.app.classList.remove('is-shaking'), 560);
  }
  announce(`${tier.name}! ${fmtMoney(amountMoney)}, ${fmtMultiple(multiple)} your bet.`);
  await showTapOverlay('#bigWin', { autoMs: tier.max ? 5600 : 3800 });
  if (refs.bwConfetti) refs.bwConfetti.innerHTML = '';
}

// ---------------------------------------------------------------------------
// Free games
// ---------------------------------------------------------------------------

async function runFreeSession({ awarded = FREE_SPINS_BASE, scatterCount = 0, bought = false } = {}) {
  state.free = {
    spinsLeft: awarded,
    spinsTotal: awarded,
    mult: 0,
    winUnits: 0,
    spinsPlayed: 0,
    retriggers: 0,
    retriggerSpins: 0,
    bought: !!bought,
    maxReached: false,
  };
  refs.app.dataset.mode = 'free';
  swapBackground(true);
  refs.freeHud.hidden = false;
  refs.buyBtn.hidden = true;
  refs.featureTicker.hidden = true;
  updateFreeHud();
  updateHUD();
  updateControls();
  audio.sfx('transition');

  // Intro board
  if (refs.freeIntroRibbon) refs.freeIntroRibbon.textContent = bought ? 'FEATURE BOUGHT' : `${scatterCount || 3} SCATTERS`;
  if (refs.freeIntroSpins) refs.freeIntroSpins.textContent = String(awarded);
  setInfoStrip(`FREE GAME • ${awarded} FREE SPINS • GOLDEN MULTIPLIERS STICK`);
  announce(`¡Fiesta Free Game! ${awarded} free spins.`);
  const introMs = Math.round(2600 * Math.max(0.5, Math.min(1, speedFactor() + 0.15)));
  await showTapOverlay('#freeIntro', { autoMs: introMs });

  audio.sfx('freeStart');
  audio.startMusic('free');

  const spinGapMs = Math.round(280 * speedFactor());
  while (state.free && state.free.spinsLeft > 0) {
    const fg = state.free;
    const ctx = makeCtx();
    state.ctx = ctx;
    await ctx.wait(spinGapMs);
    if (state.free !== fg) break;

    fg.spinsLeft -= 1;
    fg.spinsPlayed += 1;
    updateFreeHud({ bumpSpins: true });

    const remainingCap = Math.max(0, MAX_WIN_UNITS - state.sessionWinUnits);
    const result = resolveSpin({ mode: 'free', freeMultStart: fg.mult, remainingCapUnits: remainingCap });
    await presentSpin(result, ctx, { mode: 'free', freeMultStart: fg.mult });

    fg.mult = Math.max(0, result.freeMultEnd || 0);
    fg.winUnits += result.winUnits;
    state.sessionWinUnits += result.winUnits;
    const spinMoney = round2(result.winUnits * lineBet());
    const gotGolden = (result.collectedMultiplier || 0) > 0;
    updateFreeHud({ bumpMult: gotGolden, bumpWin: result.winUnits > 0 });
    setWinDisplay(spinMoney, { lit: spinMoney > 0, bump: spinMoney > 0 });

    if (spinMoney > 0) {
      audio.sfx('coin');
      announce(`Free spin win ${fmtMoney(spinMoney)}.`);
    }

    state.ctx = null;
    const tier = getTier(result.winUnits / PAYLINE_COUNT);
    if (tier) await celebrate(tier, spinMoney, result.winUnits);

    // Retrigger: extra scatters add more free spins (up to the 50-spin cap)
    if (result.freeSpinsAwarded > 0 && !result.maxWinReached) {
      const room = Math.max(0, FREE_SPINS_MAX - fg.spinsLeft);
      const add = Math.min(room, result.freeSpinsAwarded);
      if (add > 0) {
        fg.spinsLeft += add;
        fg.retriggers += 1;
        fg.retriggerSpins += add;
        updateFreeHud({ bumpSpins: true });
        audio.sfx('retrigger');
        setInfoStrip(`RETRIGGER! +${add} FREE SPINS • ${fg.spinsLeft} LEFT`);
        toast(`¡Retrigger! +${add} free spins`, 2000);
        state.ctx = ctx;
        showTicker(`+${add} FREE SPINS`, 'RETRIGGER!', 'is-multi');
        await ctx.wait(1050 * speedFactor());
        hideTicker();
        state.ctx = null;
      }
    }

    if (result.maxWinReached || (result.capped && remainingCap - result.winUnits <= 0)) {
      fg.spinsLeft = 0;
      fg.maxReached = true;
      setInfoStrip('MAX WIN REACHED!');
      break;
    }
  }

  state.ctx = null;
  const fg = state.free;
  if (!fg) return;

  // Result board
  const totalMoney = round2(fg.winUnits * lineBet());
  const multiple = fg.winUnits / PAYLINE_COUNT;
  const tier = getTier(multiple);
  if (refs.freeResultAmount) refs.freeResultAmount.textContent = fmtMoney(totalMoney);
  if (refs.freeResultSpins) refs.freeResultSpins.textContent = String(fg.spinsPlayed);
  if (refs.freeResultMult) refs.freeResultMult.textContent = `×${fmtMult(Math.max(1, fg.mult))}`;
  if (refs.freeResultRetriggers) refs.freeResultRetriggers.textContent = fg.retriggerSpins > 0 ? `+${fg.retriggerSpins}` : '0';
  if (refs.freeResultTier) {
    refs.freeResultTier.textContent = fg.maxReached ? '★ MAX WIN REACHED ★' : tier ? `${tier.name} • ${fmtMultiple(multiple)} BET` : '';
  }
  if (refs.freeResultRibbon) refs.freeResultRibbon.textContent = fg.maxReached ? 'MAX WIN REACHED' : 'FREE GAME COMPLETE';
  if (refs.freeResultTitle) refs.freeResultTitle.textContent = tier ? '¡FELICIDADES!' : '¡BUEN TRABAJO!';
  audio.sfx('freeEnd');
  setWinDisplay(totalMoney, { lit: totalMoney > 0, bump: false });
  setInfoStrip(`FREE GAME COMPLETE • ${fmtMoney(totalMoney)}`);
  announce(`Free game complete. Total win ${fmtMoney(totalMoney)}.`);
  const resultMs = Math.round(6500 * Math.max(0.5, Math.min(1, speedFactor() + 0.3)));
  await showTapOverlay('#freeResult', { autoMs: resultMs });

  // Collect
  state.balance = round2(state.balance + totalMoney);
  state.lastRoundWin = totalMoney;
  state.free = null;
  refs.app.dataset.mode = 'base';
  swapBackground(false);
  refs.freeHud.hidden = true;
  refs.buyBtn.hidden = false;
  refs.featureTicker.hidden = false;
  updateFreeHud();
  updateHUD({ bumpBalance: totalMoney > 0 });
  setWinDisplay(totalMoney, { lit: totalMoney > 0, bump: totalMoney > 0 });
  setInfoStrip(totalMoney > 0 ? `¡FIESTA COMPLETE! YOU WON ${fmtMoney(totalMoney)}` : '¡FIESTA COMPLETE! BETTER LUCK NEXT TIME');
  audio.sfx('coin');
  audio.startMusic('base');
  updateControls();
  if (totalMoney > 0) revealFlash();
  if (tier && tier.name !== 'MAX WIN') await celebrate(tier, totalMoney, fg.winUnits);
  setInfoStrip(totalMoney > 0 ? `YOU WON ${fmtMoney(totalMoney)} • ${fmtMultiple(multiple)} YOUR BET` : DEFAULT_INFO);
}

// ---------------------------------------------------------------------------
// Paid spin, autoplay, buy feature
// ---------------------------------------------------------------------------

function scheduleAutoNext(delay = 420) {
  if (state.autoTimer) clearTimeout(state.autoTimer);
  if (state.autoplay.remaining <= 0) return;
  state.autoTimer = setTimeout(() => {
    state.autoTimer = null;
    if (state.busy || state.modal || state.free || !state.entered) return;
    if (state.autoplay.remaining <= 0) return;
    if (state.balance + 1e-9 < state.bet) { stopAutoplay('Autoplay stopped — demo balance too low'); return; }
    runPaidSpin({ viaAuto: true });
  }, delay);
}

function stopAutoplay(message = null) {
  if (state.autoTimer) { clearTimeout(state.autoTimer); state.autoTimer = null; }
  const was = state.autoplay.remaining > 0 || state.autoplay.total > 0;
  state.autoplay = { remaining: 0, total: 0 };
  updateControls();
  if (message) toast(message, 2300);
  if (was) {
    announce('Autoplay stopped');
    if (refs.infoStripText && !state.free && !state.busy) setInfoStrip(DEFAULT_INFO);
  }
}

function startAutoplay(count) {
  const n = Math.max(1, Math.floor(count));
  closeModal('autoModal', { silent: true });
  state.autoplay = { remaining: n, total: n };
  updateControls();
  setInfoStrip(`AUTOPLAY • ${n} PAID SPINS`);
  audio.sfx('click');
  toast(`Autoplay started • ${n} spins`, 1800);
  scheduleAutoNext(280);
}

function finishRound() {
  state.busy = false;
  state.ctx = null;
  updateControls();
  updateHUD();
  save();
  if (state.autoplay.remaining > 0) {
    if (state.sessionWinUnits >= MAX_WIN_UNITS) { stopAutoplay('Autoplay stopped — MAX WIN reached!'); return; }
    if (state.balance + 1e-9 < state.bet) { stopAutoplay('Autoplay stopped — demo balance too low'); return; }
    scheduleAutoNext();
  } else if (state.autoplay.total > 0) {
    state.autoplay = { remaining: 0, total: 0 };
    updateControls();
    toast('Autoplay complete', 1800);
  }
}

async function runPaidSpin() {
  if (state.busy || state.free || state.modal || !state.entered) return;
  if (state.balance + 1e-9 < state.bet) {
    audio.sfx('deny');
    stopAutoplay(null);
    toast(`Demo balance too low — reset it in Settings`, 2600);
    openSettings();
    return;
  }
  if (state.autoplay.remaining > 0) state.autoplay.remaining -= 1;

  state.busy = true;
  state.sessionWinUnits = 0;
  state.lastRoundWin = 0;
  state.balance = round2(state.balance - state.bet);
  setWinDisplay(0, { lit: false });
  updateHUD({ bumpBalance: true });
  updateControls();
  setInfoStrip('¡GIRA LA FIESTA! • SPINNING…');

  const ctx = makeCtx();
  state.ctx = ctx;
  const result = resolveSpin({ mode: 'base', remainingCapUnits: MAX_WIN_UNITS });
  try {
    await presentSpin(result, ctx, { mode: 'base', freeMultStart: 0 });
  } catch (err) {
    console.error('[presentSpin:base]', err);
    ctx.fastForward();
  }
  state.ctx = null;

  const winMoney = round2(result.winUnits * lineBet());
  state.sessionWinUnits += result.winUnits;
  const tier = getTier(result.winUnits / PAYLINE_COUNT);
  const multiple = result.winUnits / PAYLINE_COUNT;

  if (winMoney > 0) {
    state.balance = round2(state.balance + winMoney);
    state.lastRoundWin = winMoney;
    updateHUD({ bumpBalance: true });
    setWinDisplay(winMoney, { lit: true, bump: true });
    audio.sfx('coin');
    announce(`Win ${fmtMoney(winMoney)}.`);
    if (tier) await celebrate(tier, winMoney, result.winUnits);
  }

  if (result.freeSpinsAwarded > 0) {
    if (winMoney > 0) setInfoStrip(`YOU WON ${fmtMoney(winMoney)} • FREE GAME INCOMING!`);
    try {
      await runFreeSession({ awarded: result.freeSpinsAwarded, scatterCount: result.scatterCount, bought: false });
    } catch (err) {
      console.error('[runFreeSession]', err);
    }
  } else if (winMoney <= 0) {
    setWinDisplay(0, { lit: false });
    setInfoStrip(`NO WIN — TRY AGAIN! • BET ${fmtMoney(state.bet)}`);
    announce('No win this spin.');
  } else {
    setInfoStrip(`YOU WON ${fmtMoney(winMoney)} • ${fmtMultiple(multiple)} YOUR BET`);
  }

  finishRound();
}

async function confirmBuy() {
  if (state.busy || state.free) return;
  const cost = buyCost();
  if (state.balance + 1e-9 < cost) {
    closeModal('buyModal');
    audio.sfx('deny');
    toast('Not enough demo balance for Buy Feature');
    return;
  }
  closeModal('buyModal', { silent: true });
  if (state.autoplay.remaining > 0) stopAutoplay(null);
  state.balance = round2(state.balance - cost);
  state.sessionWinUnits = 0;
  state.lastRoundWin = 0;
  state.busy = true;
  setWinDisplay(0, { lit: false });
  updateHUD({ bumpBalance: true });
  updateControls();
  audio.sfx('buy');
  try {
    await runFreeSession({ awarded: FREE_SPINS_BASE, scatterCount: 0, bought: true });
  } catch (err) {
    console.error('[confirmBuy]', err);
  }
  finishRound();
}

function clickSpin() {
  if (!state.entered || state.modal) return;
  if (state.overlayDismiss) return; // overlay handles its own taps
  if (state.busy) {
    audio.sfx('click');
    if (state.ctx) state.ctx.fastForward();
    return;
  }
  if (state.free) return;
  if (state.autoplay.remaining > 0) {
    audio.sfx('clickSoft');
    stopAutoplay('Autoplay stopped');
    return;
  }
  audio.unlock().then(() => audio.sfx('click'));
  runPaidSpin();
}

function changeBet(dir) {
  if (state.busy || state.free || state.autoplay.remaining > 0 || !state.entered) return;
  const next = Math.max(0, Math.min(BET_STEPS.length - 1, state.betIndex + dir));
  if (next === state.betIndex) return;
  state.betIndex = next;
  state.bet = BET_STEPS[next];
  updateHUD({ bumpBet: true });
  updateControls();
  save();
  audio.sfx('clickSoft');
  setInfoStrip(`TOTAL BET ${fmtMoney(state.bet)} • LINE BET ${fmtMoney(lineBet())} • 20 LINES`);
}

function cycleBet() {
  if (state.busy || state.free || state.autoplay.remaining > 0 || !state.entered) return;
  const next = (state.betIndex + 1) % BET_STEPS.length;
  state.betIndex = next;
  state.bet = BET_STEPS[next];
  updateHUD({ bumpBet: true });
  updateControls();
  save();
  audio.sfx('clickSoft');
  setInfoStrip(`TOTAL BET ${fmtMoney(state.bet)} • LINE BET ${fmtMoney(lineBet())} • 20 LINES`);
}

function setSpeed(speed, { quiet = false } = {}) {
  if (!SPEED_ORDER.includes(speed)) return;
  state.speed = speed;
  $$('#setSpeed button').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.speed === speed));
  updateControls();
  save();
  if (!quiet) {
    audio.sfx('clickSoft');
    toast(SPEED_HINTS[speed], 1500);
  }
}

function cycleSpeed() {
  const idx = SPEED_ORDER.indexOf(state.speed);
  setSpeed(SPEED_ORDER[(idx + 1) % SPEED_ORDER.length]);
}

function toggleSound() {
  const on = !(state.sfx || state.music);
  state.sfx = on;
  state.music = on;
  applyAudioSettings();
  save();
  if (on) audio.sfx('click');
  toast(on ? 'Sound on' : 'Sound muted', 1300);
}

function resetBalance() {
  if (state.busy || state.free) { toast('Finish the current round first', 1800); return; }
  state.balance = START_BALANCE;
  updateHUD({ bumpBalance: true });
  updateControls();
  save();
  audio.sfx('coin');
  toast(`Demo balance reset to ${fmtMoney(START_BALANCE)}`, 2000);
}

async function enterGame() {
  if (state.entered) return;
  const ok = await audio.unlock();
  state.entered = true;
  applyAudioSettings();
  if (ok) audio.sfx('start');
  const overlay = refs.startOverlay;
  overlay.classList.add('is-leaving');
  setTimeout(() => {
    overlay.classList.remove('show', 'is-leaving');
    overlay.setAttribute('aria-hidden', 'true');
  }, 460);
  setInfoStrip('WELCOME TO THE FIESTA! PRESS SPIN TO PLAY');
  updateControls();
  save();
  announce('Welcome to Bone Bone Fiesta fan clone. Press spin to play.');
}

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------

function onKeyDown(ev) {
  const target = ev.target;
  const tag = target && target.tagName ? target.tagName : '';
  const isButton = tag === 'BUTTON';

  if (!state.entered) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      if (isButton) return; // native activation on focused button
      ev.preventDefault();
      enterGame();
    }
    return;
  }

  if (ev.key === 'Escape') {
    if (state.modal) { closeModal(); audio.sfx('clickSoft'); ev.preventDefault(); return; }
    if (state.overlayDismiss) { state.overlayDismiss(); ev.preventDefault(); return; }
    return;
  }
  if (state.modal || state.overlayDismiss) return;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (ev.key === ' ' || ev.key === 'Enter') {
    if (isButton) return; // let the focused button handle Space/Enter
    ev.preventDefault();
    clickSpin();
  } else if (ev.key === 'ArrowUp') {
    ev.preventDefault();
    changeBet(1);
  } else if (ev.key === 'ArrowDown') {
    ev.preventDefault();
    changeBet(-1);
  }
}

// ---------------------------------------------------------------------------
// Initialisation
// ---------------------------------------------------------------------------

function initVisuals() {
  if (refs.startSkull) refs.startSkull.innerHTML = symbolSVG('M5');
  if (refs.freeIntroSkull) refs.freeIntroSkull.innerHTML = symbolSVG('WW2');
  if (refs.buyArt) refs.buyArt.innerHTML = symbolSVG('C1');
  if (refs.buyIcon) refs.buyIcon.innerHTML = symbolSVG('C1');
  if (refs.brandMark) {
    const meta = SYMBOL_META.M5;
    refs.brandMark.innerHTML = `<div class="symbol-tile sym-M5 theme-${meta.theme}">
      <div class="tile-pattern"></div><div class="tile-icon">${symbolSVG('M5')}</div>
    </div>`;
  }
}

function bindEvents() {
  refs.enterBtn.addEventListener('click', (ev) => { ev.stopPropagation(); enterGame(); });
  refs.spinBtn.addEventListener('click', clickSpin);
  refs.reels.addEventListener('click', () => {
    if (state.busy && state.ctx) { audio.sfx('click'); state.ctx.fastForward(); }
  });

  refs.betDownBtn.addEventListener('click', () => changeBet(-1));
  refs.betUpBtn.addEventListener('click', () => changeBet(1));
  refs.betBox.addEventListener('click', cycleBet);

  refs.infoBtn.addEventListener('click', () => openInfo('how'));
  refs.topHelpBtn.addEventListener('click', () => openInfo('how'));
  refs.topSettingsBtn.addEventListener('click', openSettings);
  refs.autoBtn.addEventListener('click', openAutoModal);
  refs.speedBtn.addEventListener('click', cycleSpeed);
  refs.soundBtn.addEventListener('click', toggleSound);
  refs.buyBtn.addEventListener('click', openBuyModal);
  refs.buyConfirmBtn.addEventListener('click', confirmBuy);

  // Close buttons + backdrop taps
  $$('.modal-close, [data-close]').forEach((btn) => {
    btn.addEventListener('click', () => { audio.sfx('clickSoft'); closeModal(btn.dataset.close); });
  });
  $$('.modal-overlay').forEach((overlay) => {
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) { audio.sfx('clickSoft'); closeModal(overlay.id); }
    });
  });

  // Info tabs
  $$('#infoModal .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => { switchInfoTab(btn.dataset.tab); audio.sfx('clickSoft'); });
  });

  // Settings
  refs.setSfx.addEventListener('change', () => {
    state.sfx = !!refs.setSfx.checked;
    applyAudioSettings();
    save();
    if (state.sfx) audio.sfx('click');
  });
  refs.setMusic.addEventListener('change', () => {
    state.music = !!refs.setMusic.checked;
    applyAudioSettings();
    save();
  });
  refs.setSpeed.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-speed]');
    if (btn) setSpeed(btn.dataset.speed, { quiet: true });
  });
  refs.resetBalanceBtn.addEventListener('click', resetBalance);

  // Autoplay modal
  refs.autoStartBtn.addEventListener('click', () => startAutoplay(state.autoChoice));
  refs.autoStopBtn.addEventListener('click', () => {
    closeModal('autoModal', { silent: true });
    audio.sfx('clickSoft');
    stopAutoplay('Autoplay stopped');
  });

  // Pause any pending autoplay tick while the tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.autoTimer) {
      clearTimeout(state.autoTimer);
      state.autoTimer = null;
    } else if (!document.hidden && state.autoplay.remaining > 0 && !state.busy && !state.free && !state.modal) {
      scheduleAutoNext(420);
    }
  });
  window.addEventListener('resize', fitStage);
  window.addEventListener('orientationchange', () => setTimeout(fitStage, 60));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitStage);
  document.addEventListener('keydown', onKeyDown);
}

function init() {
  refs = {
    app: $('#app'), startOverlay: $('#startOverlay'), enterBtn: $('#enterBtn'), startSkull: $('#startSkull'),
    brandMark: $('#brandMark'), buyIcon: $('#buyIcon'), buyArt: $('#buyArt'), freeIntroSkull: $('#freeIntroSkull'),
    bgBase: $('#bgBase'), bgFree: $('#bgFree'), petals: $('#petals'),
    balanceVal: $('#balanceVal'), winVal: $('#winVal'), betVal: $('#betVal'), winStat: $('#winStat'),
    infoStripText: $('#infoStripText'), reels: $('#reels'), lineLayer: $('#lineLayer'), fxLayer: $('#fxLayer'),
    ticker: $('#ticker'), skullCallout: $('#skullCallout'), multBurst: $('#multBurst'),
    multBurstLabel: $('#multBurstLabel'), multBurstValue: $('#multBurstValue'), multBurstSub: $('#multBurstSub'),
    featureBar: $('#featureBar'), buyBtn: $('#buyBtn'), buyCostLabel: $('#buyCostLabel'), featureTicker: $('#featureTicker'),
    freeHud: $('#freeHud'), freeSpinsLeft: $('#freeSpinsLeft'), freeMultVal: $('#freeMultVal'), freeWinVal: $('#freeWinVal'),
    infoBtn: $('#infoBtn'), autoBtn: $('#autoBtn'), autoBtnLabel: $('#autoBtnLabel'),
    speedBtn: $('#speedBtn'), speedBtnLabel: $('#speedBtnLabel'), soundBtn: $('#soundBtn'), soundBtnLabel: $('#soundBtnLabel'),
    betDownBtn: $('#betDownBtn'), betUpBtn: $('#betUpBtn'), betBox: $('#betBox'), betBoxVal: $('#betBoxVal'),
    spinBtn: $('#spinBtn'), spinAutoCount: $('#spinAutoCount'), controlHint: $('#controlHint'),
    topHelpBtn: $('#topHelpBtn'), topSettingsBtn: $('#topSettingsBtn'), infoModal: $('#infoModal'), infoBody: $('#infoBody'),
    settingsModal: $('#settingsModal'), setSfx: $('#setSfx'), setMusic: $('#setMusic'), setSpeed: $('#setSpeed'), resetBalanceBtn: $('#resetBalanceBtn'),
    buyModal: $('#buyModal'), buyCost: $('#buyCost'), buyConfirmBtn: $('#buyConfirmBtn'),
    autoModal: $('#autoModal'), autoOptions: $('#autoOptions'), autoNote: $('#autoNote'), autoStartBtn: $('#autoStartBtn'), autoStopBtn: $('#autoStopBtn'),
    freeIntro: $('#freeIntro'), freeIntroRibbon: $('#freeIntroRibbon'), freeIntroSpins: $('#freeIntroSpins'),
    bigWin: $('#bigWin'), bwKicker: $('#bwKicker'), bwTitle: $('#bwTitle'), bwAmount: $('#bwAmount'), bwSub: $('#bwSub'), bwConfetti: $('#bwConfetti'),
    freeResult: $('#freeResult'), freeResultRibbon: $('#freeResultRibbon'), freeResultTitle: $('#freeResultTitle'), freeResultAmount: $('#freeResultAmount'),
    freeResultTier: $('#freeResultTier'), freeResultSpins: $('#freeResultSpins'), freeResultMult: $('#freeResultMult'),
    freeResultRetriggers: $('#freeResultRetriggers'), freeCollectBtn: $('#freeCollectBtn'),
    toast: $('#toast'), srLive: $('#srLive'),
  };

  load();
  initVisuals();
  buildHelpContent();
  fitStage();
  initPetals();
  bindEvents();

  refs.app.dataset.mode = 'base';
  refs.freeHud.hidden = true;
  setWinDisplay(0, { lit: false });
  updateHUD();
  updateFreeHud();
  applyAudioSettings();
  updateControls();
  setInfoStrip(DEFAULT_INFO);

  // Decorative preview grid behind the start overlay (never used for real results).
  if (refs.reels) {
    const metaRow = ['M1', 'K', 'C1', 'A', 'M2', 'Q', 'WW', 'M5', 'J', 'M3', 'A', 'WW2', 'K', 'M4', 'Q'];
    const preview = [];
    let uid = -1000;
    for (let r = 0; r < REELS; r += 1) {
      const col = [];
      for (let row = 0; row < ROWS; row += 1) {
        uid -= 1;
        col.push({ uid: `p${uid}`, id: metaRow[row * REELS + r], golden: false, mult: 0 });
      }
      preview.push(col);
    }
    preview[2][1] = { ...preview[2][1], id: 'M1', golden: true, mult: 5 };
    preview[3][0] = { ...preview[3][0], id: 'M5', golden: true, mult: 3 };
    renderGrid(preview);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
