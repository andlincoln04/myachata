// The gym and the hoop as SVG strings, 390x844.
const FLOOR = 752, WALL = 430, MILK = '#F7F6EC', RIM = { x: 195, y: 292, half: 61 };

// Sunset city like the reference: gradient sky, pastel art-deco blocks, palm silhouettes, a violet wall and a pink-violet court.
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function palm(x, h, lean, rnd) {
  const cx = x + lean, cy = WALL - h, f = n => +n.toFixed(1);
  let d = `<path d="M${x - 6},${WALL} Q${f(x + lean * .4 - 4)},${f(WALL - h * .5)} ${f(cx - 2)},${f(cy)} L${f(cx + 2)},${f(cy)} Q${f(x + lean * .4 + 5)},${f(WALL - h * .5)} ${x + 6},${WALL}Z"/>`;
  for (const deg of [-172, -146, -120, -96, -72, -48, -22, 4, 26]) {
    const a = deg * Math.PI / 180, L = 52 + rnd() * 30, dx = Math.cos(a), dy = Math.sin(a);
    const tx = cx + dx * L, ty = cy + dy * L + L * .32 * Math.abs(dx), mx = cx + dx * L * .55, my = cy + dy * L * .55 - L * .22;
    d += `<path d="M${f(cx)},${f(cy)} Q${f(mx)},${f(my)} ${f(tx)},${f(ty)} Q${f(mx + 2)},${f(my + 13)} ${f(cx)},${f(cy)}Z"/>`;
  }
  return d;
}

// The artist's background (assets/bg-court.webp, 1672x941) is drawn 1500x844 from x=-555, as in background-template. The drawn scene stays under it.
const PHOTO = '<image href="assets/bg-court.webp" x="-555" y="0" width="1500" height="844" preserveAspectRatio="none"/>';

export function gym() {
  const rnd = rng(11), f = n => +n.toFixed(1), X0 = -1500, X1 = 1890;
  let s = `<defs>
    <linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="-260" x2="0" y2="${WALL}"><stop offset="0" stop-color="#4F3F96"/><stop offset=".5" stop-color="#A85AA6"/><stop offset=".78" stop-color="#EF8B7E"/><stop offset="1" stop-color="#FFC47C"/></linearGradient>
    <radialGradient id="sun" gradientUnits="userSpaceOnUse" cx="300" cy="${WALL}" r="300"><stop offset="0" stop-color="#FFE3A8" stop-opacity=".7"/><stop offset="1" stop-color="#FFE3A8" stop-opacity="0"/></radialGradient>
    <linearGradient id="court" gradientUnits="userSpaceOnUse" x1="0" y1="${FLOOR}" x2="0" y2="844"><stop offset="0" stop-color="#CE93DD"/><stop offset="1" stop-color="#A765C2"/></linearGradient>
    <pattern id="win" width="10" height="12" patternUnits="userSpaceOnUse"><rect x="3" y="3" width="4" height="6" fill="#8E5BA8" opacity=".55"/></pattern>
  </defs>
  <rect x="${X0}" y="-1000" width="${X1 - X0}" height="${WALL + 1000}" fill="url(#sky)"/><rect x="${X0}" y="-200" width="${X1 - X0}" height="${WALL + 200}" fill="url(#sun)"/>`;
  // far towers, pale
  s += '<g fill="#9C84CF" opacity=".55">';
  for (let x = X0; x < X1; x += 20 + rnd() * 34) { const w = 24 + rnd() * 32, h = 130 + rnd() * 150; s += `<rect x="${f(x)}" y="${f(WALL - h)}" width="${f(w)}" height="${f(h)}"/><rect x="${f(x + w * .25)}" y="${f(WALL - h - 16)}" width="${f(w * .5)}" height="18"/>`; }
  s += '</g>';
  // near art-deco blocks with windows
  const tints = ['#F3B8C8', '#E9A5C6', '#FBD3C4', '#C9A7E8', '#F7C9A5'];
  for (let x = X0; x < X1; x += 30 + rnd() * 40) {
    const w = 40 + rnd() * 42, h = 55 + rnd() * 100, c = tints[Math.floor(rnd() * tints.length)], top = WALL - h;
    s += `<rect x="${f(x)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" fill="${c}"/><rect x="${f(x + w * .18)}" y="${f(top - 12)}" width="${f(w * .64)}" height="14" fill="${c}"/><rect x="${f(x)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" fill="url(#win)"/>`;
  }
  // palms stand behind the wall, away from the hoop
  s += '<g fill="#4D2B6E" opacity=".94">';
  [[30, 230, 14], [362, 200, -12], [-214, 250, 10], [600, 235, -16], [-560, 215, 12], [840, 250, 10], [-850, 225, -10], [1110, 210, 14], [-1130, 245, 8], [1380, 235, -12], [-1400, 220, 10], [1650, 240, 12]].forEach(([x, h, lean]) => { s += palm(x, h, lean, rnd); });
  s += '</g>';
  // violet wall with a neon rail, then the court
  s += `<rect x="${X0}" y="${WALL}" width="${X1 - X0}" height="${FLOOR - WALL}" fill="#5F3F94"/><rect x="${X0}" y="${WALL}" width="${X1 - X0}" height="7" fill="#FF8AB8"/>
    <rect x="${X0}" y="${FLOOR - 10}" width="${X1 - X0}" height="10" fill="#3F2870"/><rect x="${X0}" y="${FLOOR}" width="${X1 - X0}" height="1000" fill="url(#court)"/><g stroke="#A872C4" stroke-width="2">`;
  for (let i = -30; i <= 38; i++) s += `<path d="M${195 + (i - 4) * 46},${FLOOR} L${195 + (i - 4) * 76},844"/>`;
  return s + `</g><path d="M${X0},800 H${X1}" stroke="${MILK}" stroke-width="7"/><ellipse cx="195" cy="838" rx="150" ry="26" fill="none" stroke="${MILK}" stroke-width="4" opacity=".9"/>` + PHOTO;
}

