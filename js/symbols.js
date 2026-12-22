// Original vector artwork for the fan-made Bone Bone Fiesta clone.
// Every icon is hand-authored SVG — no third-party art or licensed assets.

export const SYMBOL_META = {
  M1: { name: 'Guitar', tier: 1, theme: 'gold', icon: 'guitar' },
  M2: { name: 'Maracas', tier: 2, theme: 'fiesta', icon: 'maracas' },
  M3: { name: 'Sombrero', tier: 3, theme: 'royal', icon: 'sombrero' },
  M4: { name: 'Taco', tier: 4, theme: 'sunset', icon: 'taco' },
  M5: { name: 'Calavera', tier: 5, theme: 'ocean', icon: 'skull' },
  A: { name: 'A', tier: 6, theme: 'amber', icon: 'A' },
  K: { name: 'K', tier: 6, theme: 'emerald', icon: 'K' },
  Q: { name: 'Q', tier: 6, theme: 'sapphire', icon: 'Q' },
  J: { name: 'J', tier: 6, theme: 'amethyst', icon: 'J' },
  WW: { name: 'Wild', tier: 0, theme: 'wild', icon: 'wild' },
  WW2: { name: 'Skull Wild', tier: 0, theme: 'skullwild', icon: 'skullwild' },
  C1: { name: 'Scatter', tier: 0, theme: 'scatter', icon: 'scatter' },
};

const GOLD = '#ffe27a';
const CREAM = '#fff6dc';

function flower(cx, cy, r, petal = '#ff9d1f', core = '#ffd85a') {
  return `<g transform="translate(${cx} ${cy})">
    <circle r="${r}" fill="${petal}"/>
    ${[0, 60, 120, 180, 240, 300]
      .map((a) => `<ellipse cx="0" cy="${-r * 0.62}" rx="${r * 0.42}" ry="${r * 0.62}" fill="${petal}" transform="rotate(${a})"/>`)
      .join('')}
    <circle r="${r * 0.34}" fill="${core}" stroke="#a34b00" stroke-width="1.2"/>
  </g>`;
}

function guitar() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="gBody" cx="42%" cy="35%" r="75%">
        <stop offset="0" stop-color="#ffe08a"/><stop offset=".55" stop-color="#f2a52f"/><stop offset="1" stop-color="#b5530b"/>
      </radialGradient>
      <linearGradient id="gNeck" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6b3415"/><stop offset="1" stop-color="#2d1407"/>
      </linearGradient>
    </defs>
    ${flower(22, 70, 9, '#ff7a1a')}
    ${flower(79, 66, 8, '#ffb52e')}
    ${flower(20, 47, 6, '#ffd04a')}
    <g transform="rotate(-32 50 50)">
      <rect x="45" y="22" width="10" height="54" rx="4" fill="url(#gNeck)" stroke="#1d0b04" stroke-width="1.5"/>
      <rect x="43" y="7" width="14" height="17" rx="3" fill="#4a200c" stroke="#1d0b04" stroke-width="1.5"/>
      ${[10, 14, 18, 22].map((y) => `<circle cx="41.5" cy="${y}" r="1.8" fill="${GOLD}"/><circle cx="58.5" cy="${y}" r="1.8" fill="${GOLD}"/>`).join('')}
      <ellipse cx="50" cy="67" rx="23" ry="18" fill="url(#gBody)" stroke="#5e2a08" stroke-width="2"/>
      <ellipse cx="50" cy="48" rx="17" ry="13" fill="url(#gBody)" stroke="#5e2a08" stroke-width="2"/>
      <ellipse cx="50" cy="55" rx="8" ry="7" fill="#2d1407" stroke="${GOLD}" stroke-width="1.6"/>
      <rect x="41" y="69" width="18" height="5" rx="2.5" fill="#3a1a08" stroke="${GOLD}" stroke-width="1"/>
      ${[47, 50, 53].map((x) => `<line x1="${x}" y1="10" x2="${x}" y2="69" stroke="#fff3c4" stroke-width=".8" opacity=".85"/>`).join('')}
      ${[0, 1, 2, 3, 4].map((i) => `<path d="M33 ${57 + i * 4} l4 -3 v6 z" fill="#ffe27a" opacity=".85"/><path d="M67 ${57 + i * 4} l-4 -3 v6 z" fill="#ffe27a" opacity=".85"/>`).join('')}
    </g>
  </svg>`;
}

function maracas() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="mEgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7d8f"/><stop offset="1" stop-color="#b3164c"/></linearGradient>
      <linearGradient id="mEgg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7af0e0"/><stop offset="1" stop-color="#0b8d86"/></linearGradient>
    </defs>
    <g transform="rotate(-28 38 58)">
      <ellipse cx="38" cy="60" rx="16" ry="22" fill="url(#mEgg)" stroke="#5d0b27" stroke-width="2"/>
      <path d="M23 58 q15 9 30 0 M25 68 q13 7 26 0 M28 46 q10 6 20 0" stroke="${GOLD}" stroke-width="2.4" fill="none"/>
      <rect x="33" y="19" width="10" height="24" rx="4" fill="#8b4a1c" stroke="#3f1b06" stroke-width="1.8"/>
      <path d="M36 19 q-6 -10 2 -13 q8 3 2 13" fill="#ffcf4a" stroke="#9b5a00" stroke-width="1.2"/>
    </g>
    <g transform="rotate(28 64 58)">
      <ellipse cx="64" cy="60" rx="16" ry="22" fill="url(#mEgg2)" stroke="#053c3b" stroke-width="2"/>
      <path d="M49 58 q15 9 30 0 M51 68 q13 7 26 0 M54 46 q10 6 20 0" stroke="${GOLD}" stroke-width="2.4" fill="none"/>
      <rect x="59" y="19" width="10" height="24" rx="4" fill="#8b4a1c" stroke="#3f1b06" stroke-width="1.8"/>
      <path d="M62 19 q-6 -10 2 -13 q8 3 2 13" fill="#ff7ab3" stroke="#8c1049" stroke-width="1.2"/>
    </g>
    ${flower(50, 82, 7, '#ffb52e')}
  </svg>`;
}

