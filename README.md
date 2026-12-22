# 💀🎸 Bone Bone Fiesta — Fan-Made Playable Clone

A complete, playable, **play-money** web clone of Yellow Bat's Day-of-the-Dead slot
**Bone Bone Fiesta** — rebuilt from scratch with original code, original vector
artwork and original synthesised audio. No build step, no dependencies, no external
CDNs: it is a static site that runs in any modern browser.

> **Play online:** https://zeronmodz.github.io/bone-bone-fiesta-clone/
>
> **Disclaimer:** This is an unofficial, fan-made project made for learning and
> entertainment. It is **not affiliated with, endorsed by or connected to Yellow Bat**
> or the original game's rights holders. No art, audio, Spine animations, code or other
> assets from the original game are included — everything here was recreated from
> scratch. It is a **play-money demo only**: no real money can be wagered or won, and
> the RNG is a browser `Math.random()` implementation, not a certified gambling RNG.

---

## ✨ What's inside

| Feature | Details |
| --- | --- |
| **Grid** | 5 reels × 3 rows, **20 fixed paylines**, wins pay left → right |
| **Cascading reels** | Winning symbols pop, new symbols drop in from above and can win again |
| **Golden frames** | Land on reels 2–4 with a multiplier badge (**×2 … ×1,000**). When that symbol wins, the multiplier is **collected** and the frame turns into a **Wild** instead of popping |
| **Wild (WW) & Skull Wild (WW2)** | Substitute for every paying symbol. **Blue Skull** can upgrade a WW into a Skull Wild, which then scatters extra copies of itself across the reels |
| **Green Skull** | Randomly upgrades 1–2 golden-frame multipliers by 1–3 tiers |
| **Free Games** | 3, 4 or 5 Scatters award **15, 17 or 19 free spins** (+2 per extra scatter, capped at 50, retriggerable) |
| **Sticky free-game multiplier** | Every golden multiplier collected in Free Games is added to a bonus-wide multiplier that carries into the next free spin |
| **Buy Free Game** | Jump straight into 15 free spins for **75× the total bet** |
| **Max win** | Capped at **10,000× the total bet** per paid round (base spin + its free games) |
| **Celebrations** | BIG WIN (≥15×), SUPER WIN (≥30×), MEGA WIN (≥60×) and MAX WIN (10,000×) overlays with confetti |
| **Quality of life** | Autoplay (10 / 25 / 50 / 75 / 100), Normal / Quick / Turbo speed, tap-to-fast-forward, money formatted in USD cents, bet memory, sound & music toggles, help + paytable + paylines sheets, keyboard shortcuts |
| **Audio** | Fully procedural Web Audio soundtrack (separate base & free-game grooves) and ~25 synthesised sound effects — zero audio files |
| **Art** | Hand-authored inline SVG symbols, backgrounds and emblem; self-hosted Lilita One & Nunito fonts |

### Bet levels

`$0.10 · $0.20 · $0.40 · $0.60 · $1.00 · $2.00 · $3.00 · $5.00 · $10.00 · $20.00 · $30.00 · $50.00`

The demo starts with **$1,000.00** play money. Balance, bet, speed and audio settings
are saved to `localStorage` (`bbf-clone-v1`). You can reset the balance any time in
**Settings**.

---

## 🚀 Run locally

```bash
# any static file server works; ES modules need http(s), not file://
npm start                 # → python3 -m http.server 8080
# open http://localhost:8080
```

No install step is required to play. Optional developer commands:

```bash
npm test                  # unit tests for the pure slot engine (13 tests)
npm run sim               # RTP / feature simulator (default 30,000 base spins)
node tests/rtp.mjs 60000  # simulator with a custom spin count
```

---

## 🎮 Controls

| Action | Touch / mouse | Keyboard |
| --- | --- | --- |
| Spin | Big gold **SPIN** button | `Space` / `Enter` |
| Fast-forward the current spin / free spin | Tap **SPIN** again (it becomes a stop icon) or tap the reels | same |
| Stop autoplay | Tap **SPIN** between spins, or **Auto → Stop Autoplay** | — |
| Change bet | **−** / **+**, or tap the bet box to cycle | `↑` / `↓` |
| Speed | **Speed** button (Normal → Quick → Turbo) or Settings | — |
| Help / paytable / paylines | **Info** or the book icon | — |
| Settings (audio, speed, reset balance) | Gear icon | — |
| Buy Free Game | Pink **BUY FREE GAME** button | — |
| Close dialogs / dismiss overlays | **×**, tap outside, or tap the overlay | `Esc` |

