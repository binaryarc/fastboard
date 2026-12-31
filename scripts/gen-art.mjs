// 게임 아이콘·세팅 도식·예시 진행의 동물 플레이어를 평평한 SVG로 그린다(ADR-015).
// 색이나 배치를 바꾸면 `node scripts/gen-art.mjs`를 다시 실행하고, 이어서 `node scripts/gen-og.mjs`를 실행한다.
// 세팅 도식의 좌표는 src/data/games/<게임>.json의 markers와 같은 1200×800 좌표계다. 구성물 이름은 그림에 글자로 넣지 않는다(ADR-009).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { THEMES, mix } from '../src/lib/themes.ts';

const root = new URL('../', import.meta.url).pathname;
const GLYPHS = JSON.parse(await readFile(`${root}scripts/glyphs.json`, 'utf-8'));

const INK = '#1d2422';
const WHITE = '#ffffff';
const TILE = '#f4ecd6';
const C = { red: '#cf3f3b', blue: '#2f6fd0', green: '#2a8050', yellow: '#e9b72a', purple: '#7b4fa0', orange: '#e07b1a', black: '#23262b', gray: '#8b918d', brown: '#8b5a2b', teal: '#147f7b' };

// ── 모양 ──
const n = (v) => String(Math.round(v * 10) / 10);
const at = (x, y, s, { rot = 0, k = 1 } = {}) =>
  `<g transform="translate(${n(x)} ${n(y)})${rot ? ` rotate(${n(rot)})` : ''}${k !== 1 ? ` scale(${k})` : ''}">${s}</g>`;
