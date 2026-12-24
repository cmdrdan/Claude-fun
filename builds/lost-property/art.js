/* Lost property: every picture, drawn in code as SVG text. Light comes from the upper left. */
(function (root) {
'use strict';
let uid = 0;
const id = p => p + (++uid);
const svg = (vb, body, label) => `<svg viewBox="${vb}" role="img" aria-label="${label || ''}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
/* a shape with its own shade on the lower right and light on the upper left, both clipped to it */
function solid(d, fill, o = {}) {
  const c = id('c'), dx = o.dx ?? -5, dy = o.dy ?? -4;
  return `<clipPath id="${c}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/>` +
    `<g clip-path="url(#${c})">${o.under || ''}<path d="${d}" fill="none" stroke="#1c1210" stroke-opacity="${o.shade ?? .28}" stroke-width="${o.w ?? 10}" transform="translate(${-dx * .2} ${-dy * .2})" style="clip-path:none" stroke-linejoin="round" transform-origin="0 0"/>` +
    `<path d="${d}" fill="${fill}" transform="translate(${dx} ${dy})"/>${o.over || ''}</g>`;
}
const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const L = (d, c, w = 2, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const C = (x, y, r, f, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const E = (x, y, a, b, f, e = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${e}/>`;
const R = (x, y, w, h, r, f, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const ground = (x, w, y = 93) => E(x, y, w, 3, '#1c1210', 'opacity=".28"');

/* ---------- the things on the shelves, each on a 100 x 100 card standing on y = 93 ---------- */
function rolled(c, dark, strap, handle, short) {
  const top = short ? 30 : 22;
  return ground(50, 13) +
    solid(`M44 ${top + 6}C40 ${top + 26} 39 66 47 88L50 93L53 88C61 66 60 ${top + 26} 56 ${top + 6}Z`, c, { shade: .35 }) +
    L(`M50 ${top + 8}C47 50 48 70 50 88`, dark, 1.4) + L(`M46 ${top + 10}C43 48 44 66 48.500 84`, dark, 1) + L(`M54.500 ${top + 10}C57 48 56 66 51.500 84`, dark, 1) +
    P(`M41 48C46 51 54 51 59 47L59.500 51.500C54 55 46 55 40.800 52.500Z`, strap) + L('M50 89V95', '#b9b4a6', 2) + handle;
}
const THINGS = {
  umbDuck: () => rolled('#2a2b30', '#121317', '#3d3f47',
    L('M50 30V20', '#8a5a2c', 5) + solid('M47 23C45 17 44 15 44 11C44 5 49 2 55 2C61 2 65 6 65 11C65 12.500 64.600 14 64 15.500L77 17.500C79 18 79 20.500 77 21L64 21.500C61 23.500 56 24 53.500 25Z', '#a86c34', { dx: -2, dy: -2, w: 5 }) +
    P('M63.500 15.500L77 17.500C79 18 79 20.500 77 21L63.500 21.200Z', '#d9a23a') + L('M65 19L76 19.400', '#7a4a1c', 1) + C(57.500, 9.500, 2.900, '#f4ead0') + C(58, 9.500, 1.600, '#17130f') + C(57.400, 8.800, .6, '#fff')),
  umbStars: () => rolled('#26272d', '#101116', '#3a3c46',
    L('M50 32V12C50 4 62 3 63 11V14', '#6b4a2e', 5) + L('M50 32V12C50 4 62 3 63 11V14', '#47689a', 6.500, 'stroke-dasharray="3 .8" stroke-linecap="butt"')),
  umbGreen: () => rolled('#2c7050', '#174532', '#e2b64a',
    L('M50 36V24', '#1b1a1c', 5) + R(45.500, 26, 9, 6, 1.500, '#e2b64a') + R(45.500, 26, 3, 6, 1, '#f6dc8f') + solid('M44 25C44 17 47 14 50 14C53 14 56 17 56 25Z', '#1b1a1c', { dx: -2, dy: -2, w: 4 }), true),
  mitDarn: () => ground(48, 17) + mitten(24, 34, .92, '#c0392b', '#8d2219', { thumb: '#3f8a4f' }),
  mitSnow: () => ground(48, 21) + mitten(17, 16, 1.22, '#c13a2c', '#8d2219', { flake: true, teeth: true }),
  gloRing: () => ground(50, 20) + glove('#7d4b2a', '#54301a', false),
  gloFur: () => ground(50, 21) + glove('#69412a', '#432718', true),
  keyCork: () => ground(50, 26) + L('M50 34A13 13 0 1 1 49.900 34', '#9c8f6c', 3) + key(40, 56, 24, '#6f9a86', '#3f6657') + key(50, 59, 2, '#7fa78f', '#456d5b') + key(58, 56, -22, '#648d7c', '#3a5f51') +
    `<g transform="translate(66 20) rotate(24)">` + solid('M2 0H20L21.500 22Q22 26 18 26H4Q0 26 .5 22Z', '#cf9c63', { dx: -3, dy: -1, w: 6 }) + E(11, 0, 9, 2.600, '#e2b783') + C(7, 9, 1, '#8b5d30') + C(14, 14, 1.200, '#8b5d30') + C(9, 19, .9, '#8b5d30') + `</g>` + L('M62 40L70 30', '#9c8f6c', 2),
  keyWhistle: () => ground(50, 27) + L('M52 22C30 14 22 34 36 48M52 22C74 16 80 34 66 46', '#d9c79a', 2.600) + key(36, 48, 14, '#b9b6ac', '#77756d') + key(46, 50, -4, '#c98f3e', '#8a5c1f') +
    `<g transform="translate(64 44) rotate(-12)">` + solid('M0 0H9V34Q9 38 4.500 38Q0 38 0 34Z', '#c9ced2', { dx: -3, dy: 0, w: 5 }) + R(1.800, 8, 5.400, 4, .8, '#3a4047') + R(0, 22, 9, 1.600, 0, '#8a9196') + `</g>`,
  tinTeeth: () => tobacco(0) + L('M20 40L15 35M30 36L28 30M78 40L84 36', '#f0e2bb', 2.200),
  tinFlies: () => tobacco(1),
  watch: () => ground(50, 24) + solid('M43 14H57L59 34H41Z', '#5c3524', { w: 6 }) + solid('M41 66H59L57 90Q50 94 43 90Z', '#5c3524', { w: 6 }) + C(50, 76, 1.300, '#24120b') + C(50, 81, 1.300, '#24120b') + C(50, 86, 1.300, '#24120b') + R(42, 17, 16, 4, 1, '#d9a93c') +
    solid('M50 28A22 22 0 1 1 49.900 28', '#dba93a', { w: 9 }) + C(50, 50, 17.500, '#8c6418') + C(50, 50, 16.500, '#f6efdc') + R(71, 47, 5, 6, 1.500, '#c08f2b') +
    [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => `<path d="M50 35.500V${a % 90 ? 37.500 : 39.500}" stroke="#2b221b" stroke-width="${a % 90 ? 1 : 1.800}" transform="rotate(${a} 50 50)"/>`).join('') +
    `<path d="M50 52V41" stroke="#2b221b" stroke-width="2.600" stroke-linecap="round" transform="rotate(125 50 50)"/><path d="M50 53V37.500" stroke="#2b221b" stroke-width="1.700" stroke-linecap="round" transform="rotate(60 50 50)"/>` + C(50, 50, 1.700, '#a33') + P('M37 41A16 16 0 0 1 50 34L46 38A14 14 0 0 0 38.500 45Z', '#fff', 'opacity=".7"'),
  bookTides: () => ground(50, 26) + solid('M27 20H72Q75 20 75 23V90Q75 93 72 93H27Z', '#2f6a78', { shade: .35 }) + R(24, 20, 9, 73, 2, '#1f4a55') + R(75, 24, 3, 66, 0, '#ece2c6') + R(37, 28, 32, 15, 1, '#e9dfc4') + R(41, 32, 24, 2, 1, '#2f6a78') + R(44, 37, 18, 1.800, .9, '#2f6a78') +
    L('M36 60Q41 53 46 60T56 60T66 60T72 58', '#cfe3df', 2.200) + L('M36 68Q41 61 46 68T56 68T66 68T72 66', '#9fc6c4', 2.200) + L('M36 76Q41 69 46 76T56 76T66 76T72 74', '#74a7aa', 2.200) + C(63, 51, 4.500, '#f0e6c8') + R(24, 82, 9, 7, 0, '#e9dfc4'),
  caseStones: () => suitcase('#8a5830', true),
  caseSpeech: () => suitcase('#936037', false),
  tin: () => ground(50, 34) + solid(rr(17, 40, 66, 52, 5), '#a63a32', { w: 12, shade: .4 }) + P('M17 72H83V87Q83 92 78 92H22Q17 92 17 87Z', '#7e2823', 'opacity=".55"') + R(14, 32, 72, 14, 4, '#bd4a3d') + R(14, 42, 72, 4, 2, '#7e2823', 'opacity=".6"') + R(17, 34, 40, 2.500, 1.200, '#e58c72', 'opacity=".8"') +
    E(36, 67, 13, 12, '#e8d6a4') + P('M27 72Q30 62 36 62Q42 62 46 70Q40 76 27 72Z', '#4d7a66') + P('M46 70L51 66L50 75Z', '#4d7a66') + C(31, 68, 1, '#1c1210') +
    L('M66 32V92', '#2b221d', 3) + L('M14 52H86', '#2b221d', 3) + L('M66 52C57 40 50 48 66 52C76 40 84 47 66 52', '#2b221d', 2.600) + L('M66 52L58 63M66 52L74 65', '#2b221d', 2.600) + C(66, 52, 3.600, '#2b221d') + C(65, 51, 1, '#6b5a4c'),
  queenPeg: () => ground(50, 9) + queen(50, 93, .62, true),
  queenFelt: () => ground(50, 20) + queen(50, 91, 1.16, false),
  jar: () => ground(50, 21) + P(rr(30, 30, 40, 62, 8), '#dfeae6', 'opacity=".55"') + P('M30 60Q40 57 50 60T70 60V84Q70 92 62 92H38Q30 92 30 84Z', '#8fb8c2', 'opacity=".85"') + L('M30 60Q40 57 50 60T70 60', '#d8ecec', 2) + L(rr(30, 30, 40, 62, 8), '#f4f7f2', 1.600, 'opacity=".9"') + R(30, 19, 40, 11, 2.500, '#c9a13a') + R(30, 26, 40, 4, 1.500, '#8f6e1f') + R(32, 20.500, 16, 2, 1, '#f1d98a') +
    R(36, 64, 28, 17, 1, '#f5efdc') + `<text x="50" y="76" font-size="11" text-anchor="middle" fill="#3b6ea5" font-family="'Gaegu','Comic Sans MS',cursive" font-weight="700" transform="rotate(-4 50 73)">SNO</text>` + L('M35 36V56', '#fff', 2.600, 'opacity=".75"'),
  hat: () => ground(50, 38) + solid('M10 80C8 72 24 74 50 74C76 74 92 72 90 80C88 89 70 92 50 92C30 92 12 89 10 80Z', '#6f4a2d', { w: 9 }) + solid('M25 77C24 56 28 42 38 41C44 40 46 46 50 46C54 46 56 40 63 41C73 42 76 56 75 77C60 82 40 82 25 77Z', '#815736', { shade: .4 }) + P('M25 68C40 74 60 74 75 68L75 78C60 83 40 83 25 78Z', '#33241c') + `<g transform="rotate(18 30 70)">` + P('M27 76C23 66 26 56 31 51C35 58 35 68 31 77Z', '#4d8bc4') + L('M30 76L31 54', '#dfeaf2', 1) + L('M27 68L34 66M27 63L34 61M28 58L33 57', '#16324a', 1.300) + `</g>`,
  toyWorn: () => ground(50, 24) + solid('M33 62C30 74 32 90 40 92H61C69 90 70 74 66 62Z', '#8f8b82') + solid('M37 88C30 86 24 90 27 93H42Z', '#837f76', { w: 5 }) + solid('M62 88C69 86 76 89 74 93H58Z', '#837f76', { w: 5 }) + solid('M34 66C26 68 21 76 24 80C28 82 32 76 36 73Z', '#837f76', { w: 4 }) + solid('M66 66C72 70 76 78 72 81C68 82 66 76 64 72Z', '#837f76', { w: 4 }) +
    solid('M40 30C36 20 32 6 38 5C44 5 46 18 47 29Z', '#8f8b82', { w: 5 }) + `<g transform="rotate(34 62 32)">` + P('M57 32C55 20 56 8 62 8C68 8 68 22 66 33Z', '#e8e0cc') + P('M56.300 14H67V18H56Z M56 22H67.500V26H56.400Z', '#b8413a') + P('M57 30H66.500V33H57Z', '#3f5f8a') + `</g>` +
    solid('M50 26C66 26 72 36 70 48C68 60 60 65 49 65C38 65 31 58 30 47C29 35 36 26 50 26Z', '#99958b') + C(42, 44, 2.800, '#1f1a18') + L('M57 41L62 46M62 41L57 46', '#1f1a18', 1.800) + P('M47 51H54L50.500 55Z', '#b98a7e') + L('M50.500 55V58M50.500 58Q46 61 44 58M50.500 58Q55 61 57 58', '#4a4540', 1.400) + L('M40 74H45M54 80H60M42 84H46M58 70H62', '#c9c4b8', 1.600) + P('M44 76L54 74L56 84L46 86Z', '#a9b9a0') + L('M44 76L54 74L56 84L46 86Z', '#5f6d58', 1.200, 'stroke-dasharray="2 2"'),
  toyRabbit: () => ground(50, 23) + solid('M34 60C30 76 32 91 40 93H60C68 91 70 76 66 60Z', '#eac44a') + E(50, 78, 10, 12, '#f8e7a8') + solid('M36 89C28 86 25 91 28 93.500H44Z', '#e0b63c', { w: 4 }) + solid('M64 89C72 86 75 91 72 93.500H56Z', '#e0b63c', { w: 4 }) + solid('M42 30C36 18 36 3 42 3C48 3 48 18 48 29Z', '#eac44a', { w: 5 }) + solid('M58 30C64 18 64 3 58 3C52 3 52 18 52 29Z', '#eac44a', { w: 5 }) + P('M42.500 25C39.500 16 40 8 42.500 8C45 8 45.500 16 45 25Z M57.500 25C60.500 16 60 8 57.500 8C55 8 54.500 16 55 25Z', '#f2b9a4') + solid('M50 26C64 26 69 35 68 45C67 56 60 61 50 61C40 61 33 56 32 45C31 35 36 26 50 26Z', '#efcb55') + C(42.500, 43, 2.600, '#1f1a18') + C(41.800, 42.200, .8, '#fff') + P('M52 40L56 36L61 38L64 42L60 47L55 48Z', '#f7f3ea') + L('M55 40L59 44M58 38L62 43', '#cfc8b8', 1) + P('M47.500 49H52.500L50 52Z', '#c4705c') + L('M50 52V55M50 55Q46 57 44 55M50 55Q54 57 56 55', '#8a6820', 1.300) + L('M66 66L74 60', '#b9b4a6', 1) + `<g transform="rotate(16 80 62)">` + R(73, 56, 16, 10, 1, '#fbf6e6') + `<text x="81" y="63.500" font-size="7" text-anchor="middle" fill="#a2352c" font-family="sans-serif" font-weight="700">95p</text></g>`,
  notebook: () => ground(50, 22) + `<g transform="rotate(-5 50 60)">` + solid('M31 30C44 27 56 27 70 30V91C56 88 44 88 31 91Z', '#4a5d3f', { shade: .36 }) + P('M70 31L73 33V89L70 90Z', '#e9dfc4') + R(62, 28, 4, 62, 0, '#1f2a1a') + P('M38 40C46 38 52 38 58 40V54C52 52 46 52 38 54Z', '#dfd6b9') + L('M41 45Q46 43 49 46Q52 43 57 45', '#33412b', 1.600) + `</g>` + `<g transform="rotate(34 76 60)">` + R(74, 34, 5, 46, 1, '#d8a63a') + P('M74 80H79L76.500 87Z', '#ecd6ab') + P('M75.700 84.800H77.300L76.500 87Z', '#222') + R(74, 32, 5, 4, 1, '#b0584c') + `</g>`,
  cage: () => ground(50, 27) + L('M50 8V3M50 3A3 3 0 1 1 50 9', '#a87f2b', 2) + P('M25 88V44C25 22 36 11 50 11C64 11 75 22 75 44V88Z', '#dfe3d2', 'opacity=".18"') + L('M25 88V44C25 22 36 11 50 11C64 11 75 22 75 44V88', '#d3a63f', 2.600) + [33, 41, 59, 67].map(x => L(`M${x} 88V44C${x} 26 ${50 + (x - 50) * .5} 14 50 11`, '#c4952f', 1.700)).join('') + L('M50 11V44', '#c4952f', 1.700) + L('M25 44H75M25 64H40M60 64H75', '#b5862a', 2) + L('M33 34H67', '#7d5a2c', 2.400) + solid(rr(21, 86, 58, 7, 2), '#b5862a', { w: 4 }) + P('M41 57H59V86H41Z', '#2a2521', 'opacity=".25"') + P('M59 57L73 52V84L59 86Z', '#dfe3d2', 'opacity=".25"') + L('M59 57L73 52V84L59 86ZM64 55V85M69 53.500V84.500', '#d3a63f', 1.700) + P('M73 66C80 60 84 66 74 69C84 70 82 78 73 70Z', '#b5382f') + L('M73 69L78 80M73 69L70 82', '#b5382f', 2),
  flask: () => ground(50, 17) + solid(rr(34, 26, 32, 66, 5), '#a5332c', { w: 10, shade: .4, over: '' }) + R(34, 34, 32, 5, 0, '#27463c') + R(34, 50, 32, 5, 0, '#27463c') + R(34, 66, 32, 5, 0, '#27463c') + R(34, 82, 32, 4, 0, '#27463c') + R(40, 27, 4, 64, 0, '#27463c', 'opacity=".75"') + R(54, 27, 4, 64, 0, '#27463c', 'opacity=".75"') + L('M34 43.500H66M34 60H66M34 76H66M49 27V91', '#e8cf7a', 1.100) + P('M66 48C58 51 57 63 66 68Z', '#5d1a16', 'opacity=".75"') + L('M64.500 49C58 53 58 62 64.500 66.500', '#e79a86', 1.200) + solid('M37 26V14Q37 8 43 8H57Q63 8 63 14V26Z', '#d9d6cb', { w: 6 }) + R(34, 23, 32, 5, 1.500, '#8f8c82') + R(40, 11, 4, 12, 2, '#fff', 'opacity=".7"'),
  lens: () => ground(56, 20) + handled(C(44, 38, 25, '#c79a3c') + C(44, 38, 25, 'none', 'stroke="#8a631c" stroke-width="2"') + C(44, 38, 20.500, '#cfe2de') + P('M27 38A17 17 0 0 1 44 21L40 26A14 14 0 0 0 31 38Z', '#fff', 'opacity=".85"') + L('M35 52A17 17 0 0 0 60 43', '#8fb3b0', 2.500)),
  mirror: () => ground(56, 20) + handled(C(44, 38, 26, '#b9bcc0') + C(44, 38, 26, 'none', 'stroke="#767a80" stroke-width="2"') + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<circle cx="44" cy="14.500" r="2" fill="#e6e8ea" transform="rotate(${a} 44 38)"/>`).join('') + C(44, 38, 20, '#7f98a3') + P('M26 44A20 20 0 0 1 50 19L31 53A20 20 0 0 1 26 44Z', '#a9c0c8') + L('M47 17.500L43 28L48 36L41 45L45 58', '#f7fbfb', 1.600) + L('M48 36L57 33M41 45L33 47', '#f7fbfb', 1.100)),
  mouthpiece: () => ground(50, 25) + solid(rr(26, 50, 48, 42, 6), '#4c2f22', { shade: .4 }) + solid('M26 70V56Q26 50 32 50H68Q74 50 74 56V70Q50 78 26 70Z', '#5f3d2c', { w: 6 }) + L('M29 68Q50 75 71 68', '#c79a72', 1, 'stroke-dasharray="2.500 2"') + C(50, 71, 4, '#d3a63f') + C(49, 70, 1.300, '#f7e3a5')
};
function key(x, y, rot, c, d) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">` + `<path d="M0 -6A8 8 0 1 0 .1 -6ZM0 -2.500A4.500 4.500 0 1 1 -.1 -2.500Z" fill="${c}" fill-rule="evenodd"/>` + R(-2, 9, 4, 24, 1, c) + P('M2 24H8V27H5V29H8V33H2Z', c) + L('M1.200 10V32', d, 1.300) + `</g>`;
}
function mitten(x, y, k, c, d, o) {
  let s = `<g transform="translate(${x} ${y}) scale(${k})">`;
  s += solid('M14 46C4 40 -2 30 3 25C8 21 13 28 18 33Z', o.thumb && !o.whole ? c : c, { w: 6 });
  if (o.thumb) s += P('M3 25C8 21 13 28 15.500 30.500L7 38C1 33 0 28 3 25Z', o.thumb) + L('M3.500 31L9 26.500M6 35L12.500 29M5 28L10 33M8.500 25.500L13 31', '#2a6238', 1);
  s += solid('M12 48C12 34 11 20 15 10C19 1 35 0 40 9C45 19 43 34 43 48Z', c, { w: 9 });
  for (let r = 0; r < 5; r++) for (let q = 0; q < 5; q++) s += `<path d="M${16 + q * 5.500} ${12 + r * 7.500}l1.700 2.600l1.700 -2.600" fill="none" stroke="${d}" stroke-width="1" opacity=".5"/>`;
  if (o.flake) s += `<g stroke="#f6f0e2" stroke-width="2.200" stroke-linecap="round">` + [0, 60, 120].map(a => `<path d="M28 13V35M25 16l3 3l3 -3M25 32l3 -3l3 3" fill="none" transform="rotate(${a} 28 24)"/>`).join('') + `</g>`;
  s += solid(rr(11, 46, 33, 14, 4), c, { w: 5 }) + [16, 21, 26, 31, 36, 40].map(q => L(`M${q} 48V58`, d, 1.500)).join('');
  if (o.teeth) s += L('M17 56.500q1.500 1.500 3 0q1.500 1.500 3 0q1.500 1.500 3 0q1.500 1.500 3 0', '#3f0f0b', 1.300);
  return s + '</g>';
}
function glove(c, d, fur) {
  const f = (x, y, w, h, r) => `<g transform="rotate(${r} ${x + w / 2} ${y + h})">` + solid(rr(x, y, w, h, w / 2), c, { dx: -2, dy: -1, w: 5 }) + L(`M${x + w * .62} ${y + 5}V${y + h - 5}`, d, 1) + '</g>';
  return f(31, 20, 9.500, 34, -8) + f(41, 13, 10, 40, -2) + f(51.500, 16, 10, 38, 4) + f(61.500, 26, 8.500, 30, 12) + f(22, 42, 10, 30, -38) +
    solid('M31 46C40 42 60 42 70 48C71 60 68 70 66 78H36C33 68 30 58 31 46Z', c, { w: 9 }) + L('M42 50L43 62M51 49V62M60 50L59 62', d, 1.300) +
    (fur ? `<path d="M32 80l2-4 3 3 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 2 6-2 5-3 2-3-2-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-2-3-2z" fill="#e2d3b8"/>` + L('M37 85l2 3M44 84l1 4M52 85l-1 4M60 84l1 4M66 85l-1 3', '#b8a27f', 1.200)
      : solid(rr(34, 76, 34, 16, 3), c, { w: 5 }) + L('M36 80H66', d, 1.200, 'stroke-dasharray="2.500 1.800"') + C(51, 86, 1.800, '#d3a63f'));
}
function tobacco(k) {
  return ground(50, 35) + (k ? '' : '') + solid(rr(15, 52, 70, 40, 7), '#2c5a6e', { shade: .4 }) + P('M15 78H85V85Q85 92 78 92H22Q15 92 15 85Z', '#17384a', 'opacity=".7"') + L('M15 77H85', '#0f2632', 1.500) + R(19, 55, 34, 2, 1, '#86b3bf', 'opacity=".8"') +
    P(rr(24, 57, 52, 18, 9), '#e7d6a3') + P('M33 71L36 63H48L51 71Z', '#a63a32') + R(41, 58.500, 1.600, 5, 0, '#5b3a22') + P('M42.500 58.500L48 62H42.500Z', '#fbf6e6') + L('M30 72Q34 69.500 38 72T46 72T54 72', '#2c5a6e', 1.500) + `<text x="64" y="65" font-size="5.400" text-anchor="middle" fill="#5b3a22" font-family="'Hammersmith One',sans-serif">OLD</text><text x="64" y="71" font-size="5.400" text-anchor="middle" fill="#5b3a22" font-family="'Hammersmith One',sans-serif">FLAKE</text>`;
}
function suitcase(c, heavy) {
  return ground(50, 42) + L('M40 40V33Q40 30 43 30H57Q60 30 60 33V40', '#3b2416', 4.500) + solid(rr(8, 39, 84, 53, 5), c, { shade: .38, w: 12 }) + L('M8 58H92', '#4a2c18', 1.800) + L('M8 60H92', '#c08a56', 1) +
    P('M8 44Q8 39 13 39H20Q19 48 8 50Z M92 44Q92 39 87 39H80Q81 48 92 50Z M8 87Q8 92 13 92H20Q19 83 8 81Z M92 87Q92 92 87 92H80Q81 83 92 81Z', '#5a3720') + R(66, 39, 7, 53, 0, '#3f2717') + R(64.500, 55, 10, 9, 1.500, '#cfa64a') + R(67, 57, 5, 5, .5, '#3f2717') + R(26, 55, 9, 7, 1, '#cfa64a') + C(30.500, 58.500, 1.300, '#3f2717') +
    (heavy ? L('M14 90Q50 97 86 90', '#2a180d', 2.500, 'opacity=".5"') + P('M38 68L50 65L53 74L41 77Z', '#d8cfae') + L('M41 70L49 68M42 73L50 71', '#6d6650', 1) : P('M41 66H57V76H41Z', '#cbbd92') + C(49, 71, 3, '#7a4c3a'));
}
function queen(x, y, k, peg) {
  return `<g transform="translate(${x} ${y}) scale(${k})">` + (peg ? R(-3, -10, 6, 10, 1.500, '#c9bd9c') : R(-16, -5, 32, 5, 2, '#3a7a55')) + `<g transform="translate(0 ${peg ? -9 : -4})">` +
    solid('M-16 0C-17 -7 -12 -9 -9 -12C-5 -22 -5 -34 -7 -44H7C5 -34 5 -22 9 -12C12 -9 17 -7 16 0Z', '#efe6cd', { w: 8 }) + solid('M-10 -43H10V-48H-10Z', '#e4d8b8', { w: 3 }) + solid('M-9 -48L-14 -65L-7.500 -59L-4.500 -68L0 -60L4.500 -68L7.500 -59L14 -65L9 -48Z', '#efe6cd', { w: 5 }) + C(0, -68, 3.200, '#efe6cd') + C(1, -67, 2.400, '#cfc19c', 'opacity=".5"') + L('M-13 -5H13', '#b9a97f', 1.500) + `</g></g>`;
}
const handled = head => `<g transform="rotate(-24 50 60)">` + solid('M40 62H48L49.500 92Q50 98 44 98Q38 98 38.500 92Z', '#7a4a2a', { dx: -2, dy: 0, w: 5 }) + R(38, 60, 12, 6, 1.500, '#a87f2b') + head + `</g>`;

