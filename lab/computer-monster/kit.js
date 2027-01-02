// Drawing kit and small maths helpers shared by the fifteen Computer Monster challenges.

export const W = 460;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const snap = (v, step) => Number((Math.round(v / step) * step).toFixed(4));
export const f = (v, d = 2) => {
  let s = v.toFixed(d);
  if (Number(s) === 0) s = (0).toFixed(d);
  return s.replace('-', '−');
};
export const signed = (v, d = 2) => (v < -1e-9 ? '−' : '+') + f(Math.abs(v), d);
export const sig = (z) => 1 / (1 + Math.exp(-z));
export const mean = (a) => a.reduce((t, v) => t + v, 0) / Math.max(1, a.length);
export const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((t, v) => t + (v - m) ** 2, 0) / Math.max(1, a.length - 1)); };
export const fires = (z) => (z >= -1e-9 ? 1 : 0);

export function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 1831565813) | 0;
    let s = Math.imul(t ^ (t >>> 15), 1 | t);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}
export const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

/* ---------- drawing kit ----------
   Flat shapes, hard soft-grey shadows, a pale disc and a few quiet marks behind.
   Colour roles: lime green = fires / pushes up, ash pink = silent / pulls down, lime yellow = the thing you hold or aim for.
   Shape repeats the colour: circle = fires, square = silent, cross = wrong. */
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export const n1 = (v) => Number(v.toFixed(1));
export const spark = (x, y, r = 9) => `<path class="tk-spark" d="M${x} ${y - r}v${r * 0.6}M${x} ${y + r * 0.4}v${r * 0.6}M${x - r} ${y}h${r * 0.6}M${x + r * 0.4} ${y}h${r * 0.6}"/>`;
export function backdrop(h, seed = 1) {
  const r = rng(seed * 991), R = Math.min(h * 0.52, 190);
  let g = `<circle class="tk-disc" cx="${n1(W * (0.52 + r() * 0.16))}" cy="${n1(h * 0.5)}" r="${n1(R)}"/>`, d = '';
  for (let i = 1; i < 9; i++) { // broken lines, like code seen from far away
    const y = 10 + i * (h / 9); let x = i % 2 ? -34 : 448 + r() * 8;
    for (let k = 0; k < 3; k++) { const w = i % 2 ? 6 + r() * 8 : 8 + r() * 22; d += `M${n1(x)} ${n1(y)}h${n1(w)}`; x += w + 7; }
  }
  g += `<path class="tk-dashes" d="${d}"/>`;
  return g + spark(4, n1(h * 0.222 + 10), 7) + spark(462, n1(h * 0.556 + 10), 7) + spark(458, 6, 6);
}
export const svg = (h, label, body, seed = 1) =>
  `<svg class="tk-svg" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}" focusable="false">${backdrop(h, seed)}${body}</svg>`;
export const txt = (x, y, s, c = '', anchor = 'middle') =>
  `<text x="${n1(x)}" y="${n1(y)}" class="${c}" text-anchor="${anchor}">${s}</text>`;
export const line = (x1, y1, x2, y2, c) => `<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" class="${c}"/>`;
export const rect = (x, y, w, h, c, r = 0) =>
  `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(0, w))}" height="${n1(Math.max(0, h))}" rx="${r}" class="${c}"/>`;
