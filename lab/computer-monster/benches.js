// The fifteen Computer Monster tinkering benches.
// Every bench is plain data plus pure functions, so it can be read and edited on its own:
//   init      starting state
//   controls  what the student can change (range | pick | toggle | buttons)
//   draw      state -> { stage: svg/html string, read: one-line readout }
//   act       optional: what a button or a clicked [data-act] element does
//   drag      optional: what dragging a [data-drag] handle to (x, y) does; `from` is the state at pointer-down
//   after     optional: tidy-up after any change
//   missions  experiments; test(state, previousState, memory) -> done?

const W = 460;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const snap = (v, step) => Number((Math.round(v / step) * step).toFixed(4));
const f = (v, d = 2) => {
  let s = v.toFixed(d);
  if (Number(s) === 0) s = (0).toFixed(d);
  return s.replace('-', '−');
};
const signed = (v, d = 2) => (v < -1e-9 ? '−' : '+') + f(Math.abs(v), d);
const sig = (z) => 1 / (1 + Math.exp(-z));
const mean = (a) => a.reduce((t, v) => t + v, 0) / Math.max(1, a.length);
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((t, v) => t + (v - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const fires = (z) => (z >= -1e-9 ? 1 : 0);

function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 1831565813) | 0;
    let s = Math.imul(t ^ (t >>> 15), 1 | t);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

/* ---------- drawing kit ----------
   Flat shapes, hard soft-grey shadows, a pale disc and a few quiet marks behind.
   Colour roles: lime green = fires / pushes up, ash pink = silent / pulls down, lime yellow = the thing you hold or aim for.
   Shape repeats the colour: circle = fires, square = silent, cross = wrong. */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const n1 = (v) => Number(v.toFixed(1));
const spark = (x, y, r = 9) => `<path class="tk-spark" d="M${x} ${y - r}v${r * 0.6}M${x} ${y + r * 0.4}v${r * 0.6}M${x - r} ${y}h${r * 0.6}M${x + r * 0.4} ${y}h${r * 0.6}"/>`;
function backdrop(h, seed = 1) {
  const r = rng(seed * 991), R = Math.min(h * 0.52, 190);
  let g = `<circle class="tk-disc" cx="${n1(W * (0.52 + r() * 0.16))}" cy="${n1(h * 0.5)}" r="${n1(R)}"/>`, d = '';
  for (let i = 1; i < 9; i++) { // broken lines, like code seen from far away
    const y = 10 + i * (h / 9); let x = i % 2 ? -34 : 448 + r() * 8;
    for (let k = 0; k < 3; k++) { const w = i % 2 ? 6 + r() * 8 : 8 + r() * 22; d += `M${n1(x)} ${n1(y)}h${n1(w)}`; x += w + 7; }
  }
  g += `<path class="tk-dashes" d="${d}"/>`;
  return g + spark(4, n1(h * 0.222 + 10), 7) + spark(462, n1(h * 0.556 + 10), 7) + spark(458, 6, 6);
}
const svg = (h, label, body, seed = 1) =>
  `<svg class="tk-svg" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}" focusable="false">${backdrop(h, seed)}${body}</svg>`;
const txt = (x, y, s, c = '', anchor = 'middle') =>
  `<text x="${n1(x)}" y="${n1(y)}" class="${c}" text-anchor="${anchor}">${s}</text>`;
const line = (x1, y1, x2, y2, c) => `<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" class="${c}"/>`;
const rect = (x, y, w, h, c, r = 0) =>
  `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(0, w))}" height="${n1(Math.max(0, h))}" rx="${r}" class="${c}"/>`;
const disc = (x, y, r, c) => `<circle class="${c}" cx="${n1(x)}" cy="${n1(y)}" r="${r}"/>`;
const sheet = (x, y, w, h, r = 8) => rect(x + 4, y + 5, w, h, 'tk-shade', r) + rect(x, y, w, h, 'tk-sheet', r);
const tab = (x, y, w, h, r, c) => `<path class="tk-tab ${c}" d="M${x + w} ${y}V${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z"/>`;
const pill = (x, y, t, c = '') => { const w = t.length * 8.1 + 16; return rect(x - w / 2, y - 12, w, 24, `tk-pill ${c}`, 12) + txt(x, y + 5, t, `tk-pill-t ${c}`); };
const path = (pts, c) => `<path class="${c}" d="M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}"/>`;
const ICON = {
  '✥': 'M-6.5 0H6.5M0 -6.5V6.5M-4.5 -2L-6.5 0L-4.5 2M4.5 -2L6.5 0L4.5 2M-2 -4.5L0 -6.5L2 -4.5M-2 4.5L0 6.5L2 4.5',
  '↻': 'M4.6 -2.7A5.3 5.3 0 1 0 5.3 1M5.4 -6.2L4.8 -2.4L1 -3',
};
const handle = (id, x, y, label, c = '') =>
  `<g class="tk-handle ${c}" data-drag="${id}">${disc(x, y, 22, 'tk-hit')}${disc(x + 2, y + 3, 12, 'tk-shade')}${disc(x, y, 12, 'tk-grip')}${ICON[label] ? `<path class="tk-icon" transform="translate(${n1(x)} ${n1(y)})" d="${ICON[label]}"/>` : ''}</g>`;
const ball = (id, x, y) =>
  `<g class="tk-handle" data-drag="${id}">${disc(x, y, 24, 'tk-hit')}${disc(x, y, 12, 'tk-grip ball')}${disc(x - 4, y - 4, 3, 'tk-glint')}</g>`;

function plane(ox, oy, size, lo = -0.5, hi = 1.5) {
  const k = size / (hi - lo);
  return { ox, oy, size, lo, hi, k, X: (v) => ox + (v - lo) * k, Y: (v) => oy + size - (v - lo) * k, inv: (x, y) => [lo + (x - ox) / k, lo + (oy + size - y) / k] };
}
// Clip the square to the side where w1·x + w2·y + b >= 0.
function half(p, [w1, w2, b]) {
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
const toPx = (p, pts) => pts.map(([x, y]) => [p.X(x), p.Y(y)]);
// The boundary is a cord held between two pins on the edge of the board.
const cord = (p, cut, c = '') => (cut.length === 2 && Math.hypot(cut[0][0] - cut[1][0], cut[0][1] - cut[1][1]) > 0.02 ? path(toPx(p, cut), `tk-cord ${c}`) + toPx(p, cut).map(([x, y]) => disc(x, y, 5, `tk-pin ${c}`)).join('') : '');
const weave = (p) => { let d = ''; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) d += `M${n1(p.X(i / 5 - 0.3) - 1)} ${n1(p.Y(j / 5 - 0.3))}h2`; return `<path class="tk-weave" d="${d}"/>`; };
function planeBase(p, w, { ticks = true, edge = true } = {}) {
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
function point(x, y, want, ok = true, r = 14, attrs = '') {
  const q = r * 0.92, body = want
    ? disc(x + 2, y + 3, r, 'tk-shade') + disc(x, y, r, 'tk-one') + disc(x, y, r - 4, 'tk-rim')
    : rect(x - q + 2, y - q + 3, q * 2, q * 2, 'tk-shade', 5) + rect(x - q, y - q, q * 2, q * 2, 'tk-zero', 5) + rect(x - q + 4, y - q + 4, q * 2 - 8, q * 2 - 8, 'tk-rim', 3);
  const tag = ok ? '' : disc(x + r * 0.85, y - r * 0.85, 8.5, 'tk-tag') + `<path class="tk-tag-x" d="M${n1(x + r * 0.85 - 3)} ${n1(y - r * 0.85 - 3)}l6 6m0-6l-6 6"/>`;
  return `<g ${attrs}>${body}${txt(x, y + 5.5, want, want ? 'tk-pt on' : 'tk-pt')}${tag}</g>`;
}
const PTS = [[0, 0], [0, 1], [1, 0], [1, 1]];
const chips = (items) => `<ul class="tk-chips">${items.map(([a, b, c]) => `<li class="${c || ''}"><span>${a}</span><strong>${b}</strong></li>`).join('')}</ul>`;
const key = (one = 'should fire', zero = 'should stay silent') =>
  `<p class="tk-key"><span><i class="k1"></i>${one}</span><span><i class="k0"></i>${zero}</span><span><i class="kx">×</i>wrong right now</span></p>`;
const bar = (label, value, pct, c, note = '') =>
  `<div class="tk-bar ${c}"><span>${label}</span><div><i style="width:${clamp(pct, 0, 100).toFixed(1)}%"></i></div><strong>${value}</strong>${note ? `<em>${note}</em>` : ''}</div>`;
// A line described by the direction it fires towards (deg) and how far along that direction it sits.
const tiltShift = (deg, c) => { const a = (deg * Math.PI) / 180; return [Math.cos(a), Math.sin(a), -c]; };
// The turning handle rides along the line, this far from the sliding handle.
const ARM = (p) => p.size * 0.26 / p.k;
function lineHandles(p, deg, c, ids, cls = '') {
  const [nx, ny] = tiltShift(deg, c), d = c - (nx + ny) / 2;
  const px = clamp(0.5 + nx * d, p.lo, p.hi), py = clamp(0.5 + ny * d, p.lo, p.hi);
  const len = ARM(p), tx = p.X(px - ny * len), ty = p.Y(py + nx * len);
  return line(p.X(px), p.Y(py), tx, ty, `tk-arm ${cls}`) + handle(ids[1], tx, ty, '↻', cls) + handle(ids[0], p.X(px), p.Y(py), '✥', cls);
}
// `from` is the line as it was when the drag began: turning keeps its distance from the middle.
function dragLine(p, deg, c, part, x, y, step, from) {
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

/* ---------- 1 · weighted sum ---------- */
const nodeZ = (s) => s.w1 * s.x1 + s.w2 * s.x2 + s.b;
const weightedSum = {
  init: { x1: 1, x2: 1, w1: 0.5, w2: -0.6, b: 0.3 },
  controls: [
    ['x1', 'Input x₁', 0, 1, 0.1], ['w1', 'Weight w₁', -1, 1, 0.1], ['x2', 'Input x₂', 0, 1, 0.1], ['w2', 'Weight w₂', -1, 1, 0.1], ['b', 'Bias b', -1, 1, 0.1],
  ].map(([id, label, min, max, step]) => ({ type: 'range', id, label, min, max, step, d: 1 })),
  draw(s) {
    const c = [s.w1 * s.x1, s.w2 * s.x2, s.b], z = nodeZ(s), hit = Math.abs(z - 0.6) < 0.005;
    const tone = (v) => (Math.abs(v) < 1e-9 ? 'nil' : v > 0 ? 'pos' : 'neg');
    const cx = 338, cy = 142, R = 82, at = (v, r) => { const a = Math.PI * (1 - (clamp(v, -3, 3) + 3) / 6); return [cx + Math.cos(a) * r, cy - Math.sin(a) * r]; };
    const arc = (a, b, r, cls) => { const p = at(a, r), q = at(b, r); return `<path class="${cls}" d="M${n1(p[0])} ${n1(p[1])}A${r} ${r} 0 0 1 ${n1(q[0])} ${n1(q[1])}"/>`; };
    let g = '';
    const mods = [['x₁', `${f(s.w1, 1)} × ${f(s.x1, 1)}`, s.x1], ['x₂', `${f(s.w2, 1)} × ${f(s.x2, 1)}`, s.x2], ['b', 'bias', 1]];
    mods.forEach((m, i) => {
      const y = 46 + i * 76;
      g += sheet(18, y - 29, 112, 58) + tab(18, y - 29, 8, 58, 8, tone(c[i])) + txt(36, y + 16, m[0], 'tk-v', 'start') + txt(120, y - 4, m[1], 'tk-s', 'end') + txt(120, y + 16, signed(c[i]), 'tk-m', 'end');
    });
    mods.forEach((m, i) => { const y = 46 + i * 76; g += `<path class="tk-wire ${tone(c[i])}" style="stroke-width:${n1(3 + Math.abs(c[i]) * 13)}" d="M130 ${y}C190 ${y} 190 142 ${cx - 50} 142"/>`; });
    g += disc(cx + 4, cy + 6, 108, 'tk-shade') + disc(cx, cy, 108, 'tk-sheet') + arc(-3, 3, R, 'tk-dial') + arc(Math.min(0, z), Math.max(0, z), R, `tk-dial-v ${tone(z)}`);
    for (let v = -3; v <= 3; v++) { const p = at(v, 66), q = at(v, 60), t = at(v, 48); g += line(...p, ...q, 'tk-tick') + (Math.abs(v - z) > 0.35 ? txt(t[0], t[1] + 5, f(v, 0), 'tk-s') : ''); }
    const t0 = at(0.6, 93), t1 = at(0.6, 70), n = at(z, 74);
    g += line(...t0, ...t1, 'tk-goal under') + line(...t0, ...t1, 'tk-goal') + line(cx, cy, ...n, 'tk-needle') + disc(cx, cy, 9, 'tk-hub') + txt(cx, cy + 52, f(z), `tk-huge ${hit ? 'good' : ''}`) + txt(cx, cy + 78, hit ? 'on target' : 'output z', 'tk-s');
    // the same three numbers laid end to end
    const X = (v) => 252 + clamp(v, -3, 3) * 58, top = 288;
    g += sheet(18, 270, 424, 92) + `<path class="tk-goal dash" d="M${n1(X(0.6))} 274V344"/>` + line(X(0), 276, X(0), 342, 'tk-axis');
    let run = 0;
    ['w₁x₁', 'w₂x₂', 'b'].forEach((nm, i) => {
      const a = X(run), e = X(run + c[i]), y = top + i * 20 - 6;
      g += rect(Math.min(a, e), y, Math.max(3, Math.abs(e - a)), 15, `tk-blk ${tone(c[i])}`, 3) + txt(30, y + 13, nm, 'tk-s', 'start');
      if (i < 2) g += line(e, y + 15, e, y + 20, 'tk-axis');
      run += c[i];
    });
    for (let v = -3; v <= 3; v++) g += txt(X(v), 357, f(v, 0), 'tk-s');
    return {
      stage: svg(376, `Dial showing z = ${f(z)}. Contributions ${c.map((v) => signed(v)).join(', ')}. The target is 0.60.`, g, 1),
      read: `z = ${signed(c[0])} ${signed(c[1])} ${signed(c[2])} = ${f(z)}${hit ? '. On target.' : `. ${f(Math.abs(z - 0.6))} ${z < 0.6 ? 'below' : 'above'} the target.`}`,
    };
  },
  missions: [
    (s) => Math.abs(nodeZ(s) - 0.6) < 0.005 && s.x2 === 1,
    (s) => Math.abs(nodeZ(s) - 0.6) < 0.005 && s.w1 < 0 && s.x1 > 0,
    (s, p) => !!p && Object.keys(s).some((k) => s[k] !== p[k]) && Math.abs(nodeZ(s) - nodeZ(p)) < 1e-9,
  ],
};

/* ---------- 2 · sigmoid sensitivity ---------- */
const curve = (X, Y, lo, hi, fn) => { const a = []; for (let z = lo; z <= hi + 1e-6; z += 0.1) a.push([X(z), Y(fn(z))]); return a; };
const nudgeGap = (z, d) => sig(z + d) - sig(z - d);
const sigmoidBench = {
  init: { z: 2 },
  controls: [{ type: 'range', id: 'z', label: 'Input z', min: -8, max: 8, step: 0.1, d: 1 }],
  drag: (s, id, x) => ({ ...s, z: snap(clamp(((x - 40) / 396) * 16 - 8, -8, 8), 0.1) }),
  draw(s) {
    const X = (z) => 40 + ((z + 8) / 16) * 396, Y = (a) => 226 - a * 168;
    const a = sig(s.z), lo = Math.max(-8, s.z - 0.5), hi = Math.min(8, s.z + 0.5), gap = nudgeGap(s.z, 0.5), pts = curve(X, Y, -8, 8, sig);
    let g = sheet(18, 20, 424, 240, 10) + [0, 0.5, 1].map((v) => line(40, Y(v), 436, Y(v), 'tk-grid')).join('');
    g += path([[40, 244], ...pts, [436, 244]], 'tk-hill') + path([[40, 244], ...pts.map(([x, y]) => [x, y + (244 - y) * 0.45]), [436, 244]], 'tk-hill deep') + path(pts, 'tk-curve');
    // the nudge, and how far up or down the hill it takes you
    const seg = pts.filter(([x]) => x >= X(lo) && x <= X(hi)), bandH = Math.max(3, Y(sig(lo)) - Y(sig(hi)));
    g += path([[X(lo), 244], [X(lo), Y(sig(lo))], ...seg, [X(hi), Y(sig(hi))], [X(hi), 244]], 'tk-slice');
    g += line(40, Y(sig(hi)), X(hi), Y(sig(hi)), 'tk-lead') + line(40, Y(sig(lo)), X(lo), Y(sig(lo)), 'tk-lead') + rect(26, Y(sig(hi)), 14, bandH, 'tk-blk win', 2);
    g += `<path class="tk-pole" d="M418 ${Y(1)}v-34"/><path class="tk-flag" d="M419 ${Y(1) - 34}l-26 8 26 8z"/>` + txt(62, Y(1) - 6, 'a = 1', 'tk-s halo', 'start') + txt(62, Y(0) - 32, 'a = 0', 'tk-s halo', 'start');
    g += [-8, -4, 0, 4, 8].map((v) => txt(clamp(X(v), 46, 428), 256, f(v, 0), 'tk-s')).join('');
    g += ball('z', X(s.z), Y(a) - 13);
    return {
      stage: svg(276, `A hill in the shape of the sigmoid. At z = ${f(s.z, 1)}, a = ${f(a, 3)}. Nudging z by half a unit each way moves a by ${f(gap, 3)}.`, g, 2) +
        `<div class="tk-bars">${bar('output a', f(a, 3), a * 100, 'g')}${bar('a moves by', f(gap, 3), (gap / nudgeGap(0, 0.5)) * 100, 'y', `full bar = ${f(nudgeGap(0, 0.5), 3)}, the most it can move`)}</div>`,
      read: `At z = ${f(s.z, 1)}, a = ${f(a, 3)}. The same nudge of z moves a by ${f(gap, 3)}${gap < 0.01 ? ': almost nothing.' : gap > 0.24 ? ': about as much as it ever can.' : '.'}`,
    };
  },
  missions: [(s) => sig(s.z) >= 0.99, (s) => s.z < 0 && nudgeGap(s.z, 0.5) < 0.01, (s) => Math.abs(s.z) < 0.05],
};

/* ---------- 3 · step beside sigmoid ---------- */
const feel = (s) => { const e = snap(s.z + s.d, 0.1); return { e, st: fires(e) - fires(s.z), sg: sig(e) - sig(s.z) }; };
const stepBench = {
  init: { z: -2, d: 0.5 },
  controls: [{ type: 'range', id: 'z', label: 'Where you stand, z', min: -6, max: 6, step: 0.1, d: 1 }, { type: 'range', id: 'd', label: 'Size of the nudge', min: 0.1, max: 1, step: 0.1, d: 1 }],
  drag: (s, id, x) => ({ ...s, z: snap(clamp(((x - 30) / 406) * 14 - 6.5 - s.d, -6, 6), 0.1) }),
  draw(s) {
    const { e, st, sg } = feel(s), X = (z) => 30 + ((z + 6.5) / 14) * 406;
    const panel = (oy, name, fn, cls, change) => {
      const Y = (a) => oy + 112 - a * 54, B = oy + 138, pts = cls === 'step' ? [[30, Y(0)], [X(0), Y(0)], [X(0), Y(1)], [436, Y(1)]] : curve(X, Y, -6.5, 7.5, sig);
      let g = sheet(22, oy, 422, 146, 10) + path([[30, B], ...pts, [436, B]], `tk-hill ${cls}`) + path([[30, B], ...pts.map(([x, y]) => [x, y + (B - y) * 0.5]), [436, B]], `tk-hill deep ${cls}`) + path(pts, `tk-curve ${cls}`);
      g += rect(X(s.z), oy + 38, Math.max(3, X(e) - X(s.z)), B - oy - 38, 'tk-nudge') + disc(X(s.z), Y(fn(s.z)) - 12, 9, 'tk-ghost') + ball('z', X(e), Y(fn(e)) - 13);
      return g + txt(36, oy + 22, name, 'tk-m', 'start') + pill(cls === 'step' ? 395.7 : 379.5, oy + 17, `felt ${signed(change, cls === 'step' ? 0 : 3)}`, Math.abs(change) < 0.005 ? '' : 'on');
    };
    return {
      stage: svg(340, `A cliff and a hill. A nudge from z = ${f(s.z, 1)} to ${f(e, 1)} changes step by ${st} and sigmoid by ${f(sg, 3)}.`,
        panel(10, 'step: a cliff', fires, 'step', st) + panel(168, 'sigmoid: a hill', sig, 'sg', sg) + [-6, -3, 0, 3, 6].map((v) => txt(X(v), 335, f(v, 0), 'tk-s')).join(''), 3),
      read: `From z = ${f(s.z, 1)} to ${f(e, 1)}, step changes by ${signed(st, 0)} and sigmoid by ${signed(sg, 3)}. ${st ? 'The step node leapt.' : 'The step node gave no signal at all.'}`,
    };
  },
  missions: [(s) => feel(s).st === 0 && feel(s).sg > 0.1, (s) => s.d === 0.1 && feel(s).st === 1, (s) => feel(s).st === 0 && feel(s).sg < 0.005],
};

/* ---------- 4 · AND with noise ---------- */
const P4 = plane(42, 22, 284);
const stat = (x, y, w, v, a, b = '') => sheet(x, y, w, b ? 88 : 72) + txt(x + w / 2, y + 36, v, 'tk-big') + txt(x + w / 2, y + 57, a, 'tk-s') + (b ? txt(x + w / 2, y + 74, b, 'tk-s') : '');
const CLOUD = (() => { const r = rng(77); return PTS.map(() => Array.from({ length: 24 }, () => [gauss(r), gauss(r)])); })();
const andInfo = (s) => {
  const w = tiltShift(s.deg, s.c);
  const d = PTS.map(([x, y]) => w[0] * x + w[1] * y + w[2]);
  const ok = d.map((z, i) => fires(z) === (i === 3 ? 1 : 0));
  return { w, d, ok, right: ok.filter(Boolean).length, margin: ok.every(Boolean) ? Math.min(...d.map(Math.abs)) : 0 };
};
const andBench = {
  init: { deg: 0, c: 0.2, noise: 0.1 },
  controls: [
    { type: 'range', id: 'deg', label: 'Turn the line', min: -180, max: 180, step: 5, d: 0, unit: '°' },
    { type: 'range', id: 'c', label: 'Slide the line', min: -1.5, max: 2, step: 0.05, d: 2 },
    { type: 'range', id: 'noise', label: 'Noise in the inputs', min: 0, max: 0.3, step: 0.02, d: 2 },
  ],
  drag: (s, id, x, y, from) => ({ ...s, ...dragLine(P4, s.deg, s.c, id, x, y, 5, from) }),
  draw(s) {
    const i = andInfo(s);
    let miss = 0, g = planeBase(P4, i.w);
    CLOUD.forEach((cl, k) => cl.forEach(([a, b]) => {
      const x = PTS[k][0] + a * s.noise, y = PTS[k][1] + b * s.noise, bad = fires(i.w[0] * x + i.w[1] * y + i.w[2]) !== (k === 3 ? 1 : 0);
      miss += bad;
      if (s.noise && x > P4.lo && x < P4.hi && y > P4.lo && y < P4.hi) g += bad ? `<path class="tk-dust-x" d="M${n1(P4.X(x) - 3)} ${n1(P4.Y(y) - 3)}l6 6m0-6l-6 6"/>` : k === 3 ? disc(P4.X(x), P4.Y(y), 3.6, 'tk-dust a') : rect(P4.X(x) - 3.2, P4.Y(y) - 3.2, 6.4, 6.4, 'tk-dust', 1);
    }));
    PTS.forEach(([x, y], k) => { g += point(P4.X(x), P4.Y(y), k === 3 ? 1 : 0, i.ok[k]); });
    g += lineHandles(P4, s.deg, s.c, ['shift', 'tilt']);
    g += stat(346, 20, 102, i.right + '/4', 'AND rows') + stat(346, 110, 102, f(i.margin), 'safety gap') + stat(346, 200, 102, String(miss), 'of 96 noisy', 'are wrong');
    return {
      stage: svg(346, `Input plane with a movable boundary. ${i.right} of 4 AND rows are right. Safety gap ${f(i.margin)}. ${miss} of 96 noisy inputs are misread.`, g, 4) + key(),
      read: `z = ${f(i.w[0])}x₁ ${signed(i.w[1])}x₂ ${signed(i.w[2])}. ${i.right} of 4 rows match AND; ${i.margin ? `the nearest point is ${f(i.margin)} from the line` : `${4 - i.right} on the wrong side, so no safety gap`}; ${miss} of 96 noisy inputs are misread.`,
    };
  },
  missions: [
    (s, p, m) => { const ok = andInfo(s).right === 4; if (ok && m.first === undefined) m.first = s.deg; return ok; },
    (s, p, m) => andInfo(s).right === 4 && m.first !== undefined && Math.abs(s.deg - m.first) >= 20,
    (s) => andInfo(s).margin >= 0.33,
  ],
};

/* ---------- 5 · same decisions, different numbers ---------- */
const copyInfo = (s) => {
  const o = [1, 1, -1.5], c = [s.w1, s.w2, s.b], z = (w, [x, y]) => w[0] * x + w[1] * y + w[2];
  const same = PTS.map((q) => fires(z(o, q)) === fires(z(c, q)));
  const par = Math.abs(c[0] * o[1] - c[1] * o[0]) < 1e-9 && Math.abs(c[0] * o[2] - c[2] * o[0]) < 1e-9 && c[0] !== 0;
  return { o, c, z, same, n: same.filter(Boolean).length, line: par, identical: c.every((v, i) => v === o[i]) };
};
const copyBench = {
  init: { w1: 1, w2: -1, b: 0.5 },
  controls: [['w1', 'Your w₁'], ['w2', 'Your w₂'], ['b', 'Your b']].map(([id, label]) => ({ type: 'range', id, label, min: -4.5, max: 4.5, step: 0.5, d: 1 })),
  draw(s) {
    const i = copyInfo(s), A = plane(26, 52, 190), B = plane(246, 52, 190);
    const face = (p, w, ok) => planeBase(p, w, { ticks: false }) + PTS.map((q, k) => point(p.X(q[0]), p.Y(q[1]), fires(i.z(w, q)), !ok || ok[k], 14)).join('');
    return {
      stage: svg(276, `Two boards. The original node and your copy agree on ${i.n} of 4 points.`,
        pill(121, 22, '1, 1, −1.5') + pill(341, 22, `${f(s.w1, 1)}, ${f(s.w2, 1)}, ${f(s.b, 1)}`, 'on') + face(A, i.o) + face(B, i.c, i.same) + (i.line ? '' : path(toPx(B, half(B, i.o).cut), 'tk-old')) + txt(121, 269, 'original', 'tk-m') + txt(341, 269, 'yours', 'tk-m'), 5) +
        chips(PTS.map((q, k) => [`z at (${q})`, `${f(i.z(i.o, q), 1)} → ${f(i.z(i.c, q), 1)} ${i.same[k] ? '✓' : '✕'}`, i.same[k] ? 'ok' : 'no'])),
      read: `Your node agrees with the original on ${i.n} of 4 points. ${i.line ? 'Its line is exactly the original line.' : 'Its line is different; the dashed line is the original.'}`,
    };
  },
  missions: [
    (s) => { const i = copyInfo(s); return i.n === 4 && i.line && !i.identical; },
    (s) => { const i = copyInfo(s); return i.n === 0 && i.line; },
    (s) => { const i = copyInfo(s); return i.n === 4 && !i.line; },
  ],
};

/* ---------- 6 · perceptron updates ---------- */
const OR = [0, 1, 1, 1], r6 = (v) => Number(v.toFixed(6));
const pz = (w, k) => w[0] * PTS[k][0] + w[1] * PTS[k][1] + w[2];
const pOk = (w) => PTS.map((_, k) => fires(pz(w, k)) === OR[k]);
const P6 = plane(42, 22, 256, -0.55, 1.55);
const learnBench = {
  init: { eta: 0.1, w: [0.2, 0.4, -0.5], hist: [], broke: false, last: '' },
  controls: [
    { type: 'range', id: 'eta', label: 'Learning rate η', min: 0.1, max: 1, step: 0.1, d: 1 },
    { type: 'buttons', legend: 'Show the node one example', items: PTS.map((q, k) => [`train-${k}`, `(${q}) → ${OR[k]}`]) },
  ],
  act(s, id) {
    const k = Number(id.split('-')[1]), y = fires(pz(s.w, k)), e = OR[k] - y;
    if (!e) return { ...s, last: `(${PTS[k]}) was already right, so t − y = 0 and nothing moved.` };
    const w = [s.w[0] + s.eta * e * PTS[k][0], s.w[1] + s.eta * e * PTS[k][1], s.w[2] + s.eta * e].map(r6);
    const was = pOk(s.w), now = pOk(w), lost = was.findIndex((v, i) => v && !now[i]);
    return { ...s, w, hist: [...s.hist, s.w].slice(-12), broke: lost >= 0, last: `(${PTS[k]}) had error ${signed(e, 0)}. z there went from ${f(pz(s.w, k))} to ${f(pz(w, k))}.${lost >= 0 ? ` But (${PTS[lost]}) used to be right and is now wrong.` : ''}` };
  },
  draw(s) {
    const ok = pOk(s.w), n = ok.filter(Boolean).length;
    let g = planeBase(P6, s.w, { edge: false });
    s.hist.forEach((w, i) => { const h = half(P6, w); if (h.cut.length === 2) g += path(toPx(P6, h.cut), 'tk-old').replace('/>', ` style="opacity:${(0.2 + (0.6 * (i + 1)) / s.hist.length).toFixed(2)}"/>`); });
    g += cord(P6, half(P6, s.w).cut);
    PTS.forEach((q, k) => { g += `<g data-act="train-${k}" class="tk-click">${disc(P6.X(q[0]), P6.Y(q[1]), 34, 'tk-hit')}${point(P6.X(q[0]), P6.Y(q[1]), OR[k], ok[k], 17)}</g>`; });
    g += sheet(318, 16, 130, 162) + txt(383, 38, 'the node', 'tk-s') + ['w₁', 'w₂', 'b'].map((c, i) => {
      const y = 62 + i * 42, m = 383, v = clamp(s.w[i], -2, 2);
      return txt(330, y + 1, c, 'tk-m', 'start') + txt(436, y + 1, f(s.w[i], 1), 'tk-m', 'end') + rect(330, y + 9, 106, 9, 'tk-trough', 4) + rect(v < 0 ? m + v * 26 : m, y + 9, Math.max(2, Math.abs(v * 26)), 9, `tk-blk ${v < 0 ? 'neg' : 'pos'}`, 3) + line(m, y + 6, m, y + 21, 'tk-axis');
    }).join('') + stat(318, 196, 130, `${n}/4`, 'rows right', `${s.hist.length}${s.hist.length === 12 ? '+' : ''} update${s.hist.length === 1 ? '' : 's'}`);
    return {
      stage: svg(316, `Perceptron learning OR. ${n} of 4 points are right after ${s.hist.length}${s.hist.length === 12 ? ' or more' : ''} updates. w₁ ${f(s.w[0], 1)}, w₂ ${f(s.w[1], 1)}, b ${f(s.w[2], 1)}.`, g, 6) + key(),
      read: s.last || 'Two points start out wrong. Tap any point, or use the buttons, to show that example to the node.',
    };
  },
  missions: [(s) => pOk(s.w)[2], (s) => pOk(s.w).every(Boolean), (s) => s.broke],
};

/* ---------- 7 · XOR network surgery ---------- */
const xorRow = (s, [a, b]) => {
  const h1 = fires(a + b + s.b1), h2 = fires(-a - b + s.b2);
  return { a, b, h1, h2, y: fires(h1 + h2 + s.b3) };
};
const XOR = [0, 1, 1, 0], xorOut = (s) => PTS.map((q) => xorRow(s, q).y);
const moved = (s) => (s.b1 !== -0.5) + (s.b2 !== 1.5) + (s.b3 !== -1.5);
const xorScore = (s) => xorOut(s).filter((v, k) => v === XOR[k]).length;
const surgeryBench = {
  init: { q: 3, b1: -0.5, b2: 1.5, b3: -1.5 },
  controls: [
    { type: 'pick', id: 'q', legend: 'Send a signal through', options: PTS.map((q, k) => [k, `(${q})`]) },
    { type: 'range', id: 'b1', label: 'Bias of hidden node 1 (was −0.5)', min: -2.5, max: 0.5, step: 0.25, d: 2 },
    { type: 'range', id: 'b2', label: 'Bias of hidden node 2 (was 1.5)', min: -0.5, max: 2.5, step: 0.25, d: 2 },
    { type: 'range', id: 'b3', label: 'Bias of the output (was −1.5)', min: -2.5, max: 0.5, step: 0.25, d: 2 },
  ],
  act: (s, id) => ({ ...s, q: Number(id.split('-')[1]) }),
  draw(s) {
    const r = xorRow(s, PTS[s.q]), L = { x1: [84, 62], x2: [84, 212], h1: [212, 62], h2: [212, 212] }, out = xorOut(s), n = xorScore(s);
    const wire = (x1, y1, x2, y2, on, neg) => { const m = (x1 + x2) / 2, d = `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`; return `<path class="tk-cable" d="${d}"/>${on ? `<path class="tk-live ${neg ? 'neg' : ''}" d="${d}"/>` : ''}`; };
    const c = 398, y = 124;
    let g = r.y ? disc(c, y, 56, 'tk-glow') : '';
    const inWires = wire(88, 56, 190, 52, r.a) + wire(88, 206, 190, 78, r.b) + wire(88, 68, 190, 196, r.a, 1) + wire(88, 218, 190, 222, r.b, 1), outWires = wire(282, 62, 366, 128, r.h1) + wire(282, 212, 378, 146, r.h2);
    const pills = pill(146, 30, '+1') + pill(146, 244, '−1', 'neg');
    const sw = (y, v, nm) => sheet(20, y - 30, 68, 60) + rect(30, y - 4, 48, 24, `tk-switch ${v ? 'on' : ''}`, 12) + disc(v ? 66 : 42, y + 8, 9, 'tk-knob') + txt(30, y - 11, nm, 'tk-m', 'start') + txt(78, y - 11, v, 'tk-m', 'end');
    const chip = (y, v, nm, b) => { let p = ''; for (let i = 0; i < 4; i++) p += `M${206 + i * 20} ${y - 40}v80`; return `<path class="tk-legs" d="${p}"/>` + rect(194, y - 27, 92, 64, 'tk-shade', 7) + rect(190, y - 32, 92, 64, `tk-chip ${v ? 'on' : ''}`, 7) + disc(268, y - 18, 5, `tk-led ${v ? 'on' : ''}`) + txt(202, y - 8, nm, `tk-chip-t ${v ? 'inv' : ''}`, 'start') + txt(236, y + 20, `b ${f(b)}`, `tk-chip-s ${v ? 'inv' : ''}`); };
    g += sw(62, r.a, 'x₁') + sw(212, r.b, 'x₂') + inWires + pills + chip(62, r.h1, 'h₁', s.b1) + chip(212, r.h2, 'h₂', s.b2) + outWires;
    // the output is a lamp
    if (r.y) g += `<path class="tk-rays" d="${Array.from({ length: 7 }, (_, i) => { const a = (-156 + i * 22) * Math.PI / 180; return `M${n1(c + Math.cos(a) * 46)} ${n1(y + Math.sin(a) * 46)}L${n1(c + Math.cos(a) * 58)} ${n1(y + Math.sin(a) * 58)}`; }).join('')}"/>`;
    g += `<path class="tk-bulb ${r.y ? 'on' : ''}" d="M${c - 17} ${y + 42}C${c - 17} ${y + 26} ${c - 35} ${y + 20} ${c - 35} ${y - 2}A35 35 0 0 1 ${c + 35} ${y - 2}C${c + 35} ${y + 20} ${c + 17} ${y + 26} ${c + 17} ${y + 42}Z"/>` + rect(c - 17, y + 42, 34, 9, 'tk-cap', 2) + rect(c - 14, y + 53, 28, 8, 'tk-cap', 2) + txt(c, y + 9, r.y, `tk-big ${r.y ? 'inv' : ''}`) + txt(c, y + 84, 'output y', 'tk-m') + txt(c, y + 103, `b ${f(s.b3)}`, 'tk-s');
    const name = { '0110': 'XOR', '0001': 'AND', '0111': 'OR', '1110': 'NAND', '1000': 'NOR', '0000': 'always 0', '1111': 'always 1', '1001': 'XNOR' }[out.join('')] || 'something unnamed';
    return {
      stage: svg(272, `Circuit with input (${PTS[s.q]}): hidden outputs ${r.h1} and ${r.h2}, output lamp ${r.y ? 'on' : 'off'}. ${n} of 4 rows match XOR.`, g, 7) +
        `<table class="tk-table"><thead><tr><th>x₁ x₂</th><th>h₁</th><th>h₂</th><th>y</th><th>XOR wants</th></tr></thead><tbody>${PTS.map((q, k) => { const v = xorRow(s, q), good = v.y === XOR[k]; return `<tr data-act="q-${k}" class="${k === s.q ? 'now' : ''} ${good ? '' : 'no'}"><td>${q.join(' ')}</td><td>${v.h1}</td><td>${v.h2}</td><td>${v.y}</td><td>${XOR[k]} ${good ? '✓' : '✕'}</td></tr>`; }).join('')}</tbody></table>`,
      read: `${n} of 4 rows match XOR. Right now this network computes ${name}.`,
    };
  },
  missions: [(s) => moved(s) === 1 && xorScore(s) < 4, (s) => moved(s) === 3 && xorScore(s) === 4, (s) => xorOut(s).join('') === '0001'],
};

/* ---------- 8 · gradient as an area ---------- */
const grad = (s) => (s.a - s.t) * s.h;
const G8 = { x0: 62, w: 250, y0: 162, k: 116 };
const gradBench = {
  init: { a: 0.8, h: 0.5, t: 1 },
  controls: [
    { type: 'range', id: 'a', label: 'Output a', min: 0, max: 1, step: 0.05, d: 2 },
    { type: 'range', id: 'h', label: 'Hidden activation h', min: 0, max: 1, step: 0.05, d: 2 },
    { type: 'pick', id: 't', legend: 'Target t', options: [[0, '0'], [1, '1']] },
  ],
  drag: (s, id, x, y) => ({ ...s, h: snap(clamp((x - G8.x0) / G8.w, 0, 1), 0.05), a: snap(clamp(s.t + (G8.y0 - y) / G8.k, 0, 1), 0.05) }),
  draw(s) {
    const d = s.a - s.t, v = grad(s), X = (h) => G8.x0 + h * G8.w, Y = (e) => G8.y0 - e * G8.k;
    let grid = ''; for (let i = 0; i <= 10; i++) grid += `M${n1(X(i / 10))} ${Y(1)}V${Y(-1)}M${X(0)} ${n1(Y(1 - i / 5))}H${X(1)}`;
    let g = sheet(18, 22, 312, 288, 10) + rect(132, 12, 84, 20, 'tk-cap', 5) + rect(152, 6, 44, 12, 'tk-cap', 6) + `<path class="tk-paper" d="${grid}"/>` + line(X(0), Y(0), X(1), Y(0), 'tk-axis') + line(X(0), Y(1), X(0), Y(-1), 'tk-axis');
    g += [-1, -0.5, 0, 0.5, 1].map((e) => txt(X(0) - 7, Y(e) + 5, f(e, 1), 'tk-s', 'end')).join('');
    for (const q of [1, -1]) { const c = []; for (let h = 0.1; h <= 1.001; h += 0.02) c.push([X(h), Y((q * 0.1) / h)]); g += path(c, 'tk-iso'); }
    g += rect(X(0), Math.min(Y(0), Y(d)), s.h * G8.w, Math.abs(d) * G8.k, `tk-area ${v < 0 ? 'pos' : 'neg'}`, 2);
    if (s.h * G8.w > 70 && Math.abs(d) * G8.k > 24) g += txt(X(s.h / 2), (Y(0) + Y(d)) / 2 + 6, f(v, 3), 'tk-v inv');
    g += txt(X(1), d > 0 ? Y(-1) - 8 : Y(1) + 15, 'height: error a − t', 'tk-s halo', 'end') + txt(X(0.5), 300, 'width: hidden activation h', 'tk-s') + handle('corner', X(s.h), Y(d), '✥');
    // the weight is a knob on a rail, pushed up or down
    const len = clamp(Math.abs(v), 0, 1) * 62, up = v < 0;
    g += sheet(352, 22, 92, 288, 10) + txt(398, 46, 'push on w', 'tk-s') + rect(393, 60, 10, 204, 'tk-trough', 5);
    if (Math.abs(v) > 1e-9) { const a = up ? 140 : 184, b = up ? a - 8 - len : a + 8 + len; g += `<path class="tk-push ${up ? 'pos' : 'neg'}" d="M391 ${a}V${n1(b)}H380L398 ${n1(b + (up ? -18 : 18))}L416 ${n1(b)}H405V${a}Z"/>`; }
    g += disc(401, 165, 24, 'tk-shade') + disc(398, 162, 24, 'tk-grip') + txt(398, 168, 'w', 'tk-v inv') + txt(398, 284, 'gradient', 'tk-s') + txt(398, 301, f(v, 3), 'tk-m');
    return {
      stage: svg(326, `Gradient drawn as a rectangle: width ${f(s.h)}, height ${f(d)}, signed area ${f(v, 3)}.`, g, 8),
      read: `(${f(s.a)} − ${s.t}) × ${f(s.h)} = ${f(v, 3)}. ${Math.abs(v) < 1e-9 ? 'No area, so this weight does not move.' : v < 0 ? 'Gradient descent raises w.' : 'Gradient descent lowers w.'}`,
    };
  },
  missions: [(s) => Math.abs(s.a - s.t) >= 0.8 - 1e-9 && Math.abs(grad(s)) < 1e-9, (s) => Math.abs(grad(s) + 0.1) < 0.003 && Math.abs(s.h - 0.5) > 0.09, (s) => grad(s) > 0.1],
};

/* ---------- 9 · depth without a bend ---------- */
function makeNet(seed, depth, bend) {
  const r = rng(seed * 2654435761 + depth * 97), L = [];
  let n = 2;
  for (let i = 0; i <= depth; i++) { const m = i === depth ? 1 : 4; L.push(Array.from({ length: m }, () => Array.from({ length: n + 1 }, () => gauss(r) * 2))); n = m; }
  return (x, y) => {
    let v = [2 * x - 1, 2 * y - 1]; // centre the inputs so random lines pass near the points
    L.forEach((layer, i) => { v = layer.map((w) => { let z = w[v.length]; for (let j = 0; j < v.length; j++) z += w[j] * v[j]; return bend && i < L.length - 1 ? Math.tanh(z) : z; }); });
    return v[0];
  };
}
const netScore = (net) => PTS.filter(([x, y], k) => fires(net(x, y)) === XOR[k]).length;
const P9 = plane(28, 24, 212);
const depthBench = {
  init: { depth: 1, bend: 0, seed: 4, lin: [0, 0, 0, 0, 0], non: [0, 0, 0, 0, 0], deep: 0, best: 0, deepBest: 0 },
  controls: [
    { type: 'range', id: 'depth', label: 'Hidden layers', min: 1, max: 6, step: 1, d: 0 },
    { type: 'pick', id: 'bend', legend: 'Inside every hidden node', options: [[0, 'Linear only'], [1, 'Bend it (tanh)']] },
    { type: 'buttons', legend: 'Try new random weights', items: [['try-1', 'Once'], ['try-100', '100 times, keep best']] },
  ],
  act(s, id) {
    const n = Number(id.split('-')[1]), tally = [...(s.bend ? s.non : s.lin)];
    let seed = s.seed, top = -1;
    const from = s.lin.concat(s.non).reduce((a, b) => a + b, 0) + 10;
    for (let i = 0; i < n; i++) { const c = netScore(makeNet(from + i, s.depth, s.bend)); tally[c]++; if (c > top) { top = c; seed = from + i; } }
    return { ...s, seed, [s.bend ? 'non' : 'lin']: tally, deep: s.deep + (!s.bend && s.depth >= 3 ? n : 0) };
  },
  draw(s) {
    const net = makeNet(s.seed, s.depth, s.bend), n = netScore(net), N = 80, c = P9.size / N, sum = sum5;
    let g = sheet(P9.ox - 6, P9.oy - 6, P9.size + 12, P9.size + 12, 10) + rect(P9.ox, P9.oy, P9.size, P9.size, 'tk-board', 4), d = '';
    for (let j = 0; j < N; j++) { // one run of tiles per row
      let from = -1;
      for (let i = 0; i <= N; i++) { const on = i < N && net(...P9.inv(P9.ox + (i + 0.5) * c, P9.oy + (j + 0.5) * c)) >= 0; if (on && from < 0) from = i; if (!on && from >= 0) { d += `M${n1(P9.ox + from * c)} ${n1(P9.oy + j * c)}h${n1((i - from) * c)}v${n1(c + 0.3)}h-${n1((i - from) * c)}z`; from = -1; } }
    }
    g += `<path class="tk-on" d="${d}"/>` + weave(P9) + PTS.map(([x, y], k) => point(P9.X(x), P9.Y(y), XOR[k], fires(net(x, y)) === XOR[k], 15)).join('');
    // the network as a stack of plates; a bend makes each hidden plate wavy
    const plate = (y, kind) => {
      const x = 350, w = 74, h = 25, b = kind === 'bend' ? 15 : 0, t = 9;
      const top = `M${x - w} ${y}Q${x - w / 2} ${y - h / 2 - b} ${x} ${y - h}Q${x + w / 2} ${y - h / 2 + b} ${x + w} ${y}Q${x + w / 2} ${y + h / 2 + b} ${x} ${y + h}Q${x - w / 2} ${y + h / 2 - b} ${x - w} ${y}Z`;
      return `<path class="tk-plate side ${kind}" d="M${x - w} ${y}Q${x - w / 2} ${y + h / 2 - b} ${x} ${y + h}Q${x + w / 2} ${y + h / 2 + b} ${x + w} ${y}v${t}Q${x + w / 2} ${y + h / 2 + b + t} ${x} ${y + h + t}Q${x - w / 2} ${y + h / 2 - b + t} ${x - w} ${y + t}Z"/><path class="tk-plate ${kind}" d="${top}"/>`;
    };
    const gap = 21, base = 190;
    g += `<ellipse class="tk-shade" cx="354" cy="${base + 13}" rx="80" ry="28"/>` + plate(base, 'io');
    for (let i = 1; i <= s.depth; i++) g += plate(base - i * gap, s.bend ? 'bend' : 'flat');
    g += plate(base - (s.depth + 1) * gap, 'io') + txt(350, 240, `${s.depth} hidden layer${s.depth > 1 ? 's' : ''}, ${s.bend ? 'bent' : 'flat'}`, 'tk-m');
    const hist = (ox, name, t, cls) => {
      const top = Math.max(1, ...t);
      return sheet(ox, 262, 204, 112) + txt(ox + 12, 282, name, 'tk-m', 'start') + txt(ox + 192, 282, `${sum(t)} tries`, 'tk-s', 'end') + t.map((v, k) => { const x = ox + 14 + k * 36, h = v ? Math.max(3, (v / top) * 56) : 0; return rect(x, 292, 30, 56, 'tk-trough', 3) + rect(x, 348 - h, 30, h, `tk-blk ${k === 4 ? 'win' : cls}`, 3) + txt(x + 15, 366, `${k}/4`, 'tk-s'); }).join('');
    };
    g += hist(18, 'linear', s.lin, 'neg') + hist(236, 'with a bend', s.non, 'pos');
    return {
      stage: svg(390, `Decision map of a network with ${s.depth} hidden layers, ${s.bend ? 'tanh' : 'linear'}. It gets ${n} of 4 XOR points right. ${[['Linear', s.lin], ['With a bend', s.non]].map(([k, t]) => `${k}: ${sum(t)} tries${sum(t) ? `, ${t.map((v, i) => `${v} scored ${i}/4`).join(', ')}` : ''}.`).join(' ')}`, g, 9) + key(),
      read: `${s.depth} hidden layer${s.depth > 1 ? 's' : ''}, ${s.bend ? 'with tanh' : 'linear only'}: this network gets ${n} of 4 right. ${sum(s.lin) ? `Linear networks have scored 4/4 in ${s.lin[4]} of ${sum(s.lin)} tries.` : ''}`,
    };
  },
  missions: [(s) => !s.bend && sum5(s.lin) > 0 && s.lin[3] > 0, (s) => s.deep >= 200, (s) => s.non[4] > 0],
};
function sum5(a) { return a.reduce((t, v) => t + v, 0); }

/* ---------- 10 · what the hidden layer does to space ---------- */
const P10 = plane(28, 50, 200);
const H10 = plane(254, 50, 184);
const hid = (s) => {
  const a = tiltShift(s.d1, s.c1), b = tiltShift(s.d2, s.c2);
  const map = PTS.map(([x, y]) => [fires(a[0] * x + a[1] * y + a[2]), fires(b[0] * x + b[1] * y + b[2])]);
  let sep = null;
  for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) for (const t of [-1.5, -0.5, 0.5, 1.5]) if ((u || v) && !sep && map.every(([p, q], k) => (u * p + v * q + t >= 0 ? 1 : 0) === XOR[k])) sep = [u, v, t];
  const clash = map.some((p, i) => map.some((q, j) => XOR[i] !== XOR[j] && p[0] === q[0] && p[1] === q[1]));
  return { a, b, map, sep, clash, code: map.flat().join('') };
};
const spaceBench = {
  init: { d1: 0, c1: 0.35, d2: 90, c2: 0.7 },
  controls: [
    { type: 'range', id: 'd1', label: 'Hidden line 1: turn', min: -180, max: 180, step: 15, d: 0, unit: '°' }, { type: 'range', id: 'c1', label: 'Hidden line 1: slide', min: -1.5, max: 1.5, step: 0.05, d: 2 },
    { type: 'range', id: 'd2', label: 'Hidden line 2: turn', min: -180, max: 180, step: 15, d: 0, unit: '°' }, { type: 'range', id: 'c2', label: 'Hidden line 2: slide', min: -1.5, max: 1.5, step: 0.05, d: 2 },
  ],
  drag(s, id, x, y, from) { const n = id[1], r = dragLine(P10, s['d' + n], s['c' + n], id[0] === 's' ? 'shift' : 'tilt', x, y, 15, { deg: from['d' + n], c: from['c' + n] }); return { ...s, ['d' + n]: r.deg, ['c' + n]: clamp(r.c, -1.5, 1.5) }; },
  draw(s) {
    const i = hid(s), used = {};
    const wash = (w, c) => { const h = half(P10, w); return h.out.length > 2 ? path([...toPx(P10, h.out), toPx(P10, h.out)[0]], `tk-wash ${c}`) : ''; };
    const lineNo = (w, n) => toPx(P10, half(P10, w).cut).slice(0, 1).map(([x, y]) => disc(x, y, 9, `tk-pin l${n}`) + txt(x, y + 4.5, n, 'tk-s inv')).join('');
    let g = pill(128, 24, 'input paper') + sheet(22, 44, 212, 212, 4) + wash(i.a, 'l1') + wash(i.b, 'l2') + weave(P10);
    g += `<path class="tk-fold" d="M208 256L234 230V256Z"/><path class="tk-ear" d="M208 256V234A4 4 0 0 1 212 230H234Z"/>`;
    g += cord(P10, half(P10, i.a).cut, 'l1') + cord(P10, half(P10, i.b).cut, 'l2') + lineNo(i.a, 1) + lineNo(i.b, 2) + PTS.map(([x, y], k) => point(P10.X(x), P10.Y(y), XOR[k])).join('');
    g += lineHandles(P10, s.d1, s.c1, ['s1', 't1'], 'l1') + lineHandles(P10, s.d2, s.c2, ['s2', 't2'], 'l2');
    // four trays, one for each pair of answers
    g += pill(346, 24, 'hidden trays');
    for (const p of [0, 1]) for (const q of [0, 1]) { const x = H10.X(p) - 42, y = H10.Y(q) - 42, on = i.sep && i.sep[0] * p + i.sep[1] * q + i.sep[2] >= 0; g += sheet(x, y, 84, 84, 10) + rect(x + 6, y + 6, 72, 72, `tk-tray ${on ? 'on' : ''}`, 6) + txt(x + 12, y + 20, `${p}${q}`, 'tk-s', 'start'); }
    i.map.forEach(([p, q], k) => { const c = `${p}${q}`, n = (used[c] = (used[c] ?? -1) + 1), same = i.map.filter((m) => m.join('') === c).length; const x = H10.X(p) + (same > 1 ? (n % 2 ? 17 : -17) : 0), y = H10.Y(q) + (same > 2 ? (n > 1 ? 21 : -6) : 4); g += point(x, y, XOR[k], true, same > 2 ? 12 : 13); });
    if (i.sep) g += cord(H10, half(H10, i.sep).cut, 'win');
    g += txt(H10.X(0.5), 252, 'tray = lines 1 and 2', 'tk-s');
    return {
      stage: svg(272, `Left: four XOR points and two movable hidden lines. Right: four trays showing where the hidden layer sends them. ${i.sep ? 'One line separates the classes there.' : 'No single line separates them there.'}`, g, 10),
      read: `The four inputs land on ${i.map.map((m) => `(${m})`).join(' ')}. ${i.sep ? 'One straight line now separates the classes.' : i.clash ? 'A 1 and a 0 landed in the same tray, so no later node can tell them apart.' : 'Still no single line that separates the classes.'}`,
    };
  },
  missions: [
    (s, p, m) => { const i = hid(s); if (i.sep && !m.code) m.code = i.code; return !!i.sep; },
    (s, p, m) => { const i = hid(s); return !!i.sep && !!m.code && m.code !== i.code; },
    (s) => hid(s).clash,
  ],
};

/* ---------- 11 · fit, overfit ---------- */
const truth = (x) => Math.sin(5.6 * x + 0.3) * 0.9;
const TRAIN = (() => { const r = rng(41); return Array.from({ length: 60 }, (_, i) => { const x = ((i * 0.618034) % 1) * 0.98 + 0.01; return [x, truth(x) + gauss(r) * 0.24]; }); })();
const TEST = (() => { const r = rng(9); return Array.from({ length: 40 }, () => { const x = 0.02 + r() * 0.96; return [x, truth(x) + gauss(r) * 0.24]; }); })();
const basis = (x, d) => { const u = 2 * x - 1, t = [1, u]; for (let k = 2; k <= d; k++) t.push(2 * u * t[k - 1] - t[k - 2]); return t.slice(0, d + 1); };
function fit(data, d) {
  const n = d + 1, A = Array.from({ length: n }, () => Array(n + 1).fill(0));
  for (const [x, y] of data) { const t = basis(x, d); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += t[i] * t[j]; A[i][n] += t[i] * y; } }
  for (let i = 0; i < n; i++) A[i][i] += 1e-9;
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]];
    for (let k = i + 1; k < n; k++) { const q = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= q * A[i][j]; }
  }
  const w = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let v = A[i][n]; for (let j = i + 1; j < n; j++) v -= A[i][j] * w[j]; w[i] = v / A[i][i]; }
  return (x) => basis(x, d).reduce((t, v, i) => t + v * w[i], 0);
}
const err = (fn, data) => Math.sqrt(mean(data.map(([x, y]) => (fn(x) - y) ** 2)));
const fits = {};
const fitAll = (n) => (fits[n] ??= Array.from({ length: 11 }, (_, i) => { const d = TRAIN.slice(0, n), fn = fit(d, i + 1); return { fn, tr: err(fn, d), te: err(fn, TEST) }; }));
const bestDeg = (n) => fitAll(n).reduce((b, v, i, a) => (v.te < a[b].te ? i : b), 0) + 1;
const fitBench = {
  init: { deg: 1, n: 12, show: 0 },
  controls: [
    { type: 'range', id: 'deg', label: 'Model flexibility', min: 1, max: 11, step: 1, d: 0 },
    { type: 'pick', id: 'n', legend: 'Training examples', options: [[12, '12'], [24, '24'], [60, '60']] },
    { type: 'pick', id: 'show', legend: 'Held-out examples', options: [[0, 'Hidden'], [1, 'Reveal']] },
  ],
  draw(s) {
    const all = fitAll(s.n), m = all[s.deg - 1], X = (x) => 30 + x * 400, Y = (y) => 104 - clamp(y, -9, 9) * 48;
    let holes = ''; for (let i = 0; i < 21; i++) for (let j = 0; j < 9; j++) holes += `M${30 + i * 20} ${24 + j * 20}h.01`;
    let g = sheet(18, 12, 424, 184, 10) + `<path class="tk-holes" d="${holes}"/>`;
    if (s.show) g += TEST.map(([x, y]) => rect(X(x) - 4, Y(y) - 4, 8, 8, 'tk-test', 2)).join('');
    const c = []; for (let x = 0; x <= 1.0001; x += 0.005) c.push([X(x), Y(m.fn(x))]);
    g += `<svg x="18" y="12" width="424" height="184" viewBox="18 12 424 184">${path(c, 'tk-string sh') + path(c, 'tk-string')}</svg>` + TRAIN.slice(0, s.n).map(([x, y]) => disc(X(x) + 1.5, Y(y) + 2.5, 6.5, 'tk-shade') + disc(X(x), Y(y), 6.5, 'tk-train') + disc(X(x) - 2, Y(y) - 2, 1.8, 'tk-glint')).join('');
    const EX = (d) => 52 + (d - 1) * 36, EH = (e) => clamp(e, 0, 1) * 84;
    g += sheet(18, 214, 424, 144, 10) + txt(32, 236, 'typical error, by flexibility', 'tk-m', 'start') + rect(EX(s.deg) - 17, 244, 34, 108, 'tk-pick-col', 6) + line(32, 334, 430, 334, 'tk-axis');
    g += all.map((v, i) => { const x = EX(i + 1), w = s.show ? 11 : 20; return rect(s.show ? x - 12 : x - 10, 334 - EH(v.tr), w, EH(v.tr), 'tk-blk pos', 2) + (s.show ? rect(x + 1, 334 - EH(v.te), 11, EH(v.te), 'tk-blk neg', 2) + (v.te > 1 ? txt(x + 6, 246, '↑', 'tk-s') : '') : '') + txt(x, 350, i + 1, 'tk-s'); }).join('');
    return {
      stage: svg(372, `Curve with flexibility ${s.deg} fitted to ${s.n} training examples. Training error ${f(m.tr)}${s.show ? `, held-out error ${f(m.te)}` : ''}.`, g, 11) + `<p class="tk-key"><span><i class="k1"></i>training</span><span><i class="k0"></i>held-out${s.show ? '' : ' (hidden)'}</span></p>`,
      read: `Flexibility ${s.deg} on ${s.n} examples: training error ${f(m.tr)}, held-out error ${s.show ? f(m.te) + `, gap ${f(m.te - m.tr)}` : 'hidden until you reveal it'}.`,
    };
  },
  missions: [(s) => fitAll(s.n)[s.deg - 1].tr < 0.1, (s) => !!s.show && s.deg === bestDeg(s.n), (s) => { const m = fitAll(s.n)[s.deg - 1]; return !!s.show && s.deg >= 9 && m.te - m.tr < 0.1; }],
};