/* an open umbrella, seen from underneath */
function canopy(c, rib, stars) {
  const cx = 50, cy = 47, n = 8, pt = (i, q) => { const a = Math.PI * 2 * i / n - Math.PI / 2 + Math.PI / n; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; };
  let d = ''; for (let i = 0; i < n; i++) { const [x, y] = pt(i, 45), [u, v] = pt(i + 1, 45), m = pt(i + .5, 37); d += (i ? '' : `M${x.toFixed(1)} ${y.toFixed(1)}`) + `Q${m[0].toFixed(1)} ${m[1].toFixed(1)} ${u.toFixed(1)} ${v.toFixed(1)}`; }
  let s = P(d + 'Z', c), k = 11; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; stars && i < 90; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * 38; s += C((cx + Math.cos(a) * q).toFixed(1), (cy + Math.sin(a) * q).toFixed(1), (.35 + rnd() * .55).toFixed(2), '#f3f0e2'); }
  for (let i = 0; i < n; i++) { const [x, y] = pt(i, 45); s += L(`M${cx} ${cy}L${x.toFixed(1)} ${y.toFixed(1)}`, rib, .9); }
  if (!stars) return s;
  const o = [[56, 20], [69, 23], [60, 33.500], [63, 32.500], [66, 31.500], [69.500, 30.300], [59, 45], [72, 43]];
  s += L('M56 20L60 33.500L59 45M69 23L66 31.500L72 43M60 33.500L69.500 30.300', '#8f9ac0', .5) + o.map(([x, y]) => C(x, y, 1.500, '#fffdf0')).join('');
  return s;
}