function sombrero() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="sHat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7b4bd6"/><stop offset="1" stop-color="#33146e"/></linearGradient>
      <linearGradient id="sBrim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a167a"/><stop offset=".5" stop-color="#8a55e8"/><stop offset="1" stop-color="#3a167a"/></linearGradient>
    </defs>
    <ellipse cx="50" cy="66" rx="42" ry="12" fill="url(#sBrim)" stroke="#1c083f" stroke-width="2.5"/>
    <ellipse cx="50" cy="64" rx="32" ry="8" fill="none" stroke="${GOLD}" stroke-width="2.6" stroke-dasharray="5 3"/>
    <path d="M28 62 Q30 24 50 20 Q70 24 72 62 Q50 70 28 62 Z" fill="url(#sHat)" stroke="#1c083f" stroke-width="2.5"/>
    <path d="M31 52 Q50 60 69 52" fill="none" stroke="#ffb52e" stroke-width="5"/>
    ${[36, 43, 50, 57, 64].map((x, i) => `<path d="M${x} ${55 - Math.abs(2 - i) * 0.6} l4 6 l-4 6 l-4 -6 z" fill="${i % 2 ? '#3fe0c9' : '#ff6b9e'}" opacity=".95"/>`).join('')}
    <path d="M38 30 Q50 22 62 30" fill="none" stroke="${GOLD}" stroke-width="2.2"/>
    ${flower(50, 29, 6.5, '#ff8a2a')}
  </svg>`;
}

function taco() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="tShell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe17c"/><stop offset="1" stop-color="#e0911e"/></linearGradient>
    </defs>
    <path d="M15 68 Q18 30 50 24 Q82 30 85 68 Q50 82 15 68 Z" fill="url(#tShell)" stroke="#6e3a05" stroke-width="2.5"/>
    <path d="M20 63 Q50 46 80 63" fill="none" stroke="#b96e10" stroke-width="3" stroke-dasharray="4 4"/>
    <path d="M20 58 Q28 40 40 36 Q34 48 36 56 Z" fill="#3fbf6b" stroke="#145a2d" stroke-width="1.5"/>
    <path d="M60 36 Q72 40 80 58 L66 56 Q68 46 60 36 Z" fill="#58d67f" stroke="#145a2d" stroke-width="1.5"/>
    <path d="M33 48 Q50 36 67 48 Q64 60 50 62 Q36 60 33 48 Z" fill="#e0472f" stroke="#701609" stroke-width="1.5"/>
    <path d="M40 46 l6 -6 M50 45 l0 -8 M60 46 l-6 -6" stroke="#ffd85a" stroke-width="2.4" stroke-linecap="round"/>
    ${[[42, 54], [52, 55], [59, 52], [47, 59]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5" height="3" rx="1" fill="#ffe9a8" transform="rotate(${x % 2 ? -18 : 16} ${x} ${y})"/>`).join('')}
    ${flower(27, 72, 6.5, '#ff9d1f')}
    ${flower(74, 72, 6, '#ff6b9e')}
  </svg>`;
}

function skull() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="skHead" cx="45%" cy="35%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9e4ff"/></radialGradient>
    </defs>
    <path d="M50 13 C28 13 17 29 17 47 C17 58 23 65 31 69 L31 81 Q31 88 39 88 L61 88 Q69 88 69 81 L69 69 C77 65 83 58 83 47 C83 29 72 13 50 13 Z" fill="url(#skHead)" stroke="#1f2a52" stroke-width="2.6"/>
    <ellipse cx="36" cy="47" rx="10" ry="11" fill="#ff4f9a" stroke="#5b1037" stroke-width="2"/>
    <ellipse cx="64" cy="47" rx="10" ry="11" fill="#27d6c4" stroke="#0a504c" stroke-width="2"/>
    <circle cx="36" cy="47" r="4.2" fill="#2a0d3d"/>
    <circle cx="64" cy="47" r="4.2" fill="#2a0d3d"/>
    <path d="M50 56 l-6 9 h12 z" fill="#2a0d3d"/>
    <path d="M29 72 h42" stroke="#1f2a52" stroke-width="2"/>
    ${[36, 43, 50, 57, 64].map((x, i) => `<line x1="${x}" y1="71" x2="${x}" y2="${i % 2 ? 79 : 81}" stroke="#1f2a52" stroke-width="2"/>`).join('')}
    <path d="M26 30 Q35 20 46 18 M74 30 Q65 20 54 18" fill="none" stroke="#ffcf4a" stroke-width="2.4" stroke-linecap="round"/>
    ${flower(50, 30, 5.5, '#ff9d1f')}
    ${[[24, 62], [76, 62], [50, 16]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${['#ffd85a', '#3fe0c9', '#ff6b9e'][i]}"/>`).join('')}
  </svg>`;
}

function royalLetter(letter) {
  const palette = {
    A: ['#ffd66b', '#c8580a', '#5b2200'],
    K: ['#8dffb0', '#0b8a4a', '#033a1e'],
    Q: ['#8fdcff', '#0b62b8', '#042452'],
    J: ['#f5a6ff', '#8a1fc7', '#390b57'],
  }[letter];
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="rl${letter}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${palette[0]}"/><stop offset=".55" stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/>
      </linearGradient>
    </defs>
    <g transform="rotate(-4 50 52)">
      <text x="50" y="78" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="900" font-size="74" fill="${palette[2]}" stroke="${palette[2]}" stroke-width="8" stroke-linejoin="round" opacity=".85">${letter}</text>
      <text x="50" y="76" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="900" font-size="74" fill="url(#rl${letter})" stroke="#fff7d6" stroke-width="2.2" stroke-linejoin="round">${letter}</text>
      <text x="50" y="76" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="900" font-size="74" fill="none" stroke="${palette[1]}" stroke-width="1" opacity=".8">${letter}</text>
    </g>
    ${[ [22, 22], [78, 22], [22, 82], [78, 82] ].map(([x, y]) => `<path d="M${x} ${y - 5} l5 5 l-5 5 l-5 -5 z" fill="${palette[0]}" opacity=".9"/>`).join('')}
    <path d="M25 85 q25 9 50 0" fill="none" stroke="${palette[0]}" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>
  </svg>`;
}