During autoplay the Auto button stays available so you can stop the run at any time;
free games always play out in full before autoplay continues. Autoplay also stops
automatically if the demo balance runs out or the 10,000× max win is reached.

---

## 📜 Rules in brief

1. **Line bet** = total bet ÷ 20. Every paytable value is a multiple of the *line bet*
   and is paid for the **longest leading run** from reel 1.
2. **Wild-only lines** pay nothing. The Scatter (`C1`) is never substituted by Wilds
   and pays nothing on a line by itself.
3. **Cascades:** after a win, all winning symbols pop. Golden-frame winners instead
   *morph into Wilds*, and the sum of their multipliers is collected. New symbols then
   drop in. Blue Skull, Green Skull and Skull Wild effects can fire on the landing
   grid and after each refill (each at most once per spin).
4. **Base game multiplier:** in the base game the collected multiplier applies to the
   whole spin's win (`total base win × max(1, collected multiplier)`), so collecting
   golden frames late still boosts earlier cascades.
5. **Free Games:** the multiplier you have collected so far carries over to the next
   free spin (`multiplier = carried-in + newly collected`). 3+ Scatters anywhere during
   a free spin retrigger more free spins (up to 50 remaining).
6. **Buy Free Game** costs 75× the current bet, awards 15 free spins and is played at
   the bet active at purchase. A bought feature counts as one paid round for the
   10,000× max-win cap.
7. **Max win:** every paid round is capped at **10,000× total bet**; if the cap is hit
   the remaining free spins are skipped and the result board shows `MAX WIN REACHED`.

### Paytable (multiples of the line bet)

| Symbol | ×3 | ×4 | ×5 |
| --- | ---: | ---: | ---: |
| **M1** Guitar | 100 | 500 | 2,000 |
| **M2** Maracas | 75 | 250 | 1,000 |
| **M3** Sombrero | 50 | 200 | 500 |
| **M4** Taco | 40 | 100 | 500 |
| **M5** Calavera | 20 | 50 | 250 |
| **A / K / Q / J** (M6–M9) | 10 | 40 | 100 |

Scatter (`C1`) awards free spins only. Golden multiplier tiers:
`2, 3, 5, 10, 15, 20, 25, 50, 100, 250, 500, 1000`.

---

## 📊 Simulated RTP (play-money tuning, not a certified payout)

The engine is a transparent weighted-draw model tuned with its own simulator
(`tests/rtp.mjs`, deterministic LCG seeded with `1083`). Results are **high variance**
because rare high multipliers in Free Games dominate the long-run return.

| Run | Total RTP | Base-game RTP | Base hit rate | Natural feature frequency | Buy Feature RTP (cost 75×) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `npm run sim` — 30,000 base spins (seed 1083) | 86.1% | — | 23.1% | 1 in 227 | 91.4% (avg return 68.6×) |
| 8 seeds × 12,000 spins = 96,000 base spins (+8,000 buy sessions) | **97.7%** | 63.3% | 23.3% | 1 in ≈232 | 90.5% (avg return 67.9×) |

Per-seed totals across the eight 12,000-spin runs ranged from roughly **74% to 125%**,
and the average natural feature paid about **16.3 free spins** including retriggers.
Treat these numbers as a description of the demo's tuning, not as a guarantee or as a
claim about how the real, regulated original game behaves.

**Key tuning constants** (`js/paylines.js`): reel weight tables, golden-frame chance
`0.0065` base / `0.105` free, multiplier tier weights, Blue Skull `0.05`, Green Skull
`0.07`. Change them and re-run `npm run sim` to explore.

---

## 🧩 How it works / project structure

```
bone-bone-fiesta-clone/
├── index.html              # single page, portrait 450×800 logical stage
├── css/style.css           # complete original stylesheet (~2,000 lines, no framework)
├── js/
│   ├── paylines.js         # paylines, paytable, reel weights, constants, tuning
│   ├── engine.js           # pure slot engine: rollGrid, evaluateGrid, applySkullEvents, resolveSpin
│   ├── audio.js            # Web Audio music + SFX synthesiser (no audio files)
│   ├── symbols.js          # hand-authored inline SVG symbol artwork (unique gradient ids)
│   └── app.js              # UI controller: reels, cascades, FX, free games, autoplay, modals
├── assets/
│   ├── fiesta-bg.svg       # original base-game background
│   ├── free-bg.svg         # original free-game background
│   ├── favicon.svg         # skull emblem
│   └── fonts/              # self-hosted Lilita One + Nunito (woff2) + OFL licences
├── tests/
│   ├── engine.test.mjs     # node:test unit tests for the engine
│   └── rtp.mjs             # RTP / feature / buy simulator
└── package.json            # type: module; start / test / sim scripts only
```