/* how a thing looks once you have looked closer */
const OPENED = {
  mouthpiece: () => ground(50, 27) + solid('M24 62H76V86Q76 92 70 92H30Q24 92 24 86Z', '#4c2f22', { shade: .4 }) + P('M24 62L29 40H71L76 62Z', '#351f16') + P('M31 60L34 44H66L69 60Z', '#8c2f45') + R(24, 60, 52, 5, 1, '#694433') + C(50, 76, 4, '#d3a63f') + C(49, 75, 1.300, '#f7e3a5') +
    `<g transform="rotate(-62 50 50)">` + solid('M41 34H59C59 45 55 48 53 52L52.500 74H47.500L47 52C45 48 41 45 41 34Z', '#cfd3d6', { dx: -2.500, dy: 0, w: 5 }) + E(50, 34, 9.500, 3.200, '#eef1f2') + E(50, 34, 6.500, 2, '#6d757b') + L('M54 36.500Q59 35.500 59.300 33.500', '#c98f3e', 2) + `</g>`,
  umbStars: () => canopy('#1d2338', '#6d7590', true) + L('M50 47V92Q50 99 56 98', '#47689a', 3) + C(50, 47, 2.200, '#b9b4a6'),
  tinTeeth: () => openTin2('#f3ead2', `<g>` + P('M31 52C31 42 40 38 50 38C60 38 69 42 69 52L64 53C62 47 57 45 50 45C43 45 38 47 36 53Z', '#d98a86') + [34, 39, 44.500, 50, 55.500, 61].map((x, i) => R(x - .5, 46 - Math.abs(i - 2.500) * -1.200, 5.200, 7, 1.800, '#fffdf4', 'stroke="#cfc4a6" stroke-width=".6"')).join('') + P('M33 66C35 74 42 77 50 77C58 77 65 74 67 66L62 64C60 68 56 70 50 70C44 70 40 68 38 64Z', '#d98a86') + [36, 41, 46.500, 52, 57.500].map((x, i) => R(x - .8, 63 + (2 - Math.abs(i - 2)) * .9, 5, 6, 1.600, '#fffdf4', 'stroke="#cfc4a6" stroke-width=".6"')).join('') + '</g>'),
  tinFlies: () => openTin2('#7d8a63', [[28, 48, '#b5382f'], [40, 46, '#d3a63f'], [52, 48, '#3f6f8a'], [64, 46, '#6f4a2d'], [30, 59, '#e8e0cc'], [43, 60, '#2c7050'], [55, 59, '#8a3d5b'], [67, 60, '#d9803a'], [34, 71, '#26272d'], [48, 72, '#cfa64a'], [62, 71, '#b9b4a6']].map(([x, y, c], i) => `<g transform="translate(${x} ${y}) rotate(${(i * 47) % 40 - 20})">` + L('M-4 0H4Q8 0 8 3Q8 6 5 5.500', '#33312d', .9) + E(-1, 0, 4, 1.700, c) + P('M0 -.500L-6 -6L-1 -5.500L3 -6.500Z', c, 'opacity=".7"') + L('M-5 0L-10 -1.500M-5 0L-10 1.500', c, .7) + '</g>').join('')),
  watch: () => ground(50, 24) + solid('M43 14H57L59 34H41Z', '#5c3524', { w: 6 }) + solid('M41 66H59L57 90Q50 94 43 90Z', '#5c3524', { w: 6 }) + solid('M50 24A26 26 0 1 1 49.900 24', '#dba93a', { w: 9 }) + C(50, 50, 21, 'none', 'stroke="#a87a22" stroke-width="1"') + `<g fill="#6b4a10" font-family="'La Belle Aurore',cursive" text-anchor="middle"><text x="50" y="47" font-size="13">E.</text><text x="50" y="56" font-size="7">from the</text><text x="50" y="64" font-size="7">night shift</text></g>`,
  caseStones: () => openCase([[22, 60, 11], [38, 57, 12], [55, 60, 11], [72, 57, 12], [29, 70, 11], [47, 71, 12], [65, 70, 11], [80, 69, 8]].map(([x, y, q], i) => solid(`M${x - q} ${y + 4}C${x - q} ${y - 7} ${x - 4} ${y - 9} ${x + 2} ${y - 8}C${x + q} ${y - 7} ${x + q} ${y + 5} ${x + q - 2} ${y + 8}H${x - q + 2}Z`, i % 3 ? '#ddd5bd' : '#8b908a', { w: 5 }) + (i % 3 ? L(`M${x - 6} ${y - 2}H${x + 5}M${x - 7} ${y + 1.500}H${x + 6}`, '#9b947e', .8) : R(x - 4, y - 2, 9, 6, .5, '#f6f1e2'))).join('')),
  caseSpeech: () => openCase(P('M18 74V58Q34 50 50 58L52 74Z', '#39424f') + P('M34 55L42 74L48 57Q41 54 34 55Z', '#f3efe3') + P('M40 58L43 70L45 58Z', '#8c2f45') + `<g transform="rotate(-7 66 60)">` + R(53, 47, 27, 30, .5, '#e3dcc6') + R(51, 45, 27, 30, .5, '#fbf8ee') + L('M55 50H70', '#33302a', 1.600) + L('M55 55H74M55 58.500H73M55 62H74M55 65.500H70', '#7d7867', .9) + L('M54 54L75 67M75 54L54 67', '#b5382f', 1.100) + L('M53 60Q64 56 77 61', '#3b5a9a', 1.300) + '</g>'),
  bookTides: () => openBook('#f3ecd6', L('M20 36H44M20 41H44M20 46H42M20 51H44M20 56H43M20 61H44M56 36H80M56 41H80M56 46H78M56 51H80M56 56H79M56 61H80', '#a49b83', 1.300) + L('M12 38q2 -3 4 0t3 1M12 44q2 -3 4 0M12 50q2 -3 4 0t3 1M12 55q3 -2 4 1', '#7c7a76', .8) + L('M83 40l4 -2l-1 4l4 -2M83 48l5 -1M83 53l5 1l-4 3M84 62l5 -2', '#2b2a28', 1.800)),
  notebook: () => openBook('#eee7cf', L('M14 38H46M14 44H46M14 50H46M14 56H46M14 62H46M14 68H46M54 38H86M54 44H86M54 50H86M54 56H86M54 62H86M54 68H86', '#c9c0a2', .7) + `<g fill="#2f3b63" font-family="'Nanum Pen Script',cursive" font-size="7"><text x="15" y="43">20.11 heron</text><text x="15" y="49">20.24 crows (2)</text><text x="15" y="61">20.31 OWL</text></g>` + L('M66 66C62 60 64 52 70 50C68 46 72 42 75 45L80 46L75.500 48.500C78 56 74 64 66 66ZM68 66V72M71 65V72M64 72H75', '#2f3b63', 1.200)),
  queenPeg: () => `<g transform="rotate(180 50 50)">` + queen(50, 74, 1, true) + '</g>',
  queenFelt: () => `<g transform="rotate(112 50 52)">` + queen(50, 88, 1.050, false) + '</g>' + E(18, 40, 7, 16, '#3a7a55', 'transform="rotate(22 18 40)"') + E(15.500, 46, 3.500, 6, '#d9cda9', 'transform="rotate(22 15 46)"'),
  gloFur: () => THINGS.gloFur() + `<g transform="rotate(-9 52 62)">` + R(38, 52, 30, 17, 1, '#e9c9a0') + L('M42 57H56', '#8a3d2b', 1.500) + `<text x="53" y="66" font-size="8" text-anchor="middle" fill="#2f3b63" font-family="'Nanum Pen Script',cursive">4 1 7 0 2</text></g>`,
  gloRing: () => THINGS.gloRing() + `<g transform="rotate(4 57 20)">` + E(56.500, 22, 6, 2.600, 'none', 'stroke="#f0c34e" stroke-width="2.200"') + '</g>' + L('M66 12L70 8M67 18L73 17M61 9L62 4', '#f7e3a5', 1.600),
  umbGreen: () => ground(50, 40) + solid(rr(8, 36, 84, 30, 3), '#e2b64a', { w: 10 }) + `<g fill="#6b4a10" font-family="Vollkorn,serif" font-size="8.500" text-anchor="middle"><text x="50" y="49">REMEMBER WHO</text><text x="50" y="59">GAVE YOU THIS</text></g>` + P('M8 66H92V92H8Z M8 10H92V36H8Z', '#2c7050') + L('M22 10V36M50 10V36M78 10V36M22 66V92M50 66V92M78 66V92', '#174532', 2),
  mirror: () => ground(56, 20) + handled(C(44, 38, 26, '#b9bcc0') + C(44, 38, 26, 'none', 'stroke="#767a80" stroke-width="2"') + [0, 1, 2, 3, 4, 5, 6].map(q => { let t = ''; for (let i = 0; i < (q === 6 ? 8 : 12); i++) t += `M${29 + i * 2.500} ${24 + q * 4.300}v2.600`; return L(t, '#4c5157', .9); }).join('')),
  flask: () => ground(50, 32) + C(50, 56, 34, '#a5332c') + C(50, 56, 30, '#d9d6cb') + C(50, 56, 23, 'none', 'stroke="#a19d90" stroke-width="1.500"') + `<text x="50" y="64" font-size="24" text-anchor="middle" fill="#4a4740" font-family="'La Belle Aurore',cursive">A.O.</text>` + P('M27 40A28 28 0 0 1 50 28L48 32A24 24 0 0 0 31 42Z', '#fff', 'opacity=".7"')
};
const openTin2 = (lining, inner) => ground(50, 38) + solid(rr(14, 8, 72, 26, 6), '#2c5a6e', {}) + R(18, 12, 64, 19, 4, '#c9ced2') + solid(rr(12, 34, 76, 54, 8), '#2c5a6e', { shade: .4 }) + R(17, 39, 66, 44, 5, lining) + inner;
const openCase = inner => ground(50, 44) + solid(rr(8, 10, 84, 36, 5), '#7a4d29', {}) + R(13, 14, 74, 29, 2, '#c9b98f') + L('M13 28H87', '#8a6f47', 3) + solid(rr(6, 44, 88, 48, 5), '#8a5830', { w: 12, shade: .4, over: '' }) + R(11, 47, 78, 30, 2, '#a8946a') + inner + solid('M6 74H94V87Q94 92 89 92H11Q6 92 6 87Z', '#8a5830', { w: 8 }) + R(27, 74, 9, 7, 1, '#cfa64a') + R(64, 74, 9, 7, 1, '#cfa64a');
const openBook = (paper, inner) => ground(50, 42) + P('M6 34Q28 26 50 34Q72 26 94 34V86Q72 78 50 86Q28 78 6 86Z', '#3b2a22') + P('M9 31Q30 23 50 32V82Q30 74 9 82Z', paper) + P('M91 31Q70 23 50 32V82Q70 74 91 82Z', darken(paper, .95)) + P('M50 32V82L44 79V29Z', '#1c1210', 'opacity=".14"') + inner;