export const disc = (x, y, r, c) => `<circle class="${c}" cx="${n1(x)}" cy="${n1(y)}" r="${r}"/>`;
export const sheet = (x, y, w, h, r = 8) => rect(x + 4, y + 5, w, h, 'tk-shade', r) + rect(x, y, w, h, 'tk-sheet', r);
export const tab = (x, y, w, h, r, c) => `<path class="tk-tab ${c}" d="M${x + w} ${y}V${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z"/>`;
export const pill = (x, y, t, c = '') => { const w = t.length * 8.1 + 16; return rect(x - w / 2, y - 12, w, 24, `tk-pill ${c}`, 12) + txt(x, y + 5, t, `tk-pill-t ${c}`); };
export const path = (pts, c) => `<path class="${c}" d="M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}"/>`;
export const ICON = {
  '✥': 'M-6.5 0H6.5M0 -6.5V6.5M-4.5 -2L-6.5 0L-4.5 2M4.5 -2L6.5 0L4.5 2M-2 -4.5L0 -6.5L2 -4.5M-2 4.5L0 6.5L2 4.5',
  '↻': 'M4.6 -2.7A5.3 5.3 0 1 0 5.3 1M5.4 -6.2L4.8 -2.4L1 -3',
};
export const handle = (id, x, y, label, c = '') =>
  `<g class="tk-handle ${c}" data-drag="${id}">${disc(x, y, 22, 'tk-hit')}${disc(x + 2, y + 3, 12, 'tk-shade')}${disc(x, y, 12, 'tk-grip')}${ICON[label] ? `<path class="tk-icon" transform="translate(${n1(x)} ${n1(y)})" d="${ICON[label]}"/>` : ''}</g>`;
export const ball = (id, x, y) =>
  `<g class="tk-handle" data-drag="${id}">${disc(x, y, 24, 'tk-hit')}${disc(x, y, 12, 'tk-grip ball')}${disc(x - 4, y - 4, 3, 'tk-glint')}</g>`;

export function plane(ox, oy, size, lo = -0.5, hi = 1.5) {
  const k = size / (hi - lo);
  return { ox, oy, size, lo, hi, k, X: (v) => ox + (v - lo) * k, Y: (v) => oy + size - (v - lo) * k, inv: (x, y) => [lo + (x - ox) / k, lo + (oy + size - y) / k] };
}
// Clip the square to the side where w1·x + w2·y + b >= 0.
export function half(p, [w1, w2, b]) {
  const sq = [[p.lo, p.lo], [p.hi, p.lo], [p.hi, p.hi], [p.lo, p.hi]];
  const z = ([x, y]) => w1 * x + w2 * y + b;
  const out = [], cut = [];
  sq.forEach((a, i) => {
    const c = sq[(i + 1) % 4], za = z(a), zc = z(c);
    if (za >= 0) out.push(a);
    if (za >= 0 !== zc >= 0) {
      const t = za / (za - zc), q = [a[0] + t * (c[0] - a[0]), a[1] + t * (c[1] - a[1])];
      out.push(q); cut.push(q);
    }
  });
  return { out, cut };
}
export const toPx = (p, pts) => pts.map(([x, y]) => [p.X(x), p.Y(y)]);
// The boundary is a cord held between two pins on the edge of the board.
export const cord = (p, cut, c = '') => (cut.length === 2 && Math.hypot(cut[0][0] - cut[1][0], cut[0][1] - cut[1][1]) > 0.02 ? path(toPx(p, cut), `tk-cord ${c}`) + toPx(p, cut).map(([x, y]) => disc(x, y, 5, `tk-pin ${c}`)).join('') : '');
export const weave = (p) => { let d = ''; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) d += `M${n1(p.X(i / 5 - 0.3) - 1)} ${n1(p.Y(j / 5 - 0.3))}h2`; return `<path class="tk-weave" d="${d}"/>`; };
export function planeBase(p, w, { ticks = true, edge = true } = {}) {
  let s = sheet(p.ox - 6, p.oy - 6, p.size + 12, p.size + 12, 10) + rect(p.ox, p.oy, p.size, p.size, 'tk-board', 4);
  const h = w ? half(p, w) : null;
  if (h && h.out.length > 2) s += path([...toPx(p, h.out), toPx(p, h.out)[0]], 'tk-on');
  s += weave(p);
  for (const v of [0, 1]) s += line(p.X(v), p.oy, p.X(v), p.oy + p.size, 'tk-grid') + line(p.ox, p.Y(v), p.ox + p.size, p.Y(v), 'tk-grid');
  if (h && edge) s += cord(p, h.cut);
  if (ticks) {
    for (const v of [0, 1]) s += txt(p.X(v), p.oy + p.size + 25, v, 'tk-s') + txt(p.ox - 14, p.Y(v) + 5, v, 'tk-s', 'end');
    s += txt(p.ox + p.size, p.oy + p.size + 25, 'x₁', 'tk-ax', 'end') + txt(p.ox - 14, p.oy + 12, 'x₂', 'tk-ax', 'end');
  }
  return s;
}
// A playing piece: round green = should fire, square pink = should stay silent. A grey cross = wrong right now.
export function point(x, y, want, ok = true, r = 14, attrs = '') {
  const q = r * 0.92, body = want
    ? disc(x + 2, y + 3, r, 'tk-shade') + disc(x, y, r, 'tk-one') + disc(x, y, r - 4, 'tk-rim')
    : rect(x - q + 2, y - q + 3, q * 2, q * 2, 'tk-shade', 5) + rect(x - q, y - q, q * 2, q * 2, 'tk-zero', 5) + rect(x - q + 4, y - q + 4, q * 2 - 8, q * 2 - 8, 'tk-rim', 3);
  const tag = ok ? '' : disc(x + r * 0.85, y - r * 0.85, 8.5, 'tk-tag') + `<path class="tk-tag-x" d="M${n1(x + r * 0.85 - 3)} ${n1(y - r * 0.85 - 3)}l6 6m0-6l-6 6"/>`;
  return `<g ${attrs}>${body}${txt(x, y + 5.5, want, want ? 'tk-pt on' : 'tk-pt')}${tag}</g>`;
}
export const PTS = [[0, 0], [0, 1], [1, 0], [1, 1]];
export const chips = (items) => `<ul class="tk-chips">${items.map(([a, b, c]) => `<li class="${c || ''}"><span>${a}</span><strong>${b}</strong></li>`).join('')}</ul>`;
export const key = (one = 'should fire', zero = 'should stay silent') =>
  `<p class="tk-key"><span><i class="k1"></i>${one}</span><span><i class="k0"></i>${zero}</span><span><i class="kx">×</i>wrong right now</span></p>`;