/* ---------- 12 · interrogate the claim ---------- */
const ASKS = [
  ['decimals', 'Training accuracy, more decimals', '99.02%', '98.97%', false],
  ['held', 'Accuracy on unseen data', '96.8%', '71.4%', true],
  ['spread', 'Range over 10 repeat runs', '95–98%', '58–83%', true],
  ['balance', 'How many of each class?', '50 / 50', '50 / 50', false],
  ['settings', 'Settings used', 'full list given', '“I don’t remember”', true],
  ['colour', 'Colours used in the plots', 'green', 'purple', false],
];
const askBench = {
  init: { asked: [], ta: 50, tb: 50 },
  controls: [
    { type: 'buttons', legend: 'Spend a question (you have three)', items: ASKS.map(([id, t]) => [`ask-${id}`, t]) },
    { type: 'range', id: 'ta', label: 'Your trust in report A', min: 0, max: 100, step: 5, d: 0, unit: '%' },
    { type: 'range', id: 'tb', label: 'Your trust in report B', min: 0, max: 100, step: 5, d: 0, unit: '%' },
  ],
  disabled: (s, id) => s.asked.length >= 3 || s.asked.includes(id.slice(4)),
  act: (s, id) => (askBench.disabled(s, id) ? s : { ...s, asked: [...s.asked, id.slice(4)] }),
  draw(s) {
    const seal = '<svg class="tk-seal" viewBox="0 0 60 74" aria-hidden="true"><path class="r" d="M18 40L12 72L30 62L48 72L42 40Z"/><circle class="o" cx="30" cy="28" r="26"/><circle class="i" cx="30" cy="28" r="19"/><path class="c" d="M21 28l6 7 12-13"/></svg>';
    const card = (n, col, t) => `<div class="tk-report ${n}"><p class="tk-report-h">Report ${n}</p><div class="tk-claim"><strong>99%</strong>${seal}</div><p class="tk-claim-s">“accuracy”</p><dl>${[0, 1, 2].map((i) => { const a = ASKS.find((q) => q[0] === s.asked[i]); return a ? `<div class="in"><dt>${a[1]}</dt><dd>${a[col]}</dd></div>` : `<div><dt>Question ${i + 1}</dt><dd>?</dd></div>`; }).join('')}</dl><div class="tk-trust"><i style="width:${t}%"></i></div><p class="tk-claim-s">your trust ${t}%</p></div>`;
    const a = ASKS.find((q) => q[0] === s.asked.at(-1));
    return {
      stage: `<div class="tk-reports">${card('A', 2, s.ta)}${card('B', 3, s.tb)}</div>`,
      read: a ? `“${a[1]}”: A says ${a[2]}, B says ${a[3]}. ${3 - s.asked.length} question${s.asked.length === 2 ? '' : 's'} left.` : 'Two classmates make exactly the same claim. You may ask three questions, and both must answer.',
    };
  },
  missions: [
    (s) => s.asked.some((id) => ASKS.find((a) => a[0] === id)[4]),
    (s) => s.asked.some((id) => !ASKS.find((a) => a[0] === id)[4]),
    (s) => s.asked.length >= 2 && Math.abs(s.ta - s.tb) >= 30,
  ],
};