/** 가운데가 (x, y)인 네모 */
const box = (w, h, fill, { r = 0, x = 0, y = 0, extra = '' } = {}) =>
  `<rect x="${n(x - w / 2)}" y="${n(y - h / 2)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${r}"` : ''} fill="${fill}"${extra}/>`;
const dot = (x, y, r, fill, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${extra}/>`;
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const line = (d, color = INK, w = 4, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;
const NO = ' stroke="none"';
/** 제목 글꼴로 적은 숫자. 가운데 맞춤 */
const text = (s, size, fill, { x = 0, y = 0, rot = 0 } = {}) => {
  const k = size / 100;
  const chars = [...String(s)].map((c) => GLYPHS[c]);
  let cx = -chars.reduce((sum, g) => sum + g[0], 0) / 2;
  const d = chars.map(([w, p]) => {
    const g = `<path transform="translate(${n(cx)} 34)" d="${p}"/>`;
    cx += w;
    return g;
  });
  return `<g transform="translate(${n(x)} ${n(y)})${rot ? ` rotate(${rot})` : ''} scale(${k})" fill="${fill}" stroke="none">${d.join('')}</g>`;
};
const times = (count, f) => Array.from({ length: count }, (_, i) => f(i)).join('');

// ── 구성물 ──
const card = (w, h, fill, inner = '', r = 8) => box(w, h, fill, { r }) + inner;
/** 위에서 비스듬히 본 카드 더미 */
const deck = (w, h, fill, inner = '', layers = 3) =>
  times(layers, (i) => box(w, h, i === layers - 1 ? fill : WHITE, { r: 8, x: -(layers - 1 - i) * 6, y: (layers - 1 - i) * 6 })) + inner;
/** 부채꼴 손패. face(i)는 카드 한 장의 색과 그림 */
const fan = (count, w, h, step, radius, face) =>
  times(count, (i) => {
    const { fill, inner = '' } = face(i);
    return `<g transform="rotate(${n((i - (count - 1) / 2) * step)} 0 ${radius})">${card(w, h, fill, inner)}</g>`;
  });
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const die = (size, value, fill = WHITE, ink = INK) =>
  box(size, size, fill, { r: size * 0.18 }) + PIPS[value].map(([x, y]) => dot(x * size * 0.27, y * size * 0.27, size * 0.095, ink, NO)).join('');
const coin = (r, fill, inner = '') => dot(0, 0, r, fill) + dot(0, 0, r * 0.68, 'none') + inner;
const pawn = (fill) => path('M-18 26 Q-18 6 -8 -2 A14 14 0 1 1 8 -2 Q18 6 18 26 Z', fill);
const camel = (fill) =>
  path('M-28 22 V-2 Q-28 -10 -20 -10 H-14 Q-10 -24 0 -24 Q9 -24 12 -10 L15 -12 V-19 Q15 -26 22 -26 H33 V-16 H26 V0 Q26 7 20 8 V22 H9 V9 H-14 V22 Z', fill);
const pyramid = (w, light, dark) =>
  path(`M0 ${-w * 0.42} L${w * 0.14} ${w * 0.42} H${-w * 0.5} Z`, light) + path(`M0 ${-w * 0.42} L${w * 0.5} ${w * 0.42} H${w * 0.14} Z`, dark);
const ox = (fill, detail) =>
  path('M-44 -34 Q-40 -12 -20 -14 Q0 -20 20 -14 Q40 -12 44 -34 Q54 -4 26 2 L20 30 Q18 40 0 40 Q-18 40 -20 30 L-26 2 Q-54 -4 -44 -34 Z', fill) +
  dot(-10, 6, 4.5, detail, NO) + dot(10, 6, 4.5, detail, NO) + dot(-7, 27, 3.5, detail, NO) + dot(7, 27, 3.5, detail, NO);
const egg = (fill, speck) =>
  path('M0 -26 C13 -26 20 -4 20 8 A20 18 0 0 1 -20 8 C-20 -4 -13 -26 0 -26 Z', fill) + dot(-6, -4, 2.6, speck, NO) + dot(7, 4, 3, speck, NO) + dot(-4, 13, 2.4, speck, NO) + dot(4, -13, 2, speck, NO);
const wagon = (fill, k = 1) =>
  `<g transform="scale(${k})">${box(46, 20, fill, { r: 4 })}${dot(-13, 12, 5, INK, NO)}${dot(13, 12, 5, INK, NO)}</g>`;
/** 보석: 위에서 본 팔각 커팅 */
const gem = (r, fill) => {
  const oct = (q) => times(8, (i) => `${i ? 'L' : 'M'}${n(Math.cos(((i + 0.5) * Math.PI) / 4) * q)} ${n(Math.sin(((i + 0.5) * Math.PI) / 4) * q)} `);
  return path(`${oct(r)}Z`, fill) + path(`${oct(r * 0.55)}Z`, mix(WHITE, fill, 0.45), NO);
};
const pencil = () => box(16, 150, C.yellow, { r: 2 }) + path('M-8 75 H8 L0 98 Z', '#f0d9b5') + box(16, 16, C.red, { y: -76, r: 3 });
/** 줄이 그어진 기록지 */
const sheet = (w, h, cols = 3, rows = 7) =>
  box(w, h, WHITE, { r: 3 }) +
  times(rows, (i) => line(`M${-w / 2 + 12} ${n(-h / 2 + ((i + 1) * h) / (rows + 1))}H${w / 2 - 12}`, '#9aa39e', 3)) +
  times(cols, (i) => line(`M${n(-w / 2 + ((i + 1) * w) / (cols + 1))} ${-h / 2 + 12}V${h / 2 - 12}`, '#9aa39e', 3));

// ── 아이콘(96×96). 바탕은 상자 색이라 상자 위에 올리면 그림만 보인다 ──
const ICONS = {
  'camel-up': (t) => at(47, 32, camel(WHITE), { k: 1.05 }) + at(47, 67, camel(t.ink), { k: 1.05 }),
  clue: () =>
    at(30, 30, box(24, 36, C.red, { r: 3 }), { rot: -14 }) + at(48, 27, box(24, 36, C.yellow, { r: 3 })) + at(66, 30, box(24, 36, C.blue, { r: 3 }), { rot: 14 }) +
    box(72, 46, WHITE, { x: 48, y: 61, r: 3 }) + path('M12 40 L48 66 L84 40 V38 H12 Z', '#cfdad4') + dot(48, 64, 7, C.red),
  decrypto: () => at(51, 40, box(70, 40, '#b3322f', { r: 5 }), { rot: -7 }) + at(47, 54, box(74, 42, WHITE, { r: 5 }) + text('314', 38, INK)),
  'flip-seven': (t) =>
    at(34, 50, box(40, 58, WHITE, { r: 5 }) + text('12', 26, '#b9b3ad'), { rot: -16 }) + at(57, 47, box(46, 66, t.ink, { r: 5 }) + text('7', 54, WHITE), { rot: 8 }),
  'lost-cities': (t) =>
    [['4', 27], ['7', 46], ['10', 65]].map(([s, y]) => at(48, y, box(52, 44, '#f2c230', { r: 4, extra: ` stroke="${t.ink}" stroke-width="2.5"` }) + text(s, 20, t.ink, { y: s === '10' ? 0 : -12 }))).join(''),
  rummikub: () =>
    ['#bf3733', '#2560bd', INK].map((c, i) => at(21 + i * 27, 46, box(25, 38, TILE, { r: 4 }) + text('7', 30, c, { y: -1 }))).join('') + box(86, 9, '#c9964f', { x: 48, y: 72, r: 2 }),
  'seven-wonders': (t) =>
    path('M10 36 L48 14 L86 36 V41 H10 Z', WHITE) + times(4, (i) => box(9, 32, WHITE, { x: 21 + i * 18, y: 59 })) + box(76, 6, WHITE, { x: 48, y: 78 }) + dot(48, 30, 5, t.ink),
  'seven-wonders-duel': () => {
    const temple = (fill) => path('M-20 -12 L0 -26 L20 -12 V-7 H-20 Z', fill) + times(3, (i) => box(7, 26, fill, { x: -13 + i * 13, y: 9 })) + box(40, 6, fill, { y: 26 });
    return at(26, 37, temple(WHITE), { k: 0.95 }) + at(70, 37, temple('#f0c36a'), { k: 0.95 }) + at(48, 76, box(82, 5, WHITE, { r: 2 }) + dot(0, 0, 8, '#d93a33'));
  },
  'six-nimmt': (t) => at(48, 48, ox(WHITE, t.box), { k: 0.88 }),
  'skull-king': (t) =>
    path('M24 32 L19 12 L35 21 L48 8 L61 21 L77 12 L72 32 Z', C.yellow) + path('M20 54 A28 24 0 0 1 76 54 Q76 66 64 69 V80 H32 V69 Q20 66 20 54 Z', WHITE) +
    dot(37, 55, 7.5, t.box) + dot(59, 55, 7.5, t.box) + path('M48 61 L52 68 H44 Z', t.box) + path('M42 73 V80 M48 73 V80 M54 73 V80', 'none', ` stroke="${t.box}" stroke-width="3"`),
  splendor: () => at(33, 36, gem(21, '#57b98a')) + at(66, 40, gem(17, '#e8746f')) + at(48, 69, gem(18, '#7fb2f0')),
  tichu: () =>
    at(48, 56, [['5', -30, INK], ['K', 30, INK], ['10', 0, C.red]].map(([s, a, c]) => `<g transform="rotate(${a} 0 40)">${box(33, 48, WHITE, { r: 4, extra: ' stroke="#ab1f2a" stroke-width="2.5"' })}${text(s, 26, c, { y: -7 })}</g>`).join('')),
  'ticket-to-ride': (t) =>
    path('M14 34 H50 V46 H62 V26 H58 V20 H76 V26 H72 V46 H80 Q86 46 86 54 V66 H14 Z', '#8a2332') + box(18, 12, t.box, { x: 30, y: 45 }) +
    dot(28, 68, 9, t.ink) + dot(50, 68, 9, t.ink) + dot(73, 68, 9, t.ink) + box(84, 4, t.ink, { x: 48, y: 81 }),
  uno: () =>
    at(48, 58, [[C.red, -27], [C.blue, -9], [C.green, 9], [INK, 27]].map(([c, a]) => `<g transform="rotate(${a} 0 40)">${box(30, 48, c, { r: 4, extra: ' stroke="#fff" stroke-width="3"' })}${a === 27 ? text('+4', 20, WHITE, { y: -8 }) : ''}</g>`).join('')),
  wingspan: (t) => at(28, 44, egg('#fff', '#8b5a2b'), { rot: -14, k: 0.95 }) + at(66, 44, egg('#6fa3c4', '#fff'), { rot: 14, k: 0.95 }) + at(47, 38, egg('#e8c79a', '#8b5a2b'), { k: 1.05 }) + path('M8 56 H88 Q84 82 48 82 Q12 82 8 56 Z', '#8b5a2b') + line('M20 65 L40 72 M36 63 L64 71 M58 64 L76 68', t.box, 3),
  'yacht-dice': (t) => at(34, 38, die(40, 5, WHITE, t.box), { rot: -12 }) + at(64, 62, die(40, 6, WHITE, t.box), { rot: 10 }),
};

// ── 세팅 도식(1200×800) ──
const SETUPS = {
  'camel-up': () => {
    const colors = [C.blue, C.green, C.red, C.yellow, C.purple];
    const ring = [...times5((i) => [0, i]), [1, 4], [2, 4], [3, 4], ...times5((i) => [4, 4 - i]), [3, 0], [2, 0], [1, 0]];
    const pos = ([r, c]) => [380 + (c - 2) * 122, 270 + r * 104];
    const cell = (k) => pos(ring[k - 1]);
    const put = (k, fills) => fills.map((f, i) => at(cell(k)[0] + 6, cell(k)[1] + 18 - i * 32, camel(f), { k: 0.82 })).join('');
    return (
      at(380, 400, box(690, 720, '#f3cf8b', { r: 10 })) +
      colors.map((c, i) => at(380 + (i - 2) * 122, 132, deck(78, 96, c, text('5', 58, WHITE)))).join('') +
      ring.map((p, i) => at(...pos(p), box(112, 94, '#fff4d9', { r: 8 }) + text(i + 1, 28, '#8a6a3a', { x: -36, y: -28 }))).join('') +
      line('M75 322 H197', C.red, 9) +
      put(1, [C.green]) + put(2, [C.blue, C.yellow]) + put(3, [C.purple, C.red]) +
      at(cell(16)[0] + 6, cell(16)[1] + 18, `<g transform="scale(-1 1)">${camel(C.black)}</g>`, { k: 0.95 }) + at(cell(15)[0] + 6, cell(15)[1] + 18, `<g transform="scale(-1 1)">${camel(WHITE)}</g>`, { k: 0.95 }) +
      at(380, 480, pyramid(190, '#e9a13b', '#c47a1f')) +
      [[800, 0, 5], [860, 1, 4], [920, 2, 3]].map(([x, k, h]) => times(h, (i) => at(x, 150 - i * 12, `<ellipse rx="27" ry="12" fill="${['#d9b44a', '#c9cdca', '#cf8a5a'][k]}"/>`))).join('') +
      at(1090, 130, deck(100, 100, '#f3cf8b', pyramid(62, '#e9a13b', '#c47a1f'), 5)) +
      times(3, (i) => at(890 + i * 76, 320, coin(32, '#d9b44a', text('1', 40, INK)))) +
      at(965, 500, fan(5, 92, 134, 13, 190, (i) => ({ fill: [C.blue, C.green, C.red, C.yellow, C.purple][i], inner: at(-14, -26, camel(WHITE), { k: 0.62 }) }))) +
      at(965, 690, box(150, 84, '#fff4d9', { r: 8 }) + text('+1', 60, C.green))
    );
  },
  clue: () => {
    const rooms = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 1, 0], [2, 1, 1], [0, 2, 0], [0, 3, 0], [1, 3, 0], [2, 3, 0]];
    const fills = ['#e9d7b4', '#cfdcea', '#d6e6cf', '#ecd3cd', '#e3d6ea', '#e9d7b4', '#cfdcea', '#ecd3cd', '#d6e6cf'];
    const tools = {
      0: line('M-22 18 L14 -16 M8 -26 L24 -10', INK, 9), // 단검
      1: line('M-20 0 H20 M20 0 V22', INK, 11), // 파이프
      2: `<circle r="18" fill="none" stroke="${C.brown}" stroke-width="9"/>`, // 밧줄
      4: line('M0 24 V-6 M-16 -6 H16 M-14 24 H14 M0 -8 V-22', INK, 8), // 촛대
      6: line('M-18 20 L10 -8 M10 -8 L6 -24 M10 -8 L26 -6', INK, 9), // 렌치
      8: line('M-22 -8 H22 M-14 -6 V18', INK, 12), // 권총
    };
    const place = ([c, r, tall]) => [414 + c * 186, 132 + r * 136 + (tall ? 68 : 0)];
    const me = (x, y, rot) => at(x, y, fan(6, 84, 124, 7, 230, () => ({ fill: '#17463a' })), { rot });
    return (
      at(600, 336, box(590, 574, '#f7f1e2', { r: 6 })) +
      rooms.map((r, i) => at(...place(r), box(166, r[2] ? 252 : 116, fills[i]) + (tools[i] ?? ''))).join('') +
      at(600, 336, box(170, 236, '#dcd3bd') + box(116, 78, C.black, { r: 3 }) + line('M-58 -38 L0 10 L58 -38', WHITE, 4) + dot(0, 8, 9, C.red)) +
      [[507, 40, C.red], [693, 40, C.yellow], [298, 336, WHITE], [902, 404, C.green], [507, 632, C.blue], [820, 632, C.purple]].map(([x, y, c]) => at(x, y, pawn(c), { k: 0.95 })).join('') +
      me(145, 250, 0) + me(1055, 280, 0) + at(145, 450, sheet(110, 150)) + at(1055, 480, sheet(110, 150)) +
      me(340, 730, 0) + at(640, 714, sheet(110, 150)) + at(730, 706, pencil(), { k: 0.8 }) +
      at(1030, 74, die(56, 5), { rot: -10 }) + at(1104, 92, die(56, 3), { rot: 14 })
    );
  },
  decrypto: () => {
    const screen = (x, fill, line_) =>
      at(x, 130, path('M-250 -104 L-206 -84 H206 L250 -104 V96 L206 104 H-206 L-250 96 Z', fill) + times(4, (i) => at(-150 + i * 100, 14, box(84, 116, WHITE, { r: 5 }) + line('M-24 0 H24', '#9aa39e', 7)) + text(i + 1, 34, line_, { x: -150 + i * 100, y: -62 })));
    const code = (x, fill, s) => at(x - 70, 290, deck(108, 72, fill)) + at(x + 76, 290, card(120, 76, WHITE, text(s, 52, INK)));
    const note = (x) => at(x, 498, sheet(330, 236, 1, 3) + times(4, (r) => times(2, (c) => text(r * 2 + c + 1, 30, INK, { x: -142 + c * 164, y: -88 + r * 59 }) + line(`M${-114 + c * 164} ${-80 + r * 59}h100`, '#c9cfcb', 3))));
    return (
      screen(290, WHITE, INK) + screen(910, C.black, WHITE) + at(605, 104, deck(84, 116, '#f4ecd6', line('M-22 0 H22', '#9aa39e', 7))) +
      code(280, WHITE, '314') + code(906, C.black, '241') +
      at(600, 288, path('M-38 -62 H38 V-54 Q38 -20 8 0 Q38 20 38 54 V62 H-38 V54 Q-38 20 -8 0 Q-38 -20 -38 -54 Z', '#e4f0f2') + path('M-26 54 Q-20 30 0 26 Q20 30 26 54 Z', '#e0a83a', NO) + box(96, 14, C.brown, { y: -66, r: 4 }) + box(96, 14, C.brown, { y: 66, r: 4 })) +
      note(252) + note(948) +
      times(4, (i) => at(486 + i * 76, 450, coin(32, WHITE)) + at(486 + i * 76, 546, coin(32, C.black) + dot(0, 0, 21, 'none', ' stroke="#fff"'))) +
      at(600, 716, box(1070, 128, WHITE, { r: 3 }) + times(3, (i) => line(`M${-267.5 + i * 267.5} -64 V64`)) + line('M-535 -24 H535') + times(4, (i) => text(i + 1, 32, INK, { x: -401 + i * 267.5, y: -44 })))
    );
  },
  'flip-seven': () => {
    const back = '#a5303a';
    const face = (s, fill = WHITE, ink = INK) => card(136, 192, fill, box(108, 164, 'none', { r: 6, extra: ` stroke="${ink}" stroke-width="3"` }) + text(s, 92, ink), 12);
    return (
      at(494, 398, deck(146, 206, back, box(108, 168, 'none', { r: 8, extra: ' stroke="#fff" stroke-width="5"' }) + text('7', 110, WHITE), 6)) +
      at(712, 398, `<rect x="-73" y="-103" width="146" height="206" rx="12" fill="none" stroke="#9aa39e" stroke-width="4" stroke-dasharray="14 11"/>`) +
      at(600, 690, face('8')) + at(600, 108, face('5'), { rot: 180 }) + at(150, 398, face('12'), { rot: 90 }) + at(1050, 398, face('+4', '#f3a53a'), { rot: -90 }) +
      at(1022, 690, sheet(130, 160, 3, 6)) + at(1114, 684, pencil(), { k: 0.9 })
    );
  },
  'lost-cities': () => {
    const colors = ['#e9b72a', C.blue, WHITE, C.green, C.red];
    const hand = (rot, y) => at(520, y, fan(8, 96, 144, 7, 330, () => ({ fill: '#6a4a26', inner: dot(0, 0, 26, '#f3e3bd') + path('M0 -20 L6 0 L0 20 L-6 0 Z', C.red) })), { rot });
    const slot = (x, y) => `<rect x="${x - 62}" y="${y - 38}" width="124" height="76" rx="8" fill="none" stroke="#7f8f97" stroke-width="4" stroke-dasharray="12 10"/>`;
    return (
      at(520, 400, box(850, 182, '#7a5230', { r: 8 })) +
      colors.map((c, i) => at(520 + (i - 2) * 164, 400, box(130, 150, mix(c, WHITE, 0.45), { r: 4 }) + dot(0, 0, 34, c) + path('M-18 14 L-6 -12 L4 4 L10 -4 L20 14 Z', c === WHITE ? '#9aa39e' : WHITE))).join('') +
      times(5, (i) => slot(520 + (i - 2) * 164, 556) + slot(520 + (i - 2) * 164, 244)) +
      hand(0, 700) + hand(180, 100) +
      at(1072, 400, deck(128, 188, '#6a4a26', dot(0, 0, 38, '#f3e3bd') + path('M0 -30 L9 0 L0 30 L-9 0 Z', C.red), 6)) +
      at(1052, 690, sheet(130, 150, 2, 4)) + at(1144, 684, pencil(), { k: 0.85 })
    );
  },
  rummikub: () => {
    const nums = [1, 2, 3, 7, 8, 9, 10, 4, 4, 11, 12, 13, 5, 6];
    const cols = ['#bf3733', '#bf3733', '#bf3733', '#2560bd', '#2560bd', '#2560bd', '#2560bd', INK, '#ad4e00', '#ad4e00', '#ad4e00', '#ad4e00', INK, INK];
    const rack = (face) => box(500, 40, '#3c6fb0', { y: 24, r: 6 }) + times(14, (i) => at(-221 + i * 34, -8, box(31, 46, TILE, { r: 4 }) + (face ? text(nums[i], nums[i] > 9 ? 25 : 31, cols[i]) : '')));
    return (
      times(50, (i) => at(425 + (i % 10) * 39 + ((i * 37) % 13) - 6, 268 + Math.floor(i / 10) * 60 + ((i * 53) % 17) - 8, box(36, 50, TILE, { r: 4 }), { rot: ((i * 71) % 60) - 30 })) +
      at(600, 690, rack(true)) + at(600, 80, rack(false), { rot: 180 }) + at(100, 390, rack(false), { rot: 90 }) + at(1100, 390, rack(false), { rot: -90 })
    );
  },
  'seven-wonders': () => {
    const seat = (x, y, fill) =>
      at(x, y, box(300, 142, fill, { r: 6 }) + path('M-120 -14 L-70 -52 L-20 -14 Z', WHITE) + times(3, (i) => box(14, 26, WHITE, { x: -104 + i * 34, y: 0 })) + times(3, (i) => box(74, 34, '#fff4d9', { x: -96 + i * 96, y: 46, r: 3 }))) +
      times(3, (i) => at(x - 60 + i * 58, y - 106, coin(24, '#e9b72a'))) +
      at(x + 272, y + 6, fan(7, 76, 116, 7, 210, () => ({ fill: '#a0673b' })));
    return (
      seat(176, 170, '#6fa3c4') + seat(776, 170, '#8fb277') + seat(466, 672, '#d08a5c') +
      [['I', '#a0673b', 296], ['II', '#6f93bd', 424], ['III', '#7b4fa0', 552]].map(([s, c, x]) => at(x, 400, deck(98, 146, c, text(s, 58, WHITE)))).join('') +
      [[0, 0], [44, -14], [-40, 16], [12, 38], [54, 34], [-24, -34], [20, -46]].map(([dx, dy]) => at(730 + dx, 398 + dy, coin(27, '#e9b72a'))).join('') +
      [[0, 0], [38, 18], [-26, 26], [16, -32]].map(([dx, dy], i) => at(906 + dx, 396 + dy, path('M-21 -23 H21 V6 Q21 20 0 28 Q-21 20 -21 6 Z', C.red) + text(i ? 1 : 3, 28, WHITE))).join('')
    );
  },
  'seven-wonders-duel': () => {
    const S = 42; // 군사 트랙 한 칸
    const sum = [3, 3, 1];
    const wonders = (x) => ['#d9a94a', '#4f86a8', '#5b8f5e', '#b0603c'].map((c, i) =>
      at(x, 340 + i * 86, box(200, 78, c, { r: 5 }) + at(-20, 4, path('M-44 22 L-14 -22 L16 22 Z', WHITE) + path('M-2 22 L18 -8 L38 22 Z', '#f3ead3')) + box(30, 70, mix(c, INK, 0.7), { x: 82, r: 3 }))).join('') +
      sum.map((v, i) => at(x - 56 + i * 56, 706, coin(v === 1 ? 23 : 28, v === 1 ? '#c9cdca' : '#d9b44a', text(v, 30, INK)))).join('');
    const tops = [C.brown, C.blue, C.green, '#e9b72a', C.red, C.gray];
    const front = (k) => card(78, 112, WHITE, path('M-39 -48 Q-39 -56 -31 -56 H31 Q39 -56 39 -48 V-26 H-39 Z', tops[k % 6]));
    const rows = [2, 3, 4, 5, 6];
    const token = (z, v) => at(600 + z * S, 250, box(v === 5 ? 92 : 78, 38, C.red, { r: 3 }) + text(v, 30, WHITE));
    return (
      at(600, 92, box(452, 110, '#2a6b57', { r: 10 })) + times(5, (i) => at(432 + i * 84, 86, dot(0, 0, 34, '#3d9a63') + dot(0, 0, 24, '#f3ead3'))) +
      path('M160 214 L200 146 H1000 L1040 214 L1000 282 H200 Z', '#e8b37a') + times(19, (i) => `<ellipse cx="${600 + (i - 9) * S}" cy="190" rx="16" ry="26" fill="#f7e3c4" stroke-width="2.5"/>`) +
      [-8.5, -5.5, -2.5, -0.5, 0.5, 2.5, 5.5, 8.5].map((z) => line(`M${600 + z * S} 152 V276`, '#8f4a22', 3, ' stroke-dasharray="6 9"')).join('') +
      token(-7, 5) + token(-4, 2) + token(4, 2) + token(7, 5) + text(2, 28, '#2a6b57', { x: 600 - 1.5 * S, y: 250 }) + text(2, 28, '#2a6b57', { x: 600 + 1.5 * S, y: 250 }) +
      at(600, 192, pawn(C.red), { k: 1.15 }) +
      rows.map((count, r) => times(count, (i) => at(600 + (i - (count - 1) / 2) * 90, 408 + r * 71, r % 2 ? card(78, 112, '#b9683a', text('I', 46, '#f3ead3')) : front(i * 2 + r)))).join('') +
      wonders(136) + wonders(1064) +
      at(56, 96, deck(72, 104, '#3f7fa8', text('II', 36, WHITE))) + at(142, 96, deck(72, 104, '#9a6aa8', text('III', 36, WHITE))) +
      [[1080, 100, 3], [1132, 84, 6], [1112, 134, 1]].map(([x, y, v]) => at(x, y, coin(28, v === 6 ? '#b5714a' : v === 3 ? '#d9b44a' : '#c9cdca', text(v, 30, INK)))).join('')
    );
  },
  'six-nimmt': () => {
    const hand = (rot, x, y) => at(x, y, fan(10, 86, 128, 7, 300, () => ({ fill: '#b8185a', inner: at(0, 0, ox(WHITE, '#b8185a'), { k: 0.5 }) })), { rot });
    return (
      times(4, (r) => times(4, (c) => at(500 + c * 104, 166 + r * 152, `<rect x="-42" y="-62" width="84" height="124" rx="8" fill="none" stroke="#9aa39e" stroke-width="4" stroke-dasharray="12 10"/>`))) +
      [12, 37, 58, 90].map((v, r) => at(395, 166 + r * 152, card(88, 130, WHITE, text(v, 50, INK, { y: -18 }) + (v % 10 ? at(0, 36, ox(C.red, WHITE), { k: 0.42 }) : times(3, (i) => at(-25 + i * 25, 36, ox(C.red, WHITE), { k: 0.24 })))))).join('') +
      at(250, 394, deck(92, 134, '#b8185a', at(0, 0, ox(WHITE, '#b8185a'), { k: 0.62 }), 4)) +
      hand(0, 600, 762) + hand(180, 600, 26) + hand(90, 76, 394) + hand(-90, 1110, 394)
    );
  },
  'skull-king': () => {
    const back = (k) => at(0, 0, path('M-22 -8 A22 19 0 0 1 22 -8 Q22 2 12 5 V14 H-12 V5 Q-22 2 -22 -8 Z', WHITE) + dot(-8, -7, 5.5, '#1b2f5b', NO) + dot(8, -7, 5.5, '#1b2f5b', NO), { k });
    const seat =
      at(-150, 0, card(100, 144, '#f4ecd6', times(5, (i) => line(`M-32 ${-46 + i * 23} H32`, '#9aa39e', 6)))) + at(0, 0, card(100, 144, '#1b2f5b', back(1.2))) +
      at(128, 4, card(80, 118, C.purple, text('1', 62, WHITE)), { rot: -9 }) + at(182, 4, card(80, 118, '#e9b72a', text('0', 62, INK)), { rot: 9 });
    return (
      at(470, 388, deck(116, 168, '#1b2f5b', back(1.5), 5)) + at(600, 690, seat) + at(600, 96, seat, { rot: 180 }) + at(128, 400, seat, { rot: 90 }) + at(1072, 400, seat, { rot: -90 }) +
      at(690, 388, box(210, 176, '#d8b98a', { r: 6 }) + box(174, 140, '#c49e68', { r: 3 }) + deck(84, 116, '#6f7470', back(1)))
    );
  },
  splendor: () => {
    const G = ['#2a8050', '#2f6fd0', '#cf3f3b', '#f4f1ea', '#23262b'];
    const levels = [['#2f6fd0', 3], ['#e9b72a', 2], ['#2a8050', 1]];
    return (
      times(5, (i) => at(300 + i * 150, 78, box(118, 118, '#e3d6ea', { r: 6 }) + path('M-24 24 L-30 -14 L-12 0 L0 -24 L12 0 L30 -14 L24 24 Z', '#e9b72a') + text('3', 34, INK, { x: -40, y: -36 }))) +
      levels.map(([c, k], r) => at(130, 250 + r * 206, deck(122, 172, c, times(k, (i) => dot((i - (k - 1) / 2) * 26, 56, 8, WHITE)), 4))).join('') +
      times(3, (r) => times(4, (c) => at(300 + c * 150, 250 + r * 206, card(122, 172, WHITE, path('M-61 -78 Q-61 -86 -53 -86 H53 Q61 -86 61 -78 V-38 H-61 Z', mix(G[(r * 3 + c) % 5], WHITE, 0.35)) + at(34, -62, gem(18, G[(r * 3 + c) % 5])) + times(3 - (c % 2), (i) => dot(-40, 66 - i * 32, 12, G[(r + c + i + 1) % 5])))))) +
      G.map((c, i) => at(970 + (i % 2) * 132, 250 + Math.floor(i / 2) * 158, dot(0, 0, 54, mix(c, WHITE, 0.4)) + gem(32, c))).join('') +
      at(1102, 250 + 2 * 158, dot(0, 0, 54, '#f7e3a6') + dot(0, 0, 32, '#e9b72a'))
    );
  },
  tichu: () => {
    const hand = (rot, x, y) => at(x, y, fan(14, 92, 138, 5.4, 330, () => ({ fill: '#ab1f2a', inner: box(64, 110, 'none', { r: 5, extra: ' stroke="#f0c46a" stroke-width="3"' }) })), { rot });
    const bird = path('M-34 6 Q-30 -26 0 -26 Q22 -26 26 -8 L42 -2 L26 4 Q20 28 -6 28 Q-20 28 -26 18 L-46 24 Z', '#a0673b') + dot(12, -10, 4, INK, NO) + line('M-10 6 Q0 14 10 4', INK, 4);
    const dog = path('M-30 -26 Q-46 -20 -42 10 Q-38 20 -28 12 Q-26 36 0 36 Q26 36 28 12 Q38 20 42 10 Q46 -20 30 -26 Q0 -38 -30 -26 Z', '#8b918d') + dot(-12, 0, 4.5, INK, NO) + dot(12, 0, 4.5, INK, NO) + dot(0, 14, 7, INK, NO);
    const phoenix = path('M0 44 Q-14 24 -10 8 Q-34 14 -44 -18 Q-24 -8 -14 -14 Q-20 -34 0 -46 Q20 -34 14 -14 Q24 -8 44 -18 Q34 14 10 8 Q14 24 0 44 Z', '#e07b1a') + dot(-4, -26, 3.5, INK, NO) + dot(5, -26, 3.5, INK, NO);
    const dragon = `<path d="M-34 34 Q-44 6 -14 8 Q18 10 14 -10 Q10 -26 -8 -20" fill="none" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><path d="M-34 34 Q-44 6 -14 8 Q18 10 14 -10 Q10 -26 -8 -20" fill="none" stroke="#2a8050" stroke-width="16" stroke-linecap="round"/>` + path('M-14 -40 L-30 -26 L-34 -10 L-8 -6 L8 -26 Z', '#2a8050') + dot(-16, -23, 4, WHITE, NO) + path('M-10 -40 L4 -52 L0 -34 Z', '#e9b72a');
    return (
      [[bird, 345], [dog, 515], [phoenix, 685], [dragon, 855]].map(([s, x], i) => at(x, 380, card(140, 208, WHITE, at(0, i === 0 ? 14 : 0, s, { k: 1.25 }) + (i === 0 ? text('1', 44, INK, { x: -46, y: -78 }) : '')))).join('') +
      hand(0, 600, 740) + hand(180, 600, 40) + hand(90, 70, 390) + hand(-90, 1130, 390) + at(1040, 700, sheet(130, 160, 1, 6)) + at(1134, 690, pencil(), { k: 0.9 })
    );
  },
  'ticket-to-ride': () => {
    const T = { a: [330, 190], b: [480, 160], c: [640, 180], d: [800, 170], e: [880, 270], f: [350, 330], g: [500, 300], h: [660, 310], i: [820, 380], j: [410, 440], k: [560, 440], l: [710, 460] };
    const route = (p, q, color, seg) => {
      const [[x1, y1], [x2, y2]] = [T[p], T[q]];
      const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      const len = Math.hypot(x2 - x1, y2 - y1) - 34;
      return times(seg, (i) => {
        const t = (17 + (len * (i + 0.5)) / seg) / (len + 34);
        return at(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, box(len / seg - 5, 15, color, { r: 2, extra: ' stroke-width="2.5"' }), { rot: a });
      });
    };
    const routes = [['a', 'b', C.red, 3], ['b', 'c', C.yellow, 3], ['c', 'd', C.green, 3], ['d', 'e', C.purple, 2], ['a', 'f', C.blue, 3], ['b', 'g', WHITE, 3], ['f', 'g', C.orange, 3], ['g', 'h', C.black, 3], ['c', 'h', C.gray, 2], ['h', 'i', C.red, 3], ['e', 'i', WHITE, 2], ['f', 'j', C.green, 2], ['j', 'k', C.purple, 3], ['g', 'k', C.gray, 3], ['k', 'l', C.blue, 3], ['l', 'i', C.yellow, 2], ['h', 'l', C.orange, 3]];
    const pile = (x, y, c) => times(12, (i) => at(x - 66 + (i % 4) * 44 + ((i * 29) % 11) - 5, y - 32 + Math.floor(i / 4) * 32, wagon(c, 0.85), { rot: ((i * 47) % 40) - 20 }));
    const cards = (x, y, cs) => at(x, y, fan(4, 74, 108, 12, 180, (i) => ({ fill: cs[i], inner: at(0, -14, wagon(WHITE, 0.9)) })));
    const tickets = (x, y) => times(3, (i) => at(x + (i - 1) * 12, y + (i - 1) * 8, box(112, 58, '#f6ead0', { r: 4 }) + (i === 2 ? line('M-34 10 L30 -10', '#8a2332', 5) + dot(-34, 10, 6, INK, NO) + dot(30, -10, 6, INK, NO) : '')));
    const P = [C.red, C.yellow, C.blue, C.green];
    return (
      at(605, 316, box(660, 404, '#fbf6e8', { r: 6 }) + times(33, (i) => line(`M${-330 + i * 20} -202 V-184 M${-330 + i * 20} 184 V202`, '#9aa39e', 3)) + box(620, 364, '#cfe0e6', { r: 4 })) +
      path('M310 210 Q330 146 470 140 Q640 150 800 142 Q900 170 906 270 Q900 380 850 410 Q800 450 740 488 Q560 480 400 474 Q330 420 322 330 Z', '#dfe8c4') +
      routes.map((r) => route(...r)).join('') + Object.values(T).map(([x, y]) => dot(x, y, 14, WHITE)).join('') +
      P.map((c, i) => dot(292 + (i % 2) * 26, 486 + Math.floor(i / 2) * 24, 11, c)).join('') +
      pile(134, 290, P[0]) + pile(134, 420, P[2]) + pile(1076, 290, P[1]) + pile(1076, 420, P[3]) +
      cards(134, 100, [C.purple, C.blue, C.orange, C.green]) + tickets(134, 190) + cards(1076, 100, [C.red, C.black, C.yellow, C.gray]) + tickets(1076, 190) +
      cards(134, 610, [C.green, C.yellow, C.gray, C.purple]) + tickets(134, 712) + cards(1076, 610, [C.orange, C.green, C.blue, C.red]) + tickets(1076, 712) +
      at(310, 636, deck(84, 126, '#5a2a30', wagon('#e5d1a0', 1), 4)) + [C.red, C.blue, C.yellow, C.green, C.black].map((c, i) => at(402 + i * 84, 636, card(78, 120, c, wagon(WHITE, 0.95)))).join('') +
      at(836, 636, deck(76, 120, '#f6ead0', line('M-18 24 L18 -24', '#8a2332', 6), 4)) + at(922, 636, card(78, 120, '#e9b72a', text('10', 46, INK, { y: -22 }) + line('M-26 34 L-8 12 L10 34 L26 14', INK, 6)))
    );
  },
  uno: () => {
    const hand = (rot, x, y) => at(x, y, fan(7, 108, 164, 8.5, 330, () => ({ fill: C.black, inner: box(76, 132, 'none', { r: 6, extra: ' stroke="#f4cc2f" stroke-width="5"' }) })), { rot });
    return (
      at(480, 392, deck(140, 206, C.black, box(104, 170, 'none', { r: 8, extra: ' stroke="#f4cc2f" stroke-width="6"' }), 6)) + at(712, 390, card(140, 206, C.red, box(112, 178, 'none', { r: 6, extra: ' stroke="#fff" stroke-width="5"' }) + text('7', 118, WHITE), 12)) +
      hand(0, 600, 720) + hand(180, 600, 62) + hand(90, 100, 392) + hand(-90, 1100, 392) + at(1040, 690, sheet(130, 170, 3, 6)) + at(1134, 680, pencil(), { k: 0.9 })
    );
  },
  wingspan: () => {
    const seat = (x, y, cube) =>
      at(x, y, box(350, 200, '#f7f1e2', { r: 6 }) + ['#5f9a63', '#e3bd55', '#6fa3c4'].map((c, r) => box(334, 58, c, { y: -63 + r * 63 }) + times(5, (i) => box(48, 46, mix(WHITE, c, 0.45), { x: -128 + i * 64, y: -63 + r * 63, r: 3 }))).join('')) +
      times(8, (i) => at(x + 202 + (i % 2) * 30, y - 66 + Math.floor(i / 2) * 36, box(24, 24, cube, { r: 2 }))) +
      [C.red, C.brown, '#d9b44a', C.blue, C.gray].map((c, i) => at(x + 278 + (i % 3) * 46, y - 54 + Math.floor(i / 3) * 46, coin(19, c))).join('') +
      times(3, (i) => at(x + 278 + i * 46, y + 56, egg([WHITE, '#a9c9dd', '#e8c79a'][i], C.brown), { k: 0.85 }));
    return (
      seat(420, 112, C.purple) + seat(190, 690, C.red) + seat(780, 690, C.blue) +
      at(150, 396, path('M-86 -70 L0 -136 L86 -70 Z', '#8b5a2b') + box(140, 150, '#c9964f', { y: 6 }) + dot(0, -22, 26, INK) + box(190, 84, '#e3c08a', { y: 118, r: 4 }) + [5, 2, 6].map((v, i) => at(-58 + i * 58, 104, die(38, v), { rot: i * 14 - 12 })).join('') + at(-28, 136, die(38, 1), { rot: 8 }) + at(32, 138, die(38, 3), { rot: -10 })) +
      at(600, 330, box(470, 158, '#a9c9dd', { r: 6 }) + times(3, (i) => at(-166 + i * 106, 0, card(92, 134, WHITE, path('M-30 14 Q-24 -16 4 -16 Q20 -16 24 -2 L38 2 L24 8 Q16 26 -6 26 L-34 32 Z', ['#6fa3c4', '#cf8a5a', '#5f9a63'][i]) + dot(12, -4, 3.5, INK, NO)))) + at(160, 0, deck(92, 134, '#2b5a36', egg(WHITE, C.brown)))) +
      at(600, 498, box(470, 134, '#d6e6cf', { r: 6 }) + times(4, (i) => at(-168 + i * 112, -10, box(92, 84, WHITE, { r: 4 }) + egg(['#e8c79a', '#a9c9dd', '#e8c79a', '#a9c9dd'][i], C.brown).replace(/^/, '<g transform="translate(0 2) scale(.9)">') + '</g>'))) +
      at(926, 440, dot(0, 0, 50, '#f3cf8b') + at(-3, 0, path('M-30 14 Q-24 -16 4 -16 Q20 -16 24 -2 L38 2 L24 8 Q16 26 -6 26 L-34 32 Z', '#2b5a36') + dot(12, -4, 3.5, WHITE, NO)))
    );
  },
  'yacht-dice': () =>
    at(420, 400, dot(0, 0, 268, '#8b5a2b') + dot(0, 0, 238, '#0f69ac')) +
    [[-86, -92, 3, -14], [84, -88, 5, 12], [0, 4, 6, 4], [-90, 96, 2, 18], [92, 92, 4, -9]].map(([x, y, v, r]) => at(420 + x, 400 + y, die(88, v), { rot: r })).join('') +
    at(800, 240, path('M-84 -104 H84 L66 110 Q0 132 -66 110 Z', '#a0673b') + `<ellipse cy="-104" rx="84" ry="26" fill="#5b3517"/>` + line('M-78 -44 Q0 -18 78 -44', '#e8c79a', 5)) +
    at(980, 560, sheet(210, 330, 3, 12)) + at(1136, 540, pencil(), { k: 1.3 }),
};
function times5(f) {
  return Array.from({ length: 5 }, (_, i) => f(i));
}