export const bar = (label, value, pct, c, note = '') =>
  `<div class="tk-bar ${c}"><span>${label}</span><div><i style="width:${clamp(pct, 0, 100).toFixed(1)}%"></i></div><strong>${value}</strong>${note ? `<em>${note}</em>` : ''}</div>`;
// A line described by the direction it fires towards (deg) and how far along that direction it sits.
export const tiltShift = (deg, c) => { const a = (deg * Math.PI) / 180; return [Math.cos(a), Math.sin(a), -c]; };
// The turning handle rides along the line, this far from the sliding handle.
export const ARM = (p) => p.size * 0.26 / p.k;
export function lineHandles(p, deg, c, ids, cls = '') {
  const [nx, ny] = tiltShift(deg, c), d = c - (nx + ny) / 2;
  const px = clamp(0.5 + nx * d, p.lo, p.hi), py = clamp(0.5 + ny * d, p.lo, p.hi);
  const len = ARM(p), tx = p.X(px - ny * len), ty = p.Y(py + nx * len);
  return line(p.X(px), p.Y(py), tx, ty, `tk-arm ${cls}`) + handle(ids[1], tx, ty, '↻', cls) + handle(ids[0], p.X(px), p.Y(py), '✥', cls);
}
// `from` is the line as it was when the drag began: turning keeps its distance from the middle.
export function dragLine(p, deg, c, part, x, y, step, from) {
  const [qx, qy] = p.inv(x, y);
  let [nx, ny] = tiltShift(deg, c);
  if (part === 'shift') return { deg, c: snap(clamp(nx * qx + ny * qy, -1.5, 2), 0.05) };
  [nx, ny] = tiltShift(from.deg, 0);
  const d = from.c - (nx + ny) / 2;
  let a = (Math.atan2(qy - 0.5, qx - 0.5) * 180) / Math.PI - (Math.atan2(ARM(p), d) * 180) / Math.PI;
  a = snap(a < -180 ? a + 360 : a > 180 ? a - 360 : a, step);
  if (a === -180) a = 180;
  [nx, ny] = tiltShift(a, 0);
  return { deg: a, c: snap(clamp(d + (nx + ny) / 2, -1.5, 2), 0.05) };
}