const GIFTS = {
  crab: () => ground(50, 28) + L('M26 72L14 66M25 78L12 78M28 84L17 90M74 72L86 66M75 78L88 78M72 84L83 90', '#a63f22', 4) + L('M30 66C20 58 18 50 22 44M70 66C80 58 82 50 78 44', '#c2542d', 5) + P('M22 48C12 44 14 30 24 28L22 38L30 32C32 42 28 48 22 48Z M78 48C88 44 86 30 76 28L78 38L70 32C68 42 72 48 78 48Z', '#cf6135') + solid('M22 74C22 60 36 56 50 56C64 56 78 60 78 74C78 86 64 92 50 92C36 92 22 86 22 74Z', '#cf6135', {}) + L('M43 57V50M57 57V50', '#a63f22', 3) + C(43, 48, 3, '#1c1210') + C(57, 48, 3, '#1c1210') + L('M42 78Q50 83 58 78', '#7e2b14', 2),
  sugar: () => ground(50, 17) + P('M34 66L52 60L68 66L50 73Z', '#fffdf6') + P('M34 66L50 73V93L34 86Z', '#ece5d6') + P('M68 66L50 73V93L68 86Z', '#cfc6b4') + C(41, 78, 1, '#d2c9b8') + C(45, 84, 1, '#d2c9b8') + C(58, 80, 1, '#b3a995'),
  pencil: () => ground(50, 36) + `<g transform="rotate(-9 50 88)">` + R(18, 84, 56, 7, 1, '#7b2f3b') + R(18, 84, 56, 2.500, 1, '#b05a63') + P('M74 84H75L87 87.500L74 91Z', '#ecd6ab') + P('M83 86.300L87 87.500L83 88.700Z', '#222') + R(13, 84, 6, 7, 1, '#cfa64a') + '</g>',
  stone: () => ground(50, 24) + solid('M26 86C22 74 30 62 44 60C58 57 74 64 76 78C77 88 70 93 50 93C36 93 28 92 26 86Z', '#868b86', {}) + L('M34 78Q48 68 68 74', '#b9beb6', 2) + R(43, 76, 16, 11, 1, '#f4efdf') + `<text x="51" y="85" font-size="9" text-anchor="middle" fill="#2b221d" font-family="'Hammersmith One',sans-serif">14</text>`,
  wool: () => ground(50, 22) + P('M28 86C22 78 30 70 36 74C36 64 48 62 52 70C58 62 70 66 68 75C78 74 80 88 70 90C62 96 36 95 28 86Z', '#ece4d0') + L('M34 82C40 74 46 84 40 86M50 76C58 74 60 84 52 86M64 80C70 80 70 88 62 88', '#b8ab8c', 2),
  flake: () => `<g transform="translate(50 60)">` + [0, 60, 120, 180, 240, 300].map(a => `<path d="M-6 -4L-9 -20L-4 -17L0 -32L4 -17L9 -20L6 -4Z" fill="#fbfaf4" transform="rotate(${a})"/>`).join('') + C(0, 0, 10, '#fbfaf4') + [30, 90, 150, 210, 270, 330].map(a => `<path d="M0 -4L-3 -9H3Z" fill="#a9c4b4" transform="rotate(${a})"/>`).join('') + '</g>',
  buns: () => ground(52, 30) + solid('M22 50L27 46L32 50L37 46L42 50L47 46L52 50L55 92H20Z', '#c9a877', { shade: .3, w: 7 }) + L('M28 56L30 88M46 56L45 86', '#a98654', 1.500) + solid('M50 90C46 74 56 66 68 66C80 66 88 74 85 88C84 93 52 94 50 90Z', '#c98744', { shade: .3, w: 9 }) + L('M59 74Q67 69 76 73', '#e9bb7c', 3) + C(62, 80, 1.200, '#4a2a18') + C(72, 78, 1.200, '#4a2a18') + C(77, 84, 1.200, '#4a2a18') + C(67, 86, 1.200, '#4a2a18'),
  pie: () => ground(48, 32) + solid('M20 74H76L70 91Q69 93 66 93H30Q27 93 26 91Z', '#c9ced2', { shade: .3, w: 7 }) + L('M30 77L33 91M39 77L41 91M48 77V91M57 77L55 91M66 77L63 91', '#8f979d', 1.500) + solid('M17 75C17 64 31 58 48 58C65 58 79 64 79 75Z', '#d9a45c', { shade: .28, w: 8 }) + P('M48 61L50 66L55.500 66L51 69.500L53 74L48 71L43 74L45 69.500L40.500 66L46 66Z', '#a8692e') + [22, 30, 38, 58, 66, 74].map(x => C(x, 74, 1.800, '#b87a38')).join('') + L('M66 62Q76 48 82 44', '#8a7550', 1.500) + `<g transform="rotate(14 86 40)">` + P('M76 33H98V48H76L72 40.500Z', '#e2c78e') + C(77, 40.500, 1.500, '#b5382f') + L('M81 38H94M81 43H91', '#3a2a20', 1.300) + '</g>'
};
const thing = (k, label, opened) => svg('0 0 100 100', (opened && OPENED[k] ? OPENED[k] : THINGS[k])(), label);
const gift = (k, label) => svg('0 0 100 100', GIFTS[k](), label);