// Diamond-mesh net: strands run down-left and down-right from points on the rim and cross in diamonds.
// v is the position across the net (-1..1), t the depth (0 at the rim, 1 at the bottom); the shape follows the old rope curve.
function netStrands(bulge, width = 1) {
  const { x, y, half } = RIM, lo = 32 + bulge, M = 2.2, STEP = 0.5, N = 14;
  const w = t => width * ((1 - t) * (1 - t) * half + 2 * t * (1 - t) * (46 + bulge) + t * t * lo);
  const at = (v, t) => [x + v * w(t), y + 88 * t - 4 * t * t + 11 * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - t)];
  const f = n => +n.toFixed(1);
  let d = '';
  const strand = (v0, dir) => {
    // t range where the strand is inside the net: |v0 + dir*M*t| <= 1, 0 <= t <= 1
    let a = 0, b = 1;
    const lim = (c) => { if (dir > 0) { a = Math.max(a, (c[0] - v0) / M); b = Math.min(b, (c[1] - v0) / M); } else { a = Math.max(a, (v0 - c[1]) / M); b = Math.min(b, (v0 - c[0]) / M); } };
    lim([-1, 1]);
    if (b - a < 0.03) return;
    for (let i = 0; i <= N; i++) { const t = a + (b - a) * i / N, [px, py] = at(v0 + dir * M * t, t); d += (i ? 'L' : 'M') + f(px) + ',' + f(py); }
  };
  for (let k = -Math.ceil(M / STEP); k <= 4; k++) strand(-1 + k * STEP, 1);
  for (let k = 0; k <= 4 + Math.ceil(M / STEP); k++) strand(-1 + k * STEP, -1);
  // the two edge ropes, and the bottom rope that closes the diamonds
  for (const v of [-1, 1]) for (let i = 0; i <= N; i++) { const [px, py] = at(v, i / N); d += (i ? 'L' : 'M') + f(px) + ',' + f(py); }
  for (let i = 0; i <= 6; i++) { const [px, py] = at(-1 + i / 3, 1); d += (i ? 'L' : 'M') + f(px) + ',' + f(py); }
  return d;
}

// Everything behind the ball: bracket, board, far half of the rim, far ropes.
export function hoopBack() {
  const { x, y, half } = RIM;
  // Rectangular board like a real one: thin dark edge, white border, red frame with hairlines, a pale diagonal glare,
  // a thick red shooter's square and a red plate where the rim is fixed.
  const INK = '#14241F', RED = '#D83F2D', L = x - 95, T = y - 146, l = x - 85, t = y - 136, bt = y - 30;
  // From the top: board (ends at y-20), frame, square (ends on the plate), dark plate (y-22..y-10), then the rim arcs. Each band keeps its own height.
  const post = `<rect x="${x - 7}" y="${y - 20}" width="14" height="${FLOOR - (y - 20)}" fill="#D8CDEE" stroke="${INK}" stroke-width="2.5"/><rect x="${x - 2}" y="${y - 20}" width="3" height="${FLOOR - (y - 20)}" fill="#FFFFFF" opacity=".55"/><rect x="${x - 11}" y="${FLOOR - 130}" width="22" height="126" rx="4" fill="${RED}" stroke="${INK}" stroke-width="2.5"/><ellipse cx="${x}" cy="${FLOOR - 1}" rx="30" ry="6" fill="#3F2870" stroke="${INK}" stroke-width="2"/>`;
  return post + `<rect x="${L}" y="${T}" width="190" height="126" rx="2" fill="#FFFFFF" stroke="${INK}" stroke-width="3"/>
    <path d="M${l},${t} L${x + 85},${bt} L${l},${bt}Z" fill="#E4E8E3"/>
    <rect x="${l}" y="${t}" width="170" height="106" fill="none" stroke="${INK}" stroke-width="9"/><rect x="${l}" y="${t}" width="170" height="106" fill="none" stroke="${RED}" stroke-width="6"/>
    <path d="M${x - 32},${y - 20} V${y - 72} H${x + 32} V${y - 20}" fill="none" stroke="${INK}" stroke-width="12" stroke-linejoin="miter"/><path d="M${x - 32},${y - 20} V${y - 72} H${x + 32} V${y - 20}" fill="none" stroke="${RED}" stroke-width="9" stroke-linejoin="miter"/>
    <path d="M${x - half},${y} A${half},11 0 0 1 ${x + half},${y}" fill="none" stroke="#8E2C1F" stroke-width="8"/>
    <rect x="${x - 44}" y="${y - 22}" width="88" height="12" rx="6" fill="${INK}"/><rect x="${x - 36}" y="${y - 19}" width="72" height="2" rx="1" fill="#FFFFFF" opacity=".5"/>
    <path d="${netStrands(0, 0.84)}" fill="none" stroke="#D9C8EE" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// Everything in front of the ball. bulge widens the net.
export function hoopFront(bulge = 0) {
  const { x, y, half } = RIM, b = bulge;
  // White strands with a soft dark edge so the net reads on the pale wall; the holes keep a ball's face readable.
  const mesh = netStrands(b);
  return `<path d="${mesh}" fill="none" stroke="#3A2766" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>
    <path d="${mesh}" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M${x - half},${y} A${half},11 0 0 0 ${x + half},${y}" fill="none" stroke="#E2503A" stroke-width="10" stroke-linecap="round"/>`;
}