/* ---------- 13 · luck or a real difference ---------- */
const trials = (s) => {
  const r = rng(s.run * 7919 + 13), A = [], B = [];
  for (let i = 0; i < s.n; i++) { A.push(clamp(80 + gauss(r) * s.sd, 55, 100)); B.push(clamp(80 + s.diff + gauss(r) * s.sd, 55, 100)); }
  const iv = (a) => { const m = mean(a), e = (2 * sd(a)) / Math.sqrt(a.length); return { m, lo: m - e, hi: m + e, top: Math.max(...a) }; };
  const a = iv(A), b = iv(B);
  return { A, B, a, b, apart: a.hi < b.lo || b.hi < a.lo };
};
const luckBench = {
  init: { n: 5, diff: 3, sd: 5, run: 1 },
  controls: [
    { type: 'range', id: 'n', label: 'Trials of each setting', min: 3, max: 100, step: 1, d: 0 },
    { type: 'range', id: 'diff', label: 'True advantage of B (you set the secret)', min: 0, max: 8, step: 1, d: 0, unit: ' pts' },
    { type: 'range', id: 'sd', label: 'Run-to-run wobble', min: 1, max: 6, step: 1, d: 0, unit: ' pts' },
    { type: 'buttons', legend: 'Same settings, new luck', items: [['run', 'Repeat the whole experiment']] },
  ],
  act: (s) => ({ ...s, run: s.run + 1 }),
  draw(s) {
    const t = trials(s), X = (v) => 72 + ((v - 60) / 40) * 356;
    const lane = (oy, n, d, iv, c) => {
      const r = rng(5), top = d.indexOf(iv.top);
      let g = sheet(18, oy, 424, 112, 10) + tab(18, oy, 40, 112, 10, c) + txt(38, oy + 64, n, 'tk-big inv') + [60, 70, 80, 90, 100].map((v) => line(X(v), oy + 8, X(v), oy + 104, 'tk-grid')).join('');
      g += d.map((v, i) => { const x = X(Math.max(60, v)), y = oy + 18 + r() * 38; return c === 'pos' ? disc(x, y, 5, `tk-run ${c} ${i === top ? 'top' : ''}`) : rect(x - 4.5, y - 4.5, 9, 9, `tk-run ${c} ${i === top ? 'top' : ''}`, 2); }).join('');
      const m = X(iv.m);
      return g + rect(X(iv.lo), oy + 82, X(iv.hi) - X(iv.lo), 16, `tk-blk ${c}`, 3) + `<path class="tk-pole" d="M${n1(m)} ${oy + 81}V${oy + 62}"/><path class="tk-flag" d="M${n1(m + 1)} ${oy + 62}l17 6-17 6z"/>`;
    };
    const g = lane(10, 'A', t.A, t.a, 'pos') + lane(134, 'B', t.B, t.b, 'neg') + [60, 70, 80, 90, 100].map((v) => txt(X(v), 268, v, 'tk-s')).join('') + txt(428, 286, 'test accuracy (%)', 'tk-ax', 'end');
    const lead = t.b.m - t.a.m, bestB = t.b.top > t.a.top;
    return {
      stage: svg(294, `Accuracy of ${s.n} trials each. A averages ${f(t.a.m, 1)}, B averages ${f(t.b.m, 1)}.`, g, 13) +
        chips([['mean of B − A', signed(lead, 1)], ['best single run', bestB ? 'B' : 'A'], ['likely ranges', t.apart ? 'apart' : 'overlap', t.apart ? 'ok' : '']]),
      read: `Experiment ${s.run}: A averages ${f(t.a.m, 1)}%, B averages ${f(t.b.m, 1)}%. The solid bars, each mean’s likely range (±2 standard errors), ${t.apart ? 'no longer overlap.' : 'still overlap.'}`,
    };
  },
  missions: [
    (s) => { const t = trials(s); return s.diff === 0 && t.b.m - t.a.m >= 2; },
    (s) => { const t = trials(s); return s.diff >= 1 && s.diff <= 3 && s.sd >= 4 && t.b.lo > t.a.hi; },
    (s) => { const t = trials(s); return t.b.top > t.a.top !== t.b.m > t.a.m; },
  ],
};