/* ---------- the hatch ---------- */
const W = 640, H = 340, SILL = 276;
const FLAKES = [[48, 70, 2], [66, 104, 2.500], [84, 58, 2], [104, 88, 2.500], [122, 66, 2], [134, 112, 2.500], [58, 132, 2], [96, 128, 2], [118, 142, 2.500], [76, 160, 2.500], [44, 176, 2], [106, 182, 2], [138, 172, 2], [88, 36, 2], [70, 194, 2.500], [126, 200, 2]];
/* the same fall twice, one above the other, so that it can go round without a seam; the page moves it */
function weather(kind) {
  const c = id('w'), drop = (x, y, r, i) => kind === 'snow' || (kind === 'sleet' && i % 3 === 0) ? C(x, y, r, '#e9f0ec', 'opacity=".85"') : L(`M${x} ${y}l${kind === 'rain' ? '-3 17' : '-3 9'}`, '#dceaf0', 1.800, 'opacity=".7"');
  const more = kind === 'rain' ? FLAKES.concat(FLAKES.map(([x, y, r]) => [184 - x, (y + 71) % 190 + 24, r])) : FLAKES;
  return `<clipPath id="${c}"><path d="M34 214V92C34 48 62 24 92 24C122 24 150 48 150 92V214Z"/></clipPath><g clip-path="url(#${c})"><g class="fall ${kind}">` + [0, -190].map(up => more.map(([x, y, r], i) => drop(x, y + up, r, i)).join('')).join('') + '</g></g>';
}
function hall(clock, sky) {
  /* what lies behind the visitor: a big dark station hall, one window, snow, a clock that keeps time */
  const g = id('g'), [h, m] = clock || [20, 10];
  let s = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3d3c"/><stop offset="1" stop-color="#1c2726"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${g})"/>`;
  s += P('M34 214V92C34 48 62 24 92 24C122 24 150 48 150 92V214Z', '#47646b') + P('M34 214V150C70 138 116 160 150 146V214Z', '#5d7c80');
  s += weather(sky || 'snow');
  s += L('M92 24V214M34 92H150M34 150H150', '#1f2c2b', 5) + L('M34 214V92C34 48 62 24 92 24C122 24 150 48 150 92V214', '#1f2c2b', 7) + R(26, 212, 132, 9, 1, '#1f2c2b');
  s += '<g transform="translate(0 17)">' + L('M540 -17V32', '#141b1a', 5) + C(540, 74, 42, '#141b1a') + C(540, 74, 36, '#efe9d6');
  for (let i = 0; i < 12; i++) s += `<path d="M540 ${i % 3 ? 43 : 42}V${i % 3 ? 47 : 51}" stroke="#231d1b" stroke-width="${i % 3 ? 2 : 4}" transform="rotate(${i * 30} 540 74)"/>`;
  s += `<path d="M540 78V54" stroke="#231d1b" stroke-width="5" stroke-linecap="round" transform="rotate(${(h % 12) * 30 + m / 2} 540 74)"/><path d="M540 80V45" stroke="#231d1b" stroke-width="3" stroke-linecap="round" transform="rotate(${m * 6} 540 74)"/>` + C(540, 74, 3.500, '#6a2229') + '</g>';
  s += R(0, 250, W, 90, 0, '#182120');
  return s;
}
const sill = () => R(0, SILL, W, H - SILL, 0, '#7c4b2b') + R(0, SILL, W, 9, 0, '#a86f43') + P(`M230 ${SILL}Q320 ${SILL + 13} 410 ${SILL}L410 ${SILL + 9}Q320 ${SILL + 20} 230 ${SILL + 9}Z`, '#8f5a35') + L(`M0 ${SILL + 26}C120 ${SILL + 21} 240 ${SILL + 34} 380 ${SILL + 27}S560 ${SILL + 31} 640 ${SILL + 25}M0 ${SILL + 46}C160 ${SILL + 52} 300 ${SILL + 41} 640 ${SILL + 49}`, '#5f371e', 2, 'opacity=".6"');