function wild() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="wBg" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#7338d9"/><stop offset="1" stop-color="#2b0c63"/></radialGradient>
      <linearGradient id="wText" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c8"/><stop offset="1" stop-color="#ffb21f"/></linearGradient>
    </defs>
    <circle cx="50" cy="48" r="37" fill="url(#wBg)" stroke="${GOLD}" stroke-width="3"/>
    <circle cx="50" cy="48" r="31" fill="none" stroke="#ff6bcb" stroke-width="2" stroke-dasharray="4 3"/>
    <path d="M50 18 l8 16 l17 3 l-12 13 l3 18 l-16 -8 l-16 8 l3 -18 l-12 -13 l17 -3 z" fill="#ffcf4a" stroke="#8b3a00" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="50" cy="49" r="7" fill="#ff4f9a" stroke="#fff" stroke-width="1.5"/>
    <rect x="15" y="68" width="70" height="19" rx="9.5" fill="#ff2d87" stroke="#5b0734" stroke-width="2.2"/>
    <text x="50" y="82" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="15" fill="url(#wText)" stroke="#5b0734" stroke-width="2.2" paint-order="stroke">WILD</text>
  </svg>`;
}

function skullwild() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="swStar" cx="50%" cy="40%" r="68%"><stop offset="0" stop-color="#ff85c8"/><stop offset=".6" stop-color="#e7298f"/><stop offset="1" stop-color="#7b0b56"/></radialGradient>
      <linearGradient id="swText" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9f8ff"/><stop offset="1" stop-color="#28a4ff"/></linearGradient>
    </defs>
    <path d="M50 6 L61 26 L84 24 L74 45 L90 60 L68 65 L62 87 L50 71 L38 87 L32 65 L10 60 L26 45 L16 24 L39 26 Z" fill="url(#swStar)" stroke="#ffe27a" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="30" cy="36" r="4" fill="#ffcf4a"/><circle cx="71" cy="34" r="3.2" fill="#3fe0c9"/><circle cx="76" cy="55" r="2.6" fill="#ffcf4a"/>
    <path d="M50 25 C37 25 31 34 31 44 C31 51 35 55 39 57 L39 64 Q39 68 44 68 L56 68 Q61 68 61 64 L61 57 C65 55 69 51 69 44 C69 34 63 25 50 25 Z" fill="#fff8e7" stroke="#54123f" stroke-width="2.2"/>
    <ellipse cx="42" cy="43" rx="5.2" ry="6" fill="#ff3f8e"/>
    <ellipse cx="58" cy="43" rx="5.2" ry="6" fill="#20c9c0"/>
    <path d="M50 49 l-3.5 5 h7 z" fill="#3a104a"/>
    <path d="M43 61 h14 M46 61 v5 M50 61 v5 M54 61 v5" stroke="#54123f" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="13" y="68" width="74" height="21" rx="10" fill="#ffb21f" stroke="#5a2600" stroke-width="2.4"/>
    <rect x="16" y="70.5" width="68" height="16" rx="8" fill="#ff2b7e" stroke="#fff3b0" stroke-width="1.2"/>
    <text x="50" y="83" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="13.5" fill="url(#swText)" stroke="#3c0b3a" stroke-width="2.4" paint-order="stroke">WILD</text>
  </svg>`;
}