// ── 예시 진행의 동물 플레이어(64×64) ──
const eyes = (y = 34, gap = 10) => dot(32 - gap, y, 3.2, INK) + dot(32 + gap, y, 3.2, INK);
const PLAYERS = {
  bear: dot(15, 18, 9, '#8b5a2b') + dot(49, 18, 9, '#8b5a2b') + dot(32, 35, 23, '#8b5a2b') + `<ellipse cx="32" cy="43" rx="11" ry="9" fill="#f0d9b5"/>` + eyes(32) + dot(32, 40, 3.6, INK),
  fox: path('M10 6 L28 20 H36 L54 6 L56 34 Q52 56 32 60 Q12 56 8 34 Z', '#e07b1a') + path('M8 34 Q22 36 32 60 Q12 56 8 34 Z M56 34 Q42 36 32 60 Q52 56 56 34 Z', WHITE) + eyes(33, 11) + dot(32, 56, 3.6, INK),
  rabbit: `<ellipse cx="22" cy="17" rx="7" ry="16" fill="#e9e4da"/><ellipse cx="42" cy="17" rx="7" ry="16" fill="#e9e4da"/><ellipse cx="22" cy="18" rx="3" ry="11" fill="#e8a3b0"/><ellipse cx="42" cy="18" rx="3" ry="11" fill="#e8a3b0"/>` + dot(32, 41, 20, '#e9e4da') + eyes(39, 8) + path('M28 45 H36 L32 50 Z', '#d5677c'),
  cat: path('M10 8 L26 18 H38 L54 8 V38 Q52 58 32 58 Q12 58 10 38 Z', '#6f7470') + eyes(36, 11) + path('M28 43 H36 L32 48 Z', '#e8a3b0') + `<path d="M32 48 V52 M6 42 L18 44 M6 50 L18 48 M58 42 L46 44 M58 50 L46 48" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,
};

const svg = (w, h, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${extra}>${body}</svg>\n`;
for (const [id, t] of Object.entries(THEMES)) {
  const dir = `${root}public/images/games/${id}/`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}icon.svg`, svg(96, 96, `<rect width="96" height="96" fill="${t.box}"/>${ICONS[id](t)}`));
  await writeFile(
    `${dir}setup.svg`,
    svg(1200, 800, `<rect width="1200" height="800" fill="${mix(t.box, WHITE, 0.16)}" stroke="none"/>${SETUPS[id](t)}`, ` stroke="${INK}" stroke-width="4" stroke-linejoin="round"`),
  );
}
await mkdir(`${root}public/images/players`, { recursive: true });
for (const [name, body] of Object.entries(PLAYERS)) await writeFile(`${root}public/images/players/${name}.svg`, svg(64, 64, body));
console.log(`아이콘·세팅 도식 ${Object.keys(THEMES).length}벌, 동물 플레이어 ${Object.keys(PLAYERS).length}명`);