const darken = (hex, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
function hand(x, y, flip, skin, big, grip) {
  const k = big ? 1.42 : 1, d = darken(skin, .72);
  return `<g transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k})">` + P('M-24 6C-28 -12 -14 -24 6 -22C22 -20 32 -8 30 4C29 10 22 12 -4 12C-16 12 -22 12 -24 6Z', '#1c1210', 'opacity=".3" transform="translate(3 3)"') +
    P('M-24 6C-28 -12 -14 -24 6 -22C22 -20 32 -8 30 4C29 10 22 12 -4 12C-16 12 -22 12 -24 6Z', skin) + P('M22 -10C36 -10 40 -2 36 4C32 8 22 6 18 0Z', skin) +
    L(grip ? 'M-16 -2V10M-5 -4V11M7 -3V11' : 'M-17 -1C-18 4 -17 8 -15 11M-6 -3C-7 3 -6 8 -4 11M6 -3C6 3 7 8 8 11', d, 1.800) + L('M20 -2C24 3 30 5 35 3', d, 1.600) + P('M-22 -4C-20 -16 -8 -21 4 -19C-6 -16 -14 -10 -16 -2Z', '#fff', 'opacity=".16"') + `</g>`;
}
function coatBody(c) {
  const col = c.c, dk = darken(col, .72), dkk = darken(col, .52), lt = darken(col, 1.16);
  const body = 'M176 380C172 240 168 130 200 84C226 60 262 44 284 34V-20H356V34C378 44 414 60 440 84C472 130 468 240 464 380Z';
  const cl = id('b'); let s = `<clipPath id="${cl}"><path d="${body}"/></clipPath>` + P(body, '#0c1110', 'opacity=".35" transform="translate(14 6)"') + P(body, col) + `<g clip-path="url(#${cl})">`;
  if (c.check) for (let i = 0; i < 14; i++) s += L(`M${140 + i * 27} 20V340`, c.check, 3, 'opacity=".5"') + L(`M140 ${30 + i * 26}H500`, c.check, 3, 'opacity=".5"');
  if (c.style === 'cardigan') for (let i = 0; i < 30; i++) s += L(`M${146 + i * 12} 20V340`, dk, 2, 'opacity=".45" stroke-dasharray="5 4"');
  if (c.style === 'wax') s += L('M170 130C210 170 190 230 220 300M470 150C430 200 450 250 420 320', lt, 5, 'opacity=".35"');
  if (c.style === 'anorak') s += L('M150 130H490M150 196H490', dk, 4, 'opacity=".7"') + P('M150 134H490V146H150Z', lt, 'opacity=".35"');
  s += P('M400 20C470 90 480 220 470 340H520V20Z', dkk, 'opacity=".5"') + P('M196 74C160 110 152 210 156 340H176C170 230 176 130 214 76Z', lt, 'opacity=".45"');
  s += '</g>';
  const open = (inner, tie) => P('M288 26L320 190L352 26Z', inner) + (tie && !c.scarf && !c.headscarf && !c.notie ? P('M312 44H328L332 62L326 150L320 164L314 150L308 62Z', tie) : '');
  const lapel = (f, deep = 190) => P(`M288 26C268 34 258 44 250 60L270 98L262 108L318 ${deep}L320 ${deep}L296 26Z`, f) + P(`M352 26C372 34 382 44 390 60L370 98L378 108L322 ${deep}L320 ${deep}L344 26Z`, darken(f, .84)) + L(`M250 60L270 98L262 108L318 ${deep}M390 60L370 98L378 108L322 ${deep}`, dkk, 2.200);
  const button = (x, y, f, r = 7) => C(x + 1.500, y + 2, r, '#120c0a', 'opacity=".4"') + C(x, y, r, f) + C(x - 1.500, y - 1.500, r * .5, '#fff', 'opacity=".25"') + C(x - 2, y, 1, '#120c0a') + C(x + 2, y, 1, '#120c0a');
  if (['overcoat', 'greatcoat', 'mac'].includes(c.style)) {
    s += open('#e6e0d0', c.style === 'mac' ? '#53605a' : darken(col, .5)) + lapel(lt === col ? col : darken(col, 1.08)) + L('M320 190V340', dkk, 3);
    const bc = c.style === 'greatcoat' ? '#c9a24a' : darken(col, .42);
    [212, 246].forEach((y, i) => { s += button(308, y, c.odd && i === 0 ? '#c0504a' : bc); if (c.style !== 'overcoat') s += button(352, y, bc); });
    if (c.style === 'mac') s += R(150, 262, 340, 16, 0, dk) + R(300, 259, 34, 22, 3, '#b9a166') + R(306, 264, 22, 12, 1, dk);
    if (c.style === 'greatcoat') s += L('M212 86L262 70M428 86L378 70', dk, 12);
  } else if (c.style === 'dinner') {
    s += P('M276 28L320 214L364 28Z', '#f5f2e8') + L('M320 70V210', '#d5cfbf', 1.500) + C(320, 104, 3, '#17181c') + C(320, 138, 3, '#17181c') + C(320, 172, 3, '#17181c') + P('M284 28C256 40 252 70 262 100C272 140 300 190 318 226L324 214C300 160 286 100 296 28Z', '#2c2d34') + P('M356 28C384 40 388 70 378 100C368 140 340 190 322 226L318 214C340 160 354 100 344 28Z', '#202127') + P('M320 46L292 32V62L320 50L348 62V32Z', '#0d0d10') + R(314, 41, 12, 13, 2, '#26262c') + P('M418 120L446 112L444 130L424 134Z', '#f5f2e8');
  } else if (c.style === 'duffel') {
    s += P('M244 58C256 28 384 28 396 58C392 86 350 98 320 98C290 98 248 86 244 58Z', darken(col, .84)) + P('M262 56C274 38 366 38 378 56C370 74 346 82 320 82C294 82 270 74 262 56Z', dkk) + L('M320 98V340', dkk, 3);
    [136, 188, 240].forEach(y => { s += L(`M286 ${y}H354`, '#d8c49a', 3.500) + `<g transform="rotate(-8 320 ${y})">` + P(rr(302, y - 6, 36, 12, 6), '#8a5a2c') + P(rr(304, y - 5, 26, 4, 2), '#d39a5c') + '</g>'; });
  } else if (c.style === 'oilskin') {
    s += P('M262 40C276 24 364 24 378 40L366 76H274Z', darken(col, .86)) + P('M278 42C290 34 350 34 362 42L356 60H284Z', '#33424a') + P('M308 74H346V340H308Z', darken(col, .9)) + L('M308 74V340', dkk, 3);
    [104, 154, 204, 254].forEach(y => { s += R(314, y - 7, 26, 15, 3, '#bfb79f') + R(318, y - 3, 18, 7, 1, '#6f6a5c'); });
    s += P('M196 78C176 110 166 170 168 220C178 170 190 120 214 84Z', '#fff4c4', 'opacity=".5"');
  } else if (c.style === 'fur' || c.style === 'panto') {
    s += L('M320 120V340', dkk, 3); if (c.style === 'fur') s += button(320, 200, '#d9b45b', 9) + button(320, 246, '#d9b45b', 9);
    let f = ''; for (let i = 0; i <= 26; i++) { const a = Math.PI * (i / 26), x = 320 - Math.cos(a) * 104, y = 44 + Math.sin(a) * 72; f += C(x.toFixed(1), y.toFixed(1), 25, i % 2 ? c.fur : darken(c.fur, .9)); }
    s += f; for (let i = 0; i <= 22; i++) { const a = Math.PI * (i / 22), x = 320 - Math.cos(a) * 100, y = 40 + Math.sin(a) * 68; s += L(`M${x.toFixed(1)} ${y.toFixed(1)}l${(-Math.cos(a) * 14).toFixed(1)} ${(Math.sin(a) * 14).toFixed(1)}`, darken(c.fur, 1.18), 3, 'opacity=".7"'); }
    if (c.style === 'panto') { s += P('M246 30Q320 130 394 30Z', c.skin) + P('M320 118L304 150L320 176L336 150Z', '#6fc0b8') + P('M320 118L304 150H320Z', '#b8ebe4'); for (let i = 0; i < 26; i++) s += C(170 + (i * 97) % 300, 150 + (i * 53) % 118, 3.500, i % 3 ? '#e58db0' : '#ffd9e6', 'opacity=".9"'); }
    else s += C(414, 150, 9, '#7fa3a0') + C(414, 150, 5, '#d8ecea');
  } else if (c.style === 'anorak' || c.style === 'wax') {
    s += P('M256 48C270 26 370 26 384 48L370 88H270Z', c.style === 'wax' ? '#6b4a2c' : darken(col, .82)) + P('M276 46C290 34 350 34 364 46L356 68H284Z', dkk) + L('M320 86V340', '#d8d2c0', 5, 'stroke-dasharray="3 3" stroke-linecap="butt"') + R(315, 118, 10, 18, 2, '#b9b4a6');
    if (c.style === 'wax') s += P(rr(196, 206, 86, 56, 5), darken(col, .88)) + P(rr(358, 206, 86, 56, 5), darken(col, .76)) + C(239, 222, 5, '#c9a24a') + C(401, 222, 5, '#c9a24a');
  } else if (c.style === 'uniform') {
    s += open('#c9d3dc', '#1b1f28') + lapel(darken(col, 1.25), 176) + L('M320 176V340', dkk, 3) + [200, 234, 264].map(y => C(320, y, 7, '#d3a63f') + C(318, y - 2, 2.500, '#f6e2a4')).join('') + P(rr(212, 128, 54, 34, 3), darken(col, 1.18)) + L('M212 138H266', dkk, 2) + P('M374 128L396 122L418 128L396 146Z', '#d3a63f') + C(396, 132, 5, '#a3342b') + L('M190 98C186 130 186 170 190 210', '#b9382f', 3);
  } else if (c.style === 'cape') {
    s += P('M320 60L238 340H402Z', '#dfe7ea') + P('M306 70H334V340H306Z', '#fff') + P('M240 60L320 66L236 340H196Z', c.lining) + P('M400 60L320 66L404 340H444Z', darken(c.lining, .8)) + P('M196 74C150 120 146 230 150 340H226C232 230 262 130 316 64L288 30C262 36 224 48 196 74Z', col) + P('M444 74C490 120 494 230 490 340H414C408 230 378 130 324 64L352 30C378 36 416 48 444 74Z', dk) + C(320, 66, 9, '#d3a63f') + P('M296 28H344L334 56H306Z', '#fff') + C(352, 118, 11, '#cfd6d8') + C(352, 118, 8, '#f8f6ea') + L('M352 118V112M352 118H356', '#222', 1.500) + L('M340 100L352 107', '#cfd6d8', 3);
  } else if (c.style === 'cardigan') {
    s += P('M276 28C290 40 350 40 364 28L330 190H310Z', '#e9ddc6') + L('M300 40C306 50 334 50 340 40', '#c3b492', 3) + L('M280 28L318 192V340', dk, 9) + L('M360 28L322 192V340', dkk, 9) + [212, 250].map(y => button(309, y, '#5d3a2c', 7)).join('');
  }
  if (c.scarf) { s += P('M252 30C280 62 360 62 388 30C398 52 390 74 366 82C336 92 300 92 274 82C250 74 242 52 252 30Z', c.scarf) + P('M258 48C290 74 350 74 384 46C386 62 376 76 354 82C330 88 300 86 276 80C258 72 252 62 258 48Z', darken(c.scarf, .8)) + P('M338 78L372 74L382 176L344 182Z', c.scarf) + P('M360 76L372 74L382 176L366 179Z', darken(c.scarf, .8)) + L('M346 182L345 194M355 181L355 193M364 179L366 191M374 178L377 189', c.scarf, 4) + L('M341 148L379 143M342 160L380 155', darken(c.scarf, 1.28), 4); }
  if (c.headscarf) s += P('M236 -8C250 40 290 66 320 70C350 66 390 40 404 -8Z', c.headscarf) + P('M318 60L286 128L320 96L352 132L324 60Z', darken(c.headscarf, .82)) + P('M320 -4C300 20 296 40 320 52C344 40 340 20 320 -4Z', c.skin) + [[262, 14], [280, 40], [364, 34], [380, 10]].map(([x, y]) => C(x, y, 5, '#e9d9a8')).join('') + C(320, 62, 9, darken(c.headscarf, 1.2));
  return s;
}
function sleeves(c) {
  const col = c.style === 'dinner' ? '#1d1e23' : c.c, dk = darken(col, .72), dkk = darken(col, .5), lt = darken(col, 1.14);
  const cuff = (flip) => ({ dinner: P('M-30 -30H30L26 -18H-26Z', '#f5f2e8'), uniform: L('M-30 -36H30', '#d3a63f', 4), cape: P('M-30 -44H30L28 -22H-28Z', '#fff'), fur: [-22, -8, 6, 20].map(x => C(x, -28, 13, c.fur || '#ccc')).join(''), panto: [-22, -8, 6, 20].map(x => C(x, -28, 13, c.fur || '#ccc')).join('') }[c.style] || L('M-31 -38H31', dkk, 2.500, 'opacity=".7"'));
  const arm = 'M-10 -226C-58 -214 -84 -140 -82 -78C-80 -26 -58 -12 -32 -12H28C36 -30 30 -44 12 -58C-8 -76 -12 -130 4 -190Z';
  const one = flip => `<g transform="translate(${flip ? 428 : 212} ${SILL - 4}) scale(${flip ? -1 : 1} 1)"><g transform="scale(1 ${c.face ? .56 : 1})">` + P(arm, '#120c0a', 'opacity=".3" transform="translate(7 4)"') + P(arm, flip ? dk : col) + P('M-10 -226C-58 -214 -84 -140 -82 -78C-80 -26 -58 -12 -32 -12H-16C-52 -30 -62 -80 -56 -130C-52 -170 -36 -206 -10 -226Z', flip ? dkk : lt, 'opacity=".5"') + '</g>' + cuff(flip) + '</g>';
  const skin = c.skin; let s = '';
  if (c.left === 'pocket') s += `<g transform="translate(428 134)">` + P('M10 -88C58 -76 82 0 60 62C50 92 30 104 14 102L-26 92C0 70 8 10 -8 -52Z', dk) + P('M10 -88C58 -76 82 0 60 62C52 86 38 98 24 102C44 60 44 -30 10 -88Z', dkk, 'opacity=".6"') + P('M-30 78L30 88L26 98L-32 88Z', dkk) + '</g>';
  else if (c.left === 'pinned') s += `<g transform="translate(428 134)">` + P('M10 -88C58 -76 66 -10 48 62C32 90 -4 90 -20 74C-6 40 2 0 -8 -52Z', dk) + P('M48 62C32 90 -4 90 -20 74L-12 40C6 56 34 52 52 34Z', dkk) + L('M-6 60L26 55', '#e9ecec', 3.500) + C(-8, 60, 5, '#e8a0b0') + '</g>';
  else s += one(true) + hand(428, SILL - 4, true, skin, c.big, c.grip);
  s += one(false) + hand(212, SILL - 4, false, skin, c.big, c.grip);
  return s;
}
function extras(c) {
  const x = c.extra || []; let s = '';
  if (x.includes('wet')) for (const [a, b] of [[190, 120], [208, 150], [236, 96], [430, 110], [452, 150], [410, 88], [180, 190], [462, 200], [250, 130], [392, 140], [222, 190], [436, 190]]) s += P(`M${a} ${b}C${a - 4} ${b + 7} ${a - 3} ${b + 11} ${a} ${b + 11}C${a + 3} ${b + 11} ${a + 4} ${b + 7} ${a} ${b}Z`, '#dceaf0', 'opacity=".8"');
  if (x.includes('hair')) for (let i = 0; i < 18; i++) s += L(`M${184 + (i * 67) % 270} ${130 + (i * 41) % 110}q6 -5 11 1`, '#efe6d2', 1.600);
  if (x.includes('woolbits')) for (const [a, b] of [[206, 140], [424, 170], [380, 120]]) s += C(a, b, 6, '#ece4d0') + C(a + 6, b + 3, 5, '#ddd2b8');
  if (x.includes('flour')) for (const [a, b, r] of [[206, 170, 15], [226, 196, 10], [420, 150, 12], [286, 220, 9]]) s += C(a, b, r, '#f4efe4', 'opacity=".45"');
  if (x.includes('seed')) for (let i = 0; i < 12; i++) s += E(196 + (i * 53) % 230, 120 + (i * 37) % 110, 3, 1.800, '#e8cf8a', `transform="rotate(${i * 40} ${196 + (i * 53) % 230} ${120 + (i * 37) % 110})"`);
  if (x.includes('crumbs')) for (let i = 0; i < 9; i++) s += C(230 + (i * 71) % 180, 206 + (i * 29) % 50, 2.500, '#d9b07a');
  if (x.includes('mud')) for (const [a, b, r] of [[182, 236, 9], [198, 252, 6], [456, 226, 8], [440, 250, 5]]) s += C(a, b, r, '#4a3524', 'opacity=".8"');
  if (x.includes('soot')) for (const [a, b, r] of [[236, 190, 12], [410, 200, 14]]) s += C(a, b, r, '#0d0f13', 'opacity=".35"');
  return s;
}
function counterTop(c) {
  const x = c.extra || []; let s = '';
  if (x.includes('lead')) s += L(`M246 ${SILL - 4}C290 ${SILL + 22} 300 ${SILL + 40} 296 ${H}`, '#a3342b', 6) + L(`M246 ${SILL - 4}C290 ${SILL + 22} 300 ${SILL + 40} 296 ${H}`, '#d4675a', 1.500);
  if (x.includes('bag')) s += `<g transform="translate(300 ${SILL - 54})">` + L('M14 6C14 -26 62 -26 62 6', '#3a1c2c', 5) + P('M0 6H76L84 60H-8Z', '#6b2b45') + P('M0 6H76L78 20H-2Z', '#8a3d5b') + R(32, 12, 12, 12, 2, '#d9b45b') + '</g>';
  if (x.includes('paper')) s += `<g transform="translate(286 ${SILL - 14}) rotate(-3)">` + P('M0 0H92V16H0Z', '#e6e0cf') + P('M0 0H92V5H0Z', '#f6f2e4') + L('M8 9H40M8 12H34M50 9H84', '#8b8577', 1.500) + '</g>';
  if (x.includes('books')) s += R(284, SILL - 16, 84, 16, 2, '#7a3b34') + R(290, SILL - 30, 74, 14, 2, '#35606a') + R(292, SILL - 42, 66, 12, 2, '#b98a3a') + R(284, SILL - 12, 80, 3, 0, '#e8dfc8') + R(294, SILL - 27, 66, 3, 0, '#e8dfc8');
  if (x.includes('rings')) s += C(206, SILL - 6, 6, '#58b0a6') + C(222, SILL - 6, 5, '#e2b64a') + C(434, SILL - 6, 6, '#c8425e') + [196, 207, 218].map(a => E(a, SILL + 6, 4, 3, '#c8304a')).join('');
  return s;
}
function child(c, x, y, k, small) {
  const hat = small ? small.hat : c.hat, bob = small ? small.bobble : c.bobble;
  let s = `<g transform="translate(${x} ${y}) scale(${k})">`;
  s += solid('M-92 120C-92 70 -60 56 0 56C60 56 92 70 92 120Z', c.c, {});
  s += solid('M0 -52C46 -52 66 -18 62 22C58 62 34 80 0 80C-34 80 -58 62 -62 22C-66 -18 -46 -52 0 -52Z', c.skin, { shade: .16, w: 14 });
  s += P('M-62 14C-74 10 -76 34 -58 38Z M62 14C74 10 76 34 58 38Z', darken(c.skin, .9));
  s += P('M-60 6C-58 -14 -44 -26 -30 -28L-22 -8L-10 -28L4 -6L16 -28L30 -8L38 -28C50 -20 58 -8 60 6L66 -34H-66Z', c.hair);
  s += C(-24, 20, 7.500, '#231d1b') + C(24, 20, 7.500, '#231d1b') + C(-26, 17, 2.500, '#fff') + C(22, 17, 2.500, '#fff') + L('M-34 4Q-24 -2 -14 4M14 4Q24 -2 34 4', c.hair, 4) + E(-38, 40, 10, 7, '#d9604a', 'opacity=".35"') + E(38, 40, 10, 7, '#d9604a', 'opacity=".35"');
  s += P('M-9 42C-9 32 9 32 9 42C9 50 -9 50 -9 42Z', darken(c.skin, .86));
  s += solid('M-68 -22C-70 -84 -38 -104 0 -104C38 -104 70 -84 68 -22Z', hat, {}) + L('M-52 -60H52M-60 -42H60', darken(hat, 1.35), 6, 'opacity=".55"') + solid(rr(-74, -36, 148, 24, 11), darken(hat, 1.12), { w: 6 }) + [-60, -44, -28, -12, 4, 20, 36, 52].map(q => L(`M${q + 4} -32V-17`, darken(hat, .75), 3)).join('');
  s += [[0, -114, 20], [-14, -106, 13], [14, -106, 13], [-8, -124, 13], [9, -123, 13]].map(([a, b, r]) => C(a, b, r, bob)).join('') + C(6, -108, 13, darken(bob, .85), 'opacity=".5"');
  return s + '</g>';
}
function oldFace(c) {
  return `<g transform="translate(320 128)">` + P('M-68 24C-82 -40 -50 -86 0 -88C50 -86 82 -40 68 24C60 40 -60 40 -68 24Z', '#c9c7be') + C(0, -96, 28, '#c5c3ba') + L('M-16 -106C-6 -116 8 -116 16 -106M-20 -94C-6 -104 8 -104 20 -94', '#a5a39a', 3) +
    solid('M0 -58C46 -58 62 -22 58 18C54 62 28 84 0 84C-28 84 -54 62 -58 18C-62 -22 -46 -58 0 -58Z', c.skin, { shade: .16, w: 14 }) + P('M-62 14C-66 -44 -40 -72 0 -72C40 -72 66 -44 62 14C56 -8 48 -24 30 -32C10 -30 -20 -34 -36 -28C-50 -20 -58 -4 -62 14Z', '#dedcd4') + L('M-34 -30C-20 -48 -8 -58 0 -70M32 -34C24 -48 10 -60 2 -70M-54 -8C-52 -34 -36 -54 -14 -66M54 -8C52 -34 38 -54 16 -66', '#b9b7ae', 2.500) +
    C(-24, 8, 18, '#fff', 'opacity=".28"') + C(24, 8, 18, '#fff', 'opacity=".28"') + L('M-42 8A18 18 0 1 1 -42 8.100M6 8A18 18 0 1 1 6 8.100M-6 6Q0 1 6 6M-42 5L-58 0M42 5L58 0', '#5d3a2c', 3) + C(-23, 9, 5.500, '#231d1b') + C(25, 9, 5.500, '#231d1b') + C(-25, 7, 1.800, '#fff') + C(23, 7, 1.800, '#fff') + L('M-38 -16Q-24 -23 -12 -16M12 -16Q24 -23 38 -16', '#b9b7ae', 4) +
    L('M-1 14C-6 26 -8 32 0 34', darken(c.skin, .7), 2.500) + L('M-18 52Q0 62 20 50', '#8d4a3c', 3.500) + L('M-40 30C-36 40 -30 46 -26 48M40 30C36 40 32 44 28 46M-44 14L-50 10M44 14L50 10M-30 -34Q0 -40 30 -34', darken(c.skin, .8), 1.800) + '</g>';
}
/* The moment a thing changes hands. Most people stand it on the counter between their hands.
   A few do something with it that they tell us about, and the picture has to agree with the words. */
const SIZE = { umbDuck: 1.9, umbGreen: 1.9, queenPeg: 1.7, keyCork: 1.6, keyWhistle: 1.6, toyWorn: 1.6, toyRabbit: 1.6, cage: 1.7, bookTides: 1.3 };
const stand = (k, x = 320, z = SIZE[k] || 1.4, opened) => `<g class="given"><g transform="translate(${x} ${SILL + 5}) scale(${z}) translate(-50 -93)">${(opened && OPENED[k] ? OPENED : THINGS)[k]()}</g></g>`;
const overhead = art => `<g class="given up"><g transform="translate(320 58) scale(5) translate(-50 -47)">${art}</g></g>`;
const lensUp = skin => `<g class="given"><g transform="translate(320 96)">` + P('M-9 62H9L12 176H-12Z', '#7a4a2a') + R(-12, 56, 24, 14, 3, '#a87f2b') + C(0, 0, 66, '#8a631c') + C(0, 0, 62, '#c79a3c') + C(0, 0, 54, skin) + E(0, 4, 47, 33, darken(skin, .8)) + E(0, 4, 44, 29, '#fbf8ee') + C(2, 4, 26, '#6b3f22') + C(2, 4, 25, 'none', 'stroke="#3f2414" stroke-width="3"') + C(2, 4, 13, '#1a100c') + C(-7, -6, 7, '#fff') + L('M-47 4C-34 -36 34 -36 47 4', darken(skin, .5), 5) + L('M-34 -24L-42 -34M-18 -33L-22 -45M2 -36V-48M22 -32L27 -44M37 -22L46 -31', darken(skin, .4), 4) + P('M-46 -28C-34 -46 -16 -52 2 -52C-18 -44 -32 -34 -40 -18Z', '#fff', 'opacity=".35"') + '</g></g>';
/* v: a visitor (or null for an empty hatch). o: { oneMitten, sky, thing, gone }, where thing is what has just been handed over */
function hatch(v, clock, label, o = {}) {
  let s = hall(clock, o.sky);
  if (v && !o.gone) {
    const c = v.coat, k = o.thing, came = k || o.still ? '' : c.style === 'child' ? 'came pops' : c.face ? 'came bends' : 'came';
    if (c.style === 'child') {
      s += `<g class="${came}">` + (c.small ? child(c, 236, 188, .92) + child(c, 420, 268, .82, c.small) : child(c, 320, 190, 1)) + '</g>';
      s += sill();
      const m = (x, f, col, th) => `<g transform="translate(${x} ${SILL + 2}) scale(${f} 1)">` + P('M-20 10C-24 -14 -14 -26 2 -26C18 -26 24 -12 22 10Z', col) + P('M16 -8C28 -14 36 -4 30 6C26 10 20 8 16 4Z', th) + L('M-12 -14l3 4l3 -4M0 -14l3 4l3 -4M-14 -4l3 4l3 -4M-2 -4l3 4l3 -4', darken(col, .7), 1.500) + '</g>';
      if (c.small) s += m(150, 1, c.mitten, c.thumb) + (o.oneMitten ? hand(322, SILL - 2, true, c.skin, false).replace('scale(-1 1)', 'scale(-.72 .72)') : m(318, -1, c.mitten, c.thumb)) + (k ? stand(k, 420, 1) + m(376, .8, '#7b2f3b', '#7b2f3b') + m(464, -.8, '#7b2f3b', '#7b2f3b') : '');
      else s += m(220, 1, c.mitten, c.thumb) + (k ? `<g class="given">${m(420, -1, c.mitten, c.thumb)}</g>` : hand(424, SILL - 2, true, c.skin, false).replace('scale(-1 1)', 'scale(-.72 .72)'));
    } else if (c.face && !k) {
      if (came) s += `<g class="upright" opacity="0"><g transform="translate(0 -34)">${coatBody({ ...c, face: false })}</g></g>`; /* only a cardigan, until she bends down */
      s += `<g class="${came}"><g transform="translate(0 74)">${coatBody({ ...c, scarf: null })}</g>` + oldFace(c) + '</g>' + sill() + sleeves(c) + INK; }
    else {
      const w = c.big ? 1.1 : c.slim ? .86 : c.notie ? .92 : 1, g = w === 1 ? '<g>' : `<g transform="translate(${320 * (1 - w)} 0) scale(${w} 1)">`, bare = { ...c, face: false };
      if (k === 'gloRing') bare.left = null; /* the other hand comes out of its pocket */
      if (k) bare.extra = (c.extra || []).filter(x => !['bag', 'paper', 'books'].includes(x));
      if (k === 'umbStars') s += overhead(canopy('#1d2338', '#6d7590', true));
      if (k === 'umbGreen' && c.style === 'cape') s += overhead(canopy('#2c7050', '#174532', false));
      s += `<g class="${came}">` + g + `<g transform="translate(0 -34)">${coatBody(bare)}${extras(bare)}</g></g></g>` + sill() + `<g class="${came}">` + g + sleeves(bare) + counterTop(bare) + '</g></g>';
      if (c.face) s += INK;
      if (k === 'gloRing') s += L(`M${428 - 8} ${SILL + 1}v7`, '#f0c34e', 4.500);
      if (k === 'mitSnow') s += stand(k, 212, 1.5);
      else if (k === 'lens') s += lensUp(c.skin);
      else if (k && !(k === 'umbStars' || (k === 'umbGreen' && c.style === 'cape'))) s += stand(k, 320, undefined, k === 'mouthpiece' || k === 'mirror');
    }
  } else s += sill();
  return svg(`0 0 ${W} ${H}`, s, label);
}
const INK = C(206, SILL - 10, 5, '#26304a', 'opacity=".75"') + C(222, SILL - 4, 4, '#26304a', 'opacity=".75"');
/* the last picture: the hatch from the other side, with the tin on the counter */
function otherSide(opened, label) {
  let s = R(0, 0, W, H, 0, '#a9c4b4');
  for (let y = 0; y < 7; y++) for (let x = 0; x < 11; x++) s += R(x * 64 - (y % 2 ? 32 : 0) + 1, y * 40 + 1, 62, 38, 1, (x * 7 + y * 3) % 5 ? '#b3ccbd' : '#a4bfaf');
  s += R(76, 34, 78, 58, 1, '#c6dacd') + [70, 158, 246].map(y => R(300, y, 340, 9, 0, '#7c4b2b') + R(300, y + 9, 340, 7, 0, '#1c1210', 'opacity=".18"')).join('') + L('M320 0V30', '#141b1a', 3) + P('M270 58C274 34 296 28 320 28C344 28 366 34 370 58Z', '#6a2229') + E(320, 58, 50, 7, '#fbeebf') + P('M270 58L150 276H490L370 58Z', '#fff3c4', 'opacity=".22"');
  s += sill();
  s += `<g transform="translate(190 ${SILL - 200}) scale(2.2)">${opened ? openTin() : THINGS.tin()}</g>`;
  const me = { c: '#8c2f2c', skin: '#dcab8c' };
  const arm = f => `<g transform="translate(${f ? 470 : 170} ${H + 6}) scale(${f ? -1 : 1} 1)">` + P('M-70 30L-30 -40L26 -34L40 30Z', me.c) + P('M-30 -40L26 -34L25 -24L-34 -30Z', darken(me.c, .7)) + '</g>' + hand(f ? 462 : 178, H - 40, !f ? false : true, me.skin, false).replace(/scale\((-?)1 1\)/, 'scale($11.25 -1.25)');
  s += arm(false) + arm(true);
  return svg(`0 0 ${W} ${H}`, s, label);
}
const openTin = () => ground(50, 38) + R(-40, 82, 52, 9, 3, '#bd4a3d') + R(-37, 84, 30, 2, 1, '#e58c72') + ground(-14, 26, 92) + P('M20 46H80L84 58H16Z', '#4c1613') +
  `<g transform="translate(34 24) rotate(-14)">` + solid('M2 0C8 -4 14 -4 20 0L17 18H5Z', '#e4d5b2', { w: 4 }) + L('M6 0L8 16M11 -2V16M16 0L14 16', '#b39c6c', 1) + solid('M5 18H17L19 32H3Z', '#2f2622', { w: 4 }) + '</g>' + P('M50 36L74 30L78 52L54 56Z', '#f1ead6') + L('M55 40L72 36M56 45L73 41M57 50L68 47', '#8d8672', 1.300) + `<g>` + P('M40 48C44 43 52 43 56 48C52 52 44 52 40 48Z', '#c5cdd0') + P('M56 48L61 44V52Z', '#c5cdd0') + C(44, 47.500, .9, '#222') + '</g>' +
  solid('M16 56H84V87Q84 92 79 92H21Q16 92 16 87Z', '#a63a32', { w: 12, shade: .4 }) + E(36, 74, 12, 11, '#e8d6a4') + P('M28 78Q31 69 36 69Q42 69 45 76Q40 81 28 78Z', '#4d7a66') + P('M45 76L49 73L48.500 81Z', '#4d7a66');
/* what the woman in the green headscarf draws */
const ants = () => {
  const ant = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="#2f3b63" stroke-width="${2.6 / Math.sqrt(k)}" stroke-linecap="round"><ellipse cx="-13" cy="0" rx="9" ry="6.500"/><ellipse cx="1" cy="-1" rx="5" ry="4"/><circle cx="11" cy="-3" r="5"/><path d="M-2 3L-8 14M1 3L1 15M4 2L11 13M-3 -4L-9 -13M1 -5L2 -15M4 -4L11 -14M14 -7Q18 -14 23 -14M15 -6Q21 -10 26 -8"/></g>`;
  return svg('0 0 320 130', `<rect width="320" height="130" fill="#eef0e2"/><path d="M0 28H320M0 56H320M0 84H320M0 112H320" stroke="#c3cdb8" stroke-width="1"/>` + ant(38, 72, .62) + `<g fill="none" stroke="#2f3b63" stroke-width="3" stroke-linecap="round"><path d="M122 32C146 30 156 50 150 66C144 84 118 86 106 70C96 54 102 34 124 33M144 76L166 104L160 109L138 82"/></g>` + ant(242, 66, 2.500), 'A small ant, a round thing with a handle, and the same ant, enormous');
};
const api = { thing, gift, hatch, otherSide, ants, THINGS, OPENED, GIFTS };
root.LostArt = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