- **Zero runtime dependencies.** The only npm package used during development was a
  temporary headless-DOM smoke test, which is not part of this project.
- **Engine / UI split.** `resolveSpin()` returns a complete, immutable trace
  (`landingGrid → introEvents/introGrid → cascade steps with wins, golden collections,
  refill grids and post-refill skull events → finalGrid`, plus totals, multiplier,
  scatter count and free-spin award). `app.js` only presents that trace, so the math
  can be tested and simulated in Node with no browser.
- **Presentation.** Reels glide via CSS transforms; winning cells pulse, paylines draw
  as SVG polylines, golden multipliers fly to the multiplier readout, cascades drop in
  with staggered `@keyframes`, and reduced-motion preferences are respected
  (`prefers-reduced-motion`). High-DPI SVG symbols get unique gradient IDs per copy.
- **Audio.** Everything is synthesised at runtime with oscillators, noise buffers and
  filters behind a small gain mixer: looping 116 BPM base / 132 BPM free-game grooves
  plus SFX for spins, reel stops, drops, wins, multipliers, each skull type, scatter,
  retriggers, buy, free-game start/end and BIG/SUPER/MEGA/MAX fanfares.
- **Fair demo play.** No hidden state in the UI: the engine is called with `Math.random`
  at spin time, the bet is deducted before the spin, and free-game winnings are only
  credited when you tap COLLECT.

---

## 🧪 Tests

```bash
npm test
```

13 `node:test` cases cover: 20-payline integrity, wild-assisted leading runs, wild-only
and scatter lines, gap non-pays, golden-frame collection + Wild morphing, Blue Skull
upgrade, Green Skull tier jumps, Skull Wild scattering and golden collection, grid
invariants (golden frames only on reels 2–4, no Wilds on reel 1, valid tiers), base and
free trace consistency, multiplier carry-over, the 10,000× cap and the scatter award
formula. Current status: **13 / 13 passing**.

---

## 📝 Honest notes & approximations

This is a re-creation of the game's **mechanics and feel**, built from studying its
public behavior (5×3 grid, 20 paylines, cascading reels, golden frames with collected
multipliers that turn winners into Wilds, Blue/Green Skull upgrade effects, Skull Wild
scattering, sticky free-game multiplier, 15 free spins from 3 Scatters, 75× Buy
Feature and a 10,000× max-win cap). Some internals are deliberately our own:

- **Math model & RTP** are our own weighted-draw implementation tuned by simulation to
  land near 98% total RTP with a ~90% Buy Feature. They are not extracted from the
  original and will not match its exact par sheet, volatility or feature odds.
- **Art & animation** are original SVG/CSS/JS recreations in a fiesta style (guitar,
  maracas, sombrero, taco, calavera, royals, Wild, Skull Wild, Scatter, night-fiesta
  backgrounds) — not the original symbols, Spine rigs or textures.
- **Audio** is a procedural Web Audio soundtrack and SFX bank, not the original music
  or recordings.
- **Free-spin retrigger rule**, strong-skull threshold (30×) and celebration tiers
  (15× / 30× / 60× / 10,000×) follow our engine's interpretation of the published
  behaviour.
- **RNG:** browser `Math.random()`. No cryptographic RNG, no server, no auditing.

If you enjoy the original game, please play it at its official provider — and remember
that real-money gambling is risky and age-restricted.

---

## 🎨 Credits & licences

- **Concept inspiration:** *Bone Bone Fiesta* by Yellow Bat (all trademarks and original
  game rights belong to their respective owners).
- **Fonts:** *Lilita One* (© Juan Montoreano) and *Nunito* (© The Nunito Project Authors),
  both under the **SIL Open Font License 1.1** — licence texts are shipped alongside the
  WOFF2 files in `assets/fonts/` (`OFL-LilitaOne.txt`, `OFL-Nunito.txt`).
- **Code, vector art, backgrounds and synthesised audio in this repository:** created
  from scratch for this fan project. Please keep the fan-made / non-commercial context
  if you share or remix it.