/* ---------- 14 · who does the average hide ---------- */
const crowd = (s) => {
  const nB = Math.round(s.share * 10), nA = 1000 - nB, okA = Math.round((nA * s.a) / 100), okB = Math.round((nB * s.g) / 100);
  return { nA, nB, okA, okB, all: (okA + okB) / 10 };
};
const crowdBench = {
  init: { share: 2, a: 98, g: 90 },
  controls: [
    { type: 'range', id: 'share', label: 'Group B’s share of the data', min: 1, max: 50, step: 1, d: 0, unit: '%' },
    { type: 'range', id: 'a', label: 'Accuracy on group A', min: 40, max: 100, step: 1, d: 0, unit: '%' },
    { type: 'range', id: 'g', label: 'Accuracy on group B', min: 0, max: 100, step: 1, d: 0, unit: '%' },
  ],
  draw(s) {
    const c = crowd(s), d = { A: '', Ax: '', B: '', Bx: '' };
    for (let i = 0; i < 1000; i++) {
      const x = 22.3 + Math.floor(i / 20) * 8.3, y = 24 + (i % 20) * 12.2, inA = i < c.nA, ok = inA ? i < c.okA : i - c.nA < c.okB;
      d[(inA ? 'A' : 'B') + (ok ? '' : 'x')] += !ok ? `M${n1(x + 1)} ${n1(y + 0.6)}l5 5m0-5l-5 5` : `M${n1(x + 1.4)} ${n1(y)}a2 2 0 1 0 4 0a2 2 0 1 0-4 0zM${n1(x + 0.4)} ${n1(y + 8)}v-2.400a3 3 0 0 1 6 0v2.400z`;
    }
    return {
      stage: `<p class="tk-headline"><strong>${f(c.all, 1)}%</strong><span>overall accuracy<br>the number on the poster</span></p>` +
        svg(288, `One figure per person, 1000 in total. Group A ${c.okA} of ${c.nA} correct. Group B ${c.okB} of ${c.nB} correct.`, sheet(14, 11, 430, 264, 10) + `<path class="tk-pa" d="${d.A}"/><path class="tk-pb" d="${d.B}"/><path class="tk-px" d="${d.Ax}"/><path class="tk-px" d="${d.Bx}"/>`, 14) +
        `<p class="tk-key"><span><i class="k1"></i>group A, correct</span><span><i class="k0"></i>group B, correct</span><span><i class="kx">×</i>misclassified</span></p>` +
        `<div class="tk-bars">${bar('group A', f((100 * c.okA) / c.nA, 0) + '%', (100 * c.okA) / c.nA, 'g', `${c.nA - c.okA} of ${c.nA} wrong`)}${bar('group B', f((100 * c.okB) / c.nB, 0) + '%', (100 * c.okB) / c.nB, 'v', `${c.nB - c.okB} of ${c.nB} wrong`)}</div>`,
      read: `The headline says ${f(c.all, 1)}%. Group B is ${c.nB} of 1000 people, and ${c.nB - c.okB} of them are misclassified.`,
    };
  },
  missions: [(s) => s.g <= 50 && crowd(s).all >= 97, (s) => crowd(s).all > crowd(crowdBench.init).all && s.g < 90, (s) => s.g >= 50 && s.a >= 98 && crowd(s).all < 90],
};