function scatter() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="cCandle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c2"/><stop offset="1" stop-color="#e9a32f"/></linearGradient>
      <radialGradient id="cGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6b0" stop-opacity=".95"/><stop offset="1" stop-color="#ff9d1f" stop-opacity="0"/></radialGradient>
    </defs>
    <circle cx="50" cy="44" r="36" fill="url(#cGlow)"/>
    <rect x="38" y="46" width="24" height="36" rx="6" fill="url(#cCandle)" stroke="#6b3604" stroke-width="2.2"/>
    <path d="M38 56 q6 5 12 0 q6 -5 12 0" fill="none" stroke="#e0452f" stroke-width="3"/>
    <path d="M38 66 q6 5 12 0 q6 -5 12 0" fill="none" stroke="#2bb8a8" stroke-width="3"/>
    <ellipse cx="50" cy="46" rx="12.5" ry="4" fill="#fff3c4" stroke="#6b3604" stroke-width="2"/>
    <path d="M50 13 Q60 28 56 38 Q53 44 50 44 Q47 44 44 38 Q40 28 50 13 Z" fill="#ff7a1a" stroke="#9b2a00" stroke-width="1.8"/>
    <path d="M50 24 Q55 33 53 39 Q51 42 50 42 Q49 42 47 39 Q45 33 50 24 Z" fill="#ffe76b"/>
    <rect x="11" y="68" width="78" height="21" rx="10.5" fill="#c21f3a" stroke="#ffe27a" stroke-width="2.6"/>
    <text x="50" y="83" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="12.5" fill="#fff3c4" stroke="#5d0a16" stroke-width="2.2" paint-order="stroke">SCATTER</text>
    ${flower(22, 58, 6.5, '#ff9d1f')}
    ${flower(79, 56, 6, '#ff6b9e')}
  </svg>`;
}

const ICON_BUILDERS = {
  guitar, maracas, sombrero, taco, skull, wild, skullwild, scatter,
  A: () => royalLetter('A'),
  K: () => royalLetter('K'),
  Q: () => royalLetter('Q'),
  J: () => royalLetter('J'),
};

export const SYMBOL_LABELS = {
  M1: 'Guitar', M2: 'Maracas', M3: 'Sombrero', M4: 'Taco', M5: 'Calavera',
  A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', WW: 'Wild', WW2: 'Skull Wild', C1: 'Scatter',
};

let svgUid = 0;

// Each inline SVG gets unique gradient ids so multiple copies can coexist safely.
export function symbolSVG(id) {
  const meta = SYMBOL_META[id];
  if (!meta) return '';
  const raw = ICON_BUILDERS[meta.icon]();
  const suffix = `u${(svgUid += 1)}`;
  return raw
    .replace(/id="([^"]+)"/g, (_, name) => `id="${name}_${suffix}"`)
    .replace(/url\(#([^)]+)\)/g, (_, name) => `url(#${name}_${suffix})`);
}

// Small standalone emblem used in paytable / info rows.
export function symbolBadge(id, extraClass = '', mult = 0) {
  const meta = SYMBOL_META[id] || SYMBOL_META.M5;
  return `<div class="symbol-tile sym-${id} theme-${meta.theme} ${extraClass}" data-symbol="${id}">
    <div class="tile-pattern"></div>
    <div class="tile-icon">${symbolSVG(id)}</div>
    ${mult ? `<div class="mult-badge">×${mult}</div>` : ''}
  </div>`;
}