/* ---------- 15 · design the experiment ---------- */
const FACT = { epochs: 'Epochs', lr: 'Learning rate', data: 'Data and split', seeds: 'Starting seeds' };
function runLab(s, k) {
  const r = rng(k * 104729 + 7), base = [84, 85.5, 85];
  const shared = Array.from({ length: s.n }, () => gauss(r) * 2.4), drift = [0, 1, 2].map(() => gauss(r) * 3);
  return base.map((m, i) => shared.map((c) => {
    let v = m + (s.seeds ? c : gauss(r) * 2.4) + gauss(r) * 1.4;
    if (!s.epochs) v += i * 2.6; if (!s.lr) v += i * 1.2; if (!s.data) v += drift[i];
    if (s.metric) v += 5 + i * 3;
    return clamp(v, 60, s.metric ? 99.6 : 98.5);
  }));
}
// Every objection stays on the list; the ones the design has answered are struck out.
const objections = (s) => [
  [!s.epochs, 'The bigger networks also trained for more epochs.'], [!s.lr, 'The learning rate changed too.'], [!s.data, 'Each size saw different data.'],
  [!s.seeds, 'Each size started from different random weights.'], [s.n < 5, s.n < 5 ? `Luck: only ${s.n} run${s.n > 1 ? 's' : ''} per size.` : 'Luck: too few runs per size.'], [!!s.metric, 'It measures fit to seen data, not new data.'],
];
const rivals = (s) => objections(s).filter(([on]) => on);
const labBench = {
  init: { epochs: 0, lr: 0, data: 0, seeds: 1, metric: 1, n: 1, run: 0, done: null, fair: 0 },
  controls: [
    ...Object.entries(FACT).map(([id, label]) => ({ type: 'pick', id, legend: label, options: [[1, 'Keep the same'], [0, 'Let it vary']], row: true })),
    { type: 'pick', id: 'metric', legend: 'Measure accuracy on', options: [[0, 'Held-out data'], [1, 'Training data']], row: true },
    { type: 'range', id: 'n', label: 'Runs for each size', min: 1, max: 20, step: 1, d: 0 },
    { type: 'buttons', legend: 'When the design is ready', items: [['run', 'Run the experiment']] },
  ],
  after: (s, id) => (id === 'run' ? s : { ...s, done: null }),
  act(s) { const run = s.run + 1, fair = !rivals(s).length; return { ...s, run, done: run, fair: s.fair + (fair ? 1 : 0) }; },
  draw(s) {
    const Y = (v) => 236 - ((clamp(v, 70, 100) - 70) / 30) * 190, res = s.done ? runLab(s, s.done) : null, m = res?.map(mean), win = m ? m.indexOf(Math.max(...m)) : -1, rv = rivals(s);
    let g = '';
    [2, 4, 8].forEach((n, i) => {
      const x = 62 + i * 136, c = ['pos', 'neg', 'win'][i];
      // a measuring cylinder: the liquid stands at the mean, each bubble is one run
      g += `<ellipse class="tk-shade" cx="${x + 42}" cy="254" rx="52" ry="9"/>` + rect(x - 6, 242, 88, 11, 'tk-cap', 5) + `<path class="tk-glass" d="M${x} 34H${x + 76}V230A12 12 0 0 1 ${x + 64} 242H${x + 12}A12 12 0 0 1 ${x} 230Z"/>`;
      if (res) {
        const r = rng(3 + i);
        g += `<path class="tk-liquid ${c}" d="M${x + 5} ${n1(Y(m[i]))}H${x + 71}V227A10 10 0 0 1 ${x + 61} 237H${x + 15}A10 10 0 0 1 ${x + 5} 227Z"/><ellipse class="tk-liquid top ${c}" cx="${x + 38}" cy="${n1(Y(m[i]))}" rx="33" ry="5"/>`;
        g += res[i].map((v) => disc(x + 27 + r() * 36, Y(v), 4.6, `tk-run ${c}`)).join('');
      }
      g += [75, 80, 85, 90, 95, 100].map((v) => line(x + 5, Y(v), x + (v % 10 ? 13 : 19), Y(v), 'tk-tick')).join('') + rect(x - 4, 28, 84, 9, 'tk-lip', 4);
      if (i === win) g += pill(x + 38, 15, `${f(m[i], 1)}%`, 'good'); else g += txt(x + 38, 20, res ? `${f(m[i], 1)}%` : '?', 'tk-m');
      g += Array.from({ length: n }, (_, k) => disc(x + 38 + (k - (n - 1) / 2) * 10.5, 268, 3.9, `tk-run ${c}`)).join('') + txt(x + 38, 290, `${n} nodes`, 'tk-m');
    });
    g += [70, 80, 90, 100].map((v) => txt(50, Y(v) + 5, v, 'tk-s', 'end')).join('');
    return {
      stage: svg(304, res ? `Results: mean accuracy ${m.map((v) => f(v, 1)).join(', ')} for 2, 4 and 8 hidden nodes.` : 'Three empty measuring cylinders for 2, 4 and 8 hidden nodes.', g, 15) +
        `<div class="tk-critic ${rv.length ? '' : 'ok'}"><p>${rv.length ? 'A sceptic could say' : 'The sceptic has run out of objections'}</p><ul>${objections(s).map(([on, t]) => (on ? `<li>${t}</li>` : `<li class="off"><s>${t}</s><span class="tk-sr"> Answered.</span></li>`)).join('')}</ul></div>`,
      read: res ? `Run ${s.done}, ${s.metric ? 'training' : 'held-out'} accuracy: ${m.map((v, i) => `${[2, 4, 8][i]} nodes ${f(v, 1)}%`).join(', ')}. ${[2, 4, 8][win]} nodes came out on top, with ${rv.length || 'no'} rival explanation${rv.length === 1 ? '' : 's'} left.` : `Design not run yet. ${rv.length || 'No'} rival explanation${rv.length === 1 ? '' : 's'} could account for the result.`,
    };
  },
  missions: [
    (s) => { if (!s.done || !rivals(s).length) return false; const m = runLab(s, s.done).map(mean); return m[2] - m[0] >= 5; },
    (s) => !!s.done && !rivals(s).length,
    (s) => !!s.done && !rivals(s).length && s.fair >= 3,
  ],
};

export const BENCHES = {
  'weighted-sum': weightedSum, 'sigmoid-at-zero': sigmoidBench, 'step-vs-sigmoid': stepBench, 'and-boundary': andBench, 'positive-rescaling': copyBench,
  'perceptron-update': learnBench, 'xor-hand-network': surgeryBench, 'output-weight-gradient': gradBench, 'linear-depth-no-xor': depthBench, 'hidden-features': spaceBench,
  'train-test-gap': fitBench, 'report-held-out': askBench, 'repeated-trials': luckBench, 'underrepresented-group': crowdBench, 'control-hidden-nodes': labBench,
};
export const show = (c, v) => f(Number(v), c.d ?? 0) + (c.unit ?? '');
