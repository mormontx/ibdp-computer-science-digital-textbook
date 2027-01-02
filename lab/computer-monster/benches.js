// The fifteen Computer Monster challenges.
// Every challenge is plain data plus pure functions, so it can be read and edited on its own:
//   init      starting state
//   controls  what the student can change (range | pick | buttons); `help` is the line shown in the brief; `on` limits it to some levels
//   draw      (state, {L, P}) -> { stage: svg/html string, read: one-line readout }.  L = level 0..2, P = the priority picked on level 3
//   act, drag, after   optional: buttons, dragging a [data-drag] handle, tidy-up after any change
//   levels    three of them. Each has a name, a task and tests(state) -> [{ t: what is checked, ok, got }].
//             The third is open: it has `picks`, and each pick brings its own tests and its own question to answer.
//   sum       state -> short text for the table of attempts
//   kind      state -> which family of solution this is, so that different solutions can be counted
import { clamp, snap, f, signed, sig, mean, sd, fires, rng, gauss, n1, svg, txt, line, rect, disc, sheet, path, handle, ball, plane, half, toPx, point, PTS, chips, key, bar, tiltShift, dragLine, pill } from './kit.js';

const T = (t, ok, got = '') => ({ t, ok: !!ok, got });
const pct = (v, d = 0) => `${f(v, d)}%`;
const table = (head, rows, attr = '') => `<table class="tk-table" ${attr}><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(({ cells, cls = '', act = '' }) => `<tr class="${cls}"${act ? ` data-act="${act}"` : ''}>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

// Names with their marks, set flush right at x. Each item is [name, mark drawn at (x, y), text class].
// Letters are a little wider on a phone, so there every piece slides left by the letters to its right.
const names = (x, y, items) => {
  let s = '', e = x, n = 0;
  for (const [t, mark, c = 'tk-s'] of [...items].reverse()) {
    const bold = c === 'tk-m', slide = (v) => `<g class="tk-slide" style="--n:${v}">`;
    s += slide(n) + txt(e, y, t, c, 'end') + '</g>';
    n += t.length * (bold ? 0.5 : 1); e -= t.length * (bold ? 8.1 : 7.5) + 11;
    s += slide(n) + mark(e, y - 4.5) + '</g>';
    e -= 20;
  }
  return s;
};

/* ---------- 1 · weighted sum: one node, five days ---------- */
const DAYS = [['dry, hot', 0.9, 0.8, 1], ['dry, cool', 0.8, 0.2, 1], ['damp, hot', 0.5, 0.9, 1], ['damp, cool', 0.4, 0.2, 0], ['soaked, hot', 0.1, 0.9, 0]];
const zDay = (s, k) => s.w1 * DAYS[k][1] + s.w2 * DAYS[k][2] + s.b;
const rightDays = (s) => DAYS.filter((d, k) => fires(zDay(s, k)) === d[3]).length;
const weightedSum = {
  init: { q: 0, w1: 0.5, w2: -0.6, b: 0.3 },
  controls: [
    { type: 'pick', id: 'q', legend: 'Show this day in the drawing', help: 'Chooses which day you look at. It changes nothing in the node.', options: DAYS.map((d, k) => [k, d[0]]) },
    { type: 'range', id: 'w1', label: 'Weight on dryness, w₁', help: 'How much a dry soil pushes towards watering.', min: -2, max: 2, step: 0.1, d: 1 },
    { type: 'range', id: 'w2', label: 'Weight on heat, w₂', help: 'How much a hot day pushes towards watering.', min: -2, max: 2, step: 0.1, d: 1 },
    { type: 'range', id: 'b', label: 'Bias, b', help: 'The node’s starting mood, before it looks at the day.', min: -2, max: 2, step: 0.1, d: 1 },
  ],
  act: (s, id) => ({ ...s, q: Number(id.split('-')[1]) }),
  draw(s, { L }) {
    // Three pushes laid end to end on one scale: each starts where the last one stopped, and z is where they end.
    const d = DAYS[s.q], c = [s.w1 * d[1], s.w2 * d[2], s.b], z = zDay(s, s.q), on = fires(z);
    const from = [0, c[0], c[0] + c[1]], far = Math.max(...[...from, z].map(Math.abs)) > 3.0001 ? 6 : 3, X = (v) => 250 + (v / far) * 117;
    // An arrow as long as the push; its head points the way it pushes.
    const push = (v, a, y) => {
      const x = X(a), e = X(a + v), h = Math.sign(v) * Math.min(7, Math.abs(e - x));
      return Math.abs(v) < 1e-9 ? line(x, y - 8, x, y + 8, 'tk-nil') : `<path class="tk-push ${v > 0 ? 'pos' : 'neg'}" d="M${n1(x)} ${y - 8}H${n1(e - h)}L${n1(e)} ${y}L${n1(e - h)} ${y + 8}H${n1(x)}Z"/>`;
    };
    const Y = [74, 120, 166], yz = 222, goal = L ? 0 : 0.6;
    const names = [['dryness', `${f(s.w1, 1)} × ${f(d[1], 1)}`], ['heat', `${f(s.w2, 1)} × ${f(d[2], 1)}`], ['bias', 'on its own']];
    let g = sheet(18, 10, 424, 272, 10);
    for (let v = -3; v <= 3; v++) { const u = (v * far) / 3; g += line(X(u), 50, X(u), 244, v ? 'tk-grid' : 'tk-axis') + txt(X(u), 264, f(u, 0), 'tk-s'); }
    g += line(32, 194, 428, 194, 'tk-axis') + txt(X(goal), 36, L ? 'waters from 0 up →' : 'aim 0.60', 'tk-s', L ? 'start' : 'middle');
    g += line(X(goal), 48, X(goal), 244, 'tk-goal');
    g += names.map(([a, b], i) => txt(32, Y[i] - 3, a, 'tk-m', 'start') + txt(32, Y[i] + 13, b, 'tk-s', 'start') + txt(428, Y[i] + 5, signed(c[i]), 'tk-m', 'end')).join('');
    g += from.map((a, i) => line(X(a + c[i]), Y[i] + 8, X(a + c[i]), (Y[i + 1] ?? yz) - 8, 'tk-drop') + push(c[i], a, Y[i])).join('');
    g += rect(Math.min(X(0), X(z)), yz - 8, Math.abs(X(z) - X(0)), 16, 'tk-sum');
    g += txt(32, yz - 3, 'output z', 'tk-m', 'start') + txt(32, yz + 13, on ? 'water on' : 'water off', 'tk-s', 'start') + txt(428, yz + 6, f(z), 'tk-v', 'end');
    return {
      stage: svg(292, `Node on a ${d[0]} day. Dryness adds ${signed(c[0])}, heat adds ${signed(c[1])}, bias adds ${signed(c[2])}. z is ${f(z)}.`, g) +
        table(['day', 'x₁ dry', 'x₂ hot', 'z', 'node', 'gardener'], DAYS.map((e, k) => { const v = zDay(s, k), ok = fires(v) === e[3]; return { cells: [e[0], f(e[1], 1), f(e[2], 1), f(v), fires(v) ? 'water' : 'off', `${e[3] ? 'water' : 'off'} ${ok ? '✓' : '✕'}`], cls: `${k === s.q ? 'now' : ''} ${ok ? '' : 'no'}`, act: `q-${k}` }; })),
      read: `On the ${d[0]} day, z = ${signed(c[0])} ${signed(c[1])} ${signed(c[2])} = ${f(z)}. The node agrees with the gardener on ${rightDays(s)} of 5 days.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Make the node output z = 0.60 on the dry, hot day, without letting one part do all the work.', tests: (s) => { const c = [s.w1 * 0.9, s.w2 * 0.8, s.b]; return [T('On the dry, hot day, z is 0.60 (within 0.02)', Math.abs(zDay(s, 0) - 0.6) < 0.0201, `z = ${f(zDay(s, 0))}`), T('No single part adds more than 0.50', Math.max(...c) <= 0.5, `largest is ${signed(Math.max(...c))}`), T('All three parts are in use', c.every((v) => Math.abs(v) > 1e-9), `${c.filter((v) => Math.abs(v) > 1e-9).length} of 3`)]; } },
    { name: 'Challenge', task: 'Now one set of numbers must handle all five days, and every decision must be a clear one: at least 0.30 away from zero.', hint: 'Look at the two days that should stay off. Which weight pushes each of them up? Get the weights right first, then slide the bias.', tests: (s) => DAYS.map((d, k) => T(`${d[0]}: water ${d[3] ? 'on' : 'off'}, z ${d[3] ? '≥ 0.30' : '≤ −0.30'}`, d[3] ? zDay(s, k) > 0.2999 : zDay(s, k) < -0.2999, `z = ${f(zDay(s, k))}`)) },
    { name: 'Your call', task: 'No node pleases everyone. Decide what matters most to this gardener, then build for it.', picks: [
      { label: 'Never lose a plant', tests: (s) => [T('All three thirsty days get a strong yes, z ≥ 0.60', [0, 1, 2].every((k) => zDay(s, k) > 0.5999), `weakest ${f(Math.min(zDay(s, 0), zDay(s, 1), zDay(s, 2)))}`), T('At most one day is watered by mistake', [3, 4].filter((k) => fires(zDay(s, k))).length <= 1, `${[3, 4].filter((k) => fires(zDay(s, k))).length} by mistake`)], ask: 'Your node would rather waste water than lose a plant. In which town would that be the wrong choice, and what would you change in the numbers?' },
      { label: 'Never waste water', tests: (s) => [T('Both wet days get a strong no, z ≤ −0.60', [3, 4].every((k) => zDay(s, k) < -0.5999), `highest ${f(Math.max(zDay(s, 3), zDay(s, 4)))}`), T('The dry, hot day is still watered', zDay(s, 0) >= 0, `z = ${f(zDay(s, 0))}`), T('At least four days are right', rightDays(s) >= 4, `${rightDays(s)} of 5`)], ask: 'Your node saves water by being hard to convince. Which plant pays for that, and how would you explain it to its owner?' },
      { label: 'Keep it explainable', tests: (s) => [T('Only one weight is used', (s.w1 === 0) !== (s.w2 === 0), s.w1 && s.w2 ? 'both used' : 'one used'), T('At least four days are right', rightDays(s) >= 4, `${rightDays(s)} of 5`)], ask: 'Your node ignores one of its two sensors. Is a simpler rule that is sometimes wrong better than one nobody can explain? Argue both sides.' },
    ] },
  ],
  sum: (s) => `w ${f(s.w1, 1)}, ${f(s.w2, 1)}  b ${f(s.b, 1)}`,
  kind: (s) => (Math.abs(s.w1) > 1.5 * Math.abs(s.w2) ? 'leans on dryness' : Math.abs(s.w2) > 1.5 * Math.abs(s.w1) ? 'leans on heat' : 'weighs both'),
};

/* ---------- 2 · sigmoid: tune the doorbell ---------- */
const curve = (X, Y, lo, hi, fn) => { const a = []; for (let z = lo; z <= hi + 1e-6; z += 0.1) a.push([X(z), Y(fn(z))]); return a; };
const SOUNDS = [['traffic', -3, 0], ['rain', -1, 0], ['knock', 1.5, 1], ['shout', 4, 1]];
const bell = (s, z) => sig(s.g * (z - s.c)), nudge = (s, z) => bell(s, z + 0.5) - bell(s, z - 0.5);
const sigmoidBench = {
  init: { z: 1.5, g: 0.6, c: -1 },
  controls: [
    { type: 'range', id: 'z', label: 'Sound you are testing, z', help: 'How loud a sound is. You can also drag the ball. It only moves your viewpoint.', min: -6, max: 6, step: 0.1, d: 1 },
    { type: 'range', id: 'g', label: 'Steepness, g', help: 'How sharply the bell goes from “no” to “yes”.', min: 0.2, max: 4, step: 0.1, d: 1 },
    { type: 'range', id: 'c', label: 'Centre, c', help: 'The loudness at which the bell is exactly undecided. The curve crosses 0.5 there.', min: -4, max: 4, step: 0.1, d: 1 },
  ],
  drag: (s, id, x) => ({ ...s, z: snap(clamp(((x - 64) / 364) * 13 - 6.5, -6, 6), 0.1) }),
  draw(s) {
    // Each sound is a stem standing on the loudness axis. Its height is how strongly the bell answers.
    // The yellow band is what a nudge of the ball does to the output: thick on the slope, gone on the flat.
    const X = (z) => 64 + ((z + 6.5) / 13) * 364, Y = (a) => 232 - a * 176, fn = (z) => bell(s, z);
    const a = fn(s.z), lo = fn(s.z - 0.5), hi = fn(s.z + 0.5), da = nudge(s, s.z);
    let g = sheet(18, 10, 424, 284, 10) + rect(X(-6.5), Y(hi), X(s.z) - X(-6.5), Y(lo) - Y(hi), 'tk-nudge') + line(X(-6.5), Y(1), X(6.5), Y(1), 'tk-grid') + line(X(-6.5), Y(0.5), X(6.5), Y(0.5), 'tk-grid') + line(X(-6.5), Y(0), X(6.5), Y(0), 'tk-axis');
    g += [[1, '1'], [0.5, '0.5'], [0, '0']].map(([v, t]) => txt(X(-6.5) - 9, Y(v) + 4, t, 'tk-s', 'end')).join('') + txt(X(-6.5), 34, 'output a', 'tk-s', 'start');
    g += SOUNDS.map(([n, z, want]) => line(X(z), Y(0), X(z), Y(fn(z)), `tk-stem ${want ? 'pos' : 'neg'}`) + txt(X(z), 262, n, 'tk-m') + txt(X(z), 278, f(z, 1), 'tk-s')).join('') + txt(32, 278, 'loudness z', 'tk-s', 'start');
    g += path(curve(X, Y, -6.5, 6.5, fn), 'tk-curve');
    g += SOUNDS.filter(([, z]) => Math.abs(z - s.z) > 0.35).map(([, z, want]) => (want ? disc(X(z), Y(fn(z)), 5, 'tk-run pos') : rect(X(z) - 4.5, Y(fn(z)) - 4.5, 9, 9, 'tk-run neg', 1.5))).join('');
    g += ball('z', X(s.z), Y(a)) + names(428, 34, [[`a nudge moves a by ${f(da, 2)}`, (x, y) => rect(x - 5, y - 4.5, 10, 9, 'tk-held', 1)]]);
    return {
      stage: svg(304, `The bell’s curve, steepness ${f(s.g)}, centre ${f(s.c, 1)}. At loudness ${f(s.z, 1)} the output is ${f(a, 3)}.`, g) +
        table(['sound', 'loudness z', 'output a', 'nudge moves a by', 'should'], SOUNDS.map(([n, z, want]) => ({ cells: [n, f(z, 1), f(fn(z), 3), f(nudge(s, z), 3), want ? 'ring' : 'stay quiet'] }))),
      read: `At loudness ${f(s.z, 1)}, a = ${f(a, 3)}. Half a unit louder or quieter moves a by ${f(nudge(s, s.z), 3)} in total.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Move the bell’s most sensitive spot onto the knock, and make a nudge there really count.', tests: (s) => [T('The knock sits on the slope: a between 0.40 and 0.60', bell(s, 1.5) >= 0.4 && bell(s, 1.5) <= 0.6, `a = ${f(bell(s, 1.5), 3)}`), T('A nudge at the knock moves a by at least 0.24', nudge(s, 1.5) >= 0.24, f(nudge(s, 1.5), 3))] },
    { name: 'Challenge', task: 'Ring for a knock, ignore the rain, and never become so sure that learning stops.', hint: 'Steeper separates rain from knock better, but flattens both ends. Find the gentlest slope that still separates them.', tests: (s) => [T('Rain: a ≤ 0.10', bell(s, -1) <= 0.1, f(bell(s, -1), 3)), T('Knock: a ≥ 0.85', bell(s, 1.5) >= 0.85, f(bell(s, 1.5), 3)), T('A nudge at the knock still moves a by at least 0.17', nudge(s, 1.5) >= 0.17, f(nudge(s, 1.5), 3)), T('A shout is not maxed out: a ≤ 0.999', bell(s, 4) <= 0.999, f(bell(s, 4), 4))] },
    { name: 'Your call', task: 'Who is this bell for? Pick a household and tune it for them.', picks: [
      { label: 'A sleeping baby', tests: (s) => [T('Traffic and rain almost never ring: a ≤ 0.02', bell(s, -1) <= 0.02, f(bell(s, -1), 3)), T('A knock still gets through: a ≥ 0.50', bell(s, 1.5) >= 0.5, f(bell(s, 1.5), 3))], ask: 'Your bell protects sleep. Describe a real visitor it would now miss, and say whether the parents should accept that.' },
      { label: 'Someone hard of hearing', tests: (s) => [T('Even a soft knock (z = 0.5) rings: a ≥ 0.70', bell(s, 0.5) >= 0.7, f(bell(s, 0.5), 3)), T('Rain rings less than one time in three: a ≤ 0.33', bell(s, -1) <= 0.33, f(bell(s, -1), 3))], ask: 'Your bell rings easily. How many false alarms would make the owner stop trusting it, and how would you find out?' },
      { label: 'A bell that keeps learning', tests: (s) => SOUNDS.map(([n, z]) => T(`A nudge at the ${n} moves a by at least 0.05`, nudge(s, z) >= 0.05, f(nudge(s, z), 3))), ask: 'Your bell is never fully sure of anything. When is a model that stays unsure better than one that commits?' },
    ] },
  ],
  sum: (s) => `g ${f(s.g, 1)}  c ${f(s.c, 1)}`,
  kind: (s) => `${s.g < 1 ? 'gentle' : s.g < 2.2 ? 'medium' : 'steep'} slope, centre ${s.c < 0 ? 'low' : s.c < 1 ? 'middle' : 'high'}`,
};

/* ---------- 3 · the blindfolded learner ---------- */
const NODE3 = [
  ['Step', (z) => fires(z), () => 0],
  ['Sigmoid', sig, (z) => sig(z) * (1 - sig(z))],
  ['Ramp', (z) => clamp(0.5 + z / 6, 0, 1), (z) => (Math.abs(z) < 3 ? 1 / 6 : 0)],
];
const AIM = 0.7;
function walk(s, z0 = s.z, n = s.n) {
  const [, fn, sl] = NODE3[s.k], p = [z0];
  for (let i = 0, z = z0; i < n; i++) { z = clamp(z - s.eta * (fn(z) - AIM) * sl(z), -20, 20); p.push(z); }
  return p;
}
const near = (s, z, tol = 0.05) => Math.abs(NODE3[s.k][1](z) - AIM) <= tol + 1e-9;
const arrive = (s, z0, n = s.n) => { const p = walk(s, z0, n), i = p.findIndex((z, j) => p.slice(j).every((v) => near(s, v))); return { p, i, end: NODE3[s.k][1](p.at(-1)) }; };
const over = (s, z0) => Math.max(...walk(s, z0).map((z) => NODE3[s.k][1](z))) - AIM;
const stepBench = {
  init: { k: 0, z: -2, eta: 4, n: 20 },
  controls: [
    { type: 'pick', id: 'k', legend: 'Kind of node', help: 'The shape of the ground the learner walks on.', options: NODE3.map((n, i) => [i, n[0]]) },
    { type: 'range', id: 'eta', label: 'Step size, η', help: 'How far each felt slope makes the learner move.', min: 1, max: 60, step: 1, d: 0 },
    { type: 'range', id: 'n', label: 'Steps allowed', help: 'How many moves before time is up.', min: 5, max: 60, step: 5, d: 0 },
    { type: 'range', id: 'z', label: 'Starting place, z', help: 'Where you put the learner down. You can also drag the yellow ball.', min: -6, max: 6, step: 0.5, d: 1 },
  ],
  drag: (s, id, x) => ({ ...s, z: snap(clamp(((x - 58) / 208) * 14 - 7, -6, 6), 0.5) }),
  draw(s) {
    // Two views side by side share one height axis, so the aim runs straight through both.
    const [name, fn] = NODE3[s.k], X = (z) => 58 + ((clamp(z, -7, 7) + 7) / 14) * 208, Y = (a) => 232 - a * 180, E = (i) => 312 + (i / s.n) * 108;
    const r = arrive(s, s.z), p = r.p, end = p.at(-1), last = [X(s.z), Y(fn(s.z))], beads = [];
    p.slice(1, -1).forEach((z) => { const q = [X(z), Y(fn(z))]; if ([[...last, 17], [X(end), Y(fn(end)), 9], ...beads].every(([x, y, gap = 8]) => Math.hypot(x - q[0], y - q[1]) > gap)) beads.push(q); });
    const pts = s.k === 0 ? [[X(-7), Y(0)], [X(0), Y(0)], [X(0), Y(1)], [X(7), Y(1)]] : curve(X, Y, -7, 7, fn);
    let g = sheet(18, 10, 424, 282, 10);
    for (const [u, v] of [[58, 266], [304, 428]]) g += rect(u, Y(AIM + 0.05), v - u, Y(AIM - 0.05) - Y(AIM + 0.05), 'tk-nudge') + line(u, Y(1), v, Y(1), 'tk-grid') + line(u, Y(0), v, Y(0), 'tk-axis');
    g += [[1, '1'], [AIM, '0.7'], [0, '0']].map(([v, t]) => txt(49, Y(v) + 4.5, t, 'tk-s', 'end')).join('') + txt(285, Y(AIM) + 4.5, 'aim', 'tk-s');
    g += txt(32, 34, `${name}: output a`, 'tk-m', 'start') + txt(304, 34, 'a, step by step', 'tk-m', 'start');
    g += [-6, -3, 0, 3, 6].map((v) => txt(X(v), 258, f(v, 0), 'tk-s')).join('') + txt(266, 278, 'input z', 'tk-s', 'end') + txt(E(0), 258, '0', 'tk-s') + txt(E(s.n), 258, s.n, 'tk-s') + txt(428, 278, 'steps', 'tk-s', 'end');
    g += path(pts, 'tk-curve') + ball('z', ...last) + beads.map(([x, y]) => disc(x, y, 3.2, 'tk-bead')).join('') + disc(X(end), Y(fn(end)), 5.5, 'tk-stop');
    g += path(p.map((z, i) => [E(i), Y(fn(z))]), 'tk-trace') + disc(E(0), Y(fn(s.z)), 5.5, 'tk-grip') + disc(E(s.n), Y(fn(end)), 5.5, 'tk-stop');
    return {
      stage: svg(300, `${name} node. A learner starts at z = ${f(s.z, 1)} and ends at z = ${f(end, 1)} with output ${f(r.end, 2)} after ${s.n} steps. The aim is an output of 0.70.`, g) + marks(['k-hold', 'where it starts'], ['k-bead', 'a step on the way'], ['k-stop', 'where it ends']),
      read: s.k === 0 || Math.abs(end - s.z) < 1e-9 ? `The ground is flat under z = ${f(s.z, 1)}, so the learner feels nothing and never moves. Output stays at ${f(r.end, 2)}.` : `From z = ${f(s.z, 1)} the learner ends at a = ${f(r.end, 2)} after ${s.n} steps${r.i >= 0 ? `, and has settled by step ${r.i}.` : ' and has not settled.'}`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Put the learner down at z = −2 and get it to settle on the aim. Work out which node makes that impossible.', tests: (s) => { const r = arrive(s, -2); return [T('From z = −2, the output settles within 0.05 of 0.70', r.i >= 0, `a = ${f(r.end, 2)}`), T('It settles in 20 steps or fewer', r.i >= 0 && r.i <= 20, r.i >= 0 ? `step ${r.i}` : 'never')]; } },
    { name: 'Challenge', task: 'One node, one step size, three very different starting places. All three learners must settle within 30 steps.', hint: 'A start on flat ground needs big steps. A start on steep ground overshoots with big steps. Which node has no completely flat ground?', tests: (s) => [-5, -1, 4].map((z) => { const r = arrive(s, z, 30); return T(`Start at z = ${f(z, 0)}: settled by step 30`, r.i >= 0, r.i >= 0 ? `step ${r.i}` : `a = ${f(r.end, 2)}`); }) },
    { name: 'Your call', task: 'What makes a good learner? Pick a quality and set the learner up to show it.', picks: [
      { label: 'Quick', tests: (s) => [-1, -2].map((z) => { const r = arrive(s, z); return T(`From z = ${f(z, 0)}, settled by step 2`, r.i >= 0 && r.i <= 2, r.i >= 0 ? `step ${r.i}` : 'never'); }), ask: 'Your learner is quick from two places. Try it from z = 4, then say what could go wrong if you only ever showed people its best runs.' },
      { label: 'Careful', tests: (s) => [T('From −1, −2 and −3 it never overshoots by more than 0.02', [-1, -2, -3].every((z) => over(s, z) <= 0.02), `worst ${signed(Math.max(...[-1, -2, -3].map((z) => over(s, z))))}`), T('From −1, −2 and −3 it settles', [-1, -2, -3].every((z) => arrive(s, z).i >= 0), `${[-1, -2, -3].filter((z) => arrive(s, z).i >= 0).length} of 3`)], ask: 'Your learner never overshoots, but it takes its time. Name a situation where slow and safe is right, and one where it is not.' },
      { label: 'Hard to defeat', tests: (s) => [-6, 6].map((z) => { const r = arrive(s, z); return T(`From z = ${f(z, 0)}, far out on the flat, it settles`, r.i >= 0, `a = ${f(r.end, 2)}`); }), ask: 'Your learner escapes even terrible starts. What did you have to give up to get that, and would a better start be a cheaper fix?' },
    ] },
  ],
  sum: (s) => `${NODE3[s.k][0]}  η ${s.eta}  ${s.n} steps`,
  kind: (s) => `${NODE3[s.k][0]}, ${s.eta < 12 ? 'small' : s.eta < 30 ? 'medium' : 'large'} steps`,
};

/* ---------- one drawing style for the four-point planes of questions 4, 5, 6 and 10 ---------- */
const marks = (...items) => `<p class="tk-key">${items.map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join('')}</p>`;
// The plane inside its sheet: a frame, two gridlines and the side where the node fires.
const field = (p, w) => {
  const h = w ? half(p, w).out : [], foot = p.oy + p.size + 26;
  let g = h.length > 2 ? path([...toPx(p, h), toPx(p, h)[0]], 'tk-on') : '';
  g += [0, 1].map((v) => line(p.X(v), p.oy, p.X(v), p.oy + p.size, 'tk-grid') + line(p.ox, p.Y(v), p.ox + p.size, p.Y(v), 'tk-grid') + txt(p.X(v), foot, v, 'tk-s') + txt(p.ox - 18, p.Y(v) + 4.5, v, 'tk-s', 'end')).join('');
  return g + rect(p.ox, p.oy, p.size, p.size, 'tk-frame') + txt(p.ox + p.size, foot, 'x₁', 'tk-ax', 'end') + txt(p.ox - 18, p.oy + 10, 'x₂', 'tk-ax', 'end');
};
// Where a line crosses the frame, in pixels. The second end is the one the turning handle holds.
const ends = (p, w) => { const c = toPx(p, half(p, w).cut), u = ([x, y]) => -w[1] * x - w[0] * y; return c.length === 2 && Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1]) > 2 ? c.sort((a, b) => u(a) - u(b)) : null; };
const edge = (p, w, c = 'tk-edge') => { const e = ends(p, w); return e ? path(e, c) : ''; };
const clear = (q, taken, r) => taken.every(([x, y, t]) => Math.hypot(x - q[0], y - q[1]) >= r + t);
// The free place on the line nearest to where a handle would like to sit (0 = first end, 1 = second end).
const slot = ([a, b], want, taken, r = 12) => {
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (d) => [a[0] + ((b[0] - a[0]) * d) / n, a[1] + ((b[1] - a[1]) * d) / n];
  for (let d = 0; d <= n; d += 1) for (const t of [want * n - d, want * n + d]) if (t >= 0 && t <= n && clear(at(t), taken, r)) return at(t);
  return null;
};
const meet = (a, b) => { const d = a[0] * b[1] - a[1] * b[0]; return Math.abs(d) < 1e-6 ? null : [(a[1] * b[2] - b[1] * a[2]) / d, (b[0] * a[2] - a[0] * b[2]) / d]; };
// Handles for one or more lines: turn at the end of the line, slide near its middle, never on a point or on each other.
const grips = (p, ws, pr, room = 14) => {
  const pts = PTS.map(([x, y]) => [p.X(x), p.Y(y), pr + 3]), held = [], e = ws.map((w) => ends(p, w)), m = [p.ox + p.size / 2, p.oy + p.size / 2];
  const rim = (w) => { // a line that has left the plane waits at the nearest edge
    const d = w[0] * 0.5 + w[1] * 0.5 + w[2], q = [m[0] - w[0] * d * p.k, m[1] + w[1] * d * p.k], all = [];
    for (let t = 0; t <= p.size; t += 2) all.push([p.ox + t, p.oy], [p.ox + t, p.oy + p.size], [p.ox, p.oy + t], [p.ox + p.size, p.oy + t]);
    const far = (a) => Math.hypot(a[0] - q[0], a[1] - q[1]);
    return all.sort((a, b) => far(a) - far(b)).find((a) => clear(a, held, 12));
  };
  const take = (q) => { if (q) held.push([...q, room]); return q; };
  const turn = e.map((c) => (c && Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1]) > (ws.length > 1 ? 44 : 30) ? take(slot(c, 1, [...pts, ...held])) : null));
  const cross = (e[0] && e[1] && meet(ws[0], ws[1])) || [], spot = cross.length ? [[p.X(cross[0]), p.Y(cross[1]), 14]] : [];
  const slide = e.map((c, i) => take(c ? slot(c, 0.5, [...pts, ...held, ...spot]) ?? slot(c, 0, held) ?? c[0] : rim(ws[i])));
  return { e, turn, slide, held };
};
const knobs = (g, i, ids) => (g.turn[i] ? handle(ids[1], ...g.turn[i], '↻') : '') + handle(ids[0], ...g.slide[i], '✥');
// Turning keeps the line's distance from the middle of the plane and brings its end under the pointer.
const pull = (p, deg, c, part, x, y, step, from) => {
  if (part === 'shift') return dragLine(p, deg, c, part, x, y, step, from);
  const q = p.inv(x, y), w = tiltShift(from.deg, from.c), d = from.c - (w[0] + w[1]) / 2, u = q[0] - 0.5, v = q[1] - 0.5, e = ends(p, w);
  const end = e ? p.inv(...e[1]) : [0.5 - w[1], 0.5 + w[0]], side = (end[0] - 0.5) * -w[1] + (end[1] - 0.5) * w[0] < 0 ? -1 : 1;
  const along = side * Math.sqrt(Math.max(0, u * u + v * v - d * d));
  let a = ((Math.atan2(v, u) - Math.atan2(along, d)) * 180) / Math.PI;
  a = snap(a <= -180 ? a + 360 : a > 180 ? a - 360 : a, step);
  if (a === -180) a = 180;
  const t = tiltShift(a, 0);
  return { deg: a, c: snap(clamp(d + (t[0] + t[1]) / 2, -1.5, 2), 0.05) };
};
// The quiet column beside a plane: a hero number with its name, or the three numbers that make a line.
const COL = [338, 428];
const hero = (y, v, a, b = '') => txt(COL[0], y, v, 'tk-big', 'start') + txt(COL[0], y + 20, a, 'tk-s', 'start') + txt(COL[0], y + 36, b, 'tk-s', 'start');
const recipe = (y, name, c, w, d) => line(COL[0], y - 4.5, COL[0] + 18, y - 4.5, c) + txt(COL[0] + 25, y, name, 'tk-s', 'start') + ['w₁', 'w₂', 'b'].map((t, i) => txt(COL[0], y + 23 + i * 20, t, 'tk-s', 'start') + txt(COL[1], y + 23 + i * 20, f(w[i], d), 'tk-m', 'end')).join('');
const SHEET = sheet(18, 10, 424, 322, 10);

/* ---------- 4 · AND with noisy sensors: a two-hand safety switch ---------- */
const P4 = plane(60, 30, 258, -0.6, 1.6);
const CLOUD = (() => { const r = rng(77); return PTS.map(() => Array.from({ length: 24 }, () => [gauss(r), gauss(r)])); })();
const ENV = [['New sensors', 0.1, 0.1], ['Worn left sensor', 0.3, 0.08], ['Worn right sensor', 0.08, 0.3]];
const andInfo = (s) => {
  const w = tiltShift(s.deg, s.c), d = PTS.map(([x, y]) => w[0] * x + w[1] * y + w[2]), ok = d.map((z, i) => fires(z) === (i === 3 ? 1 : 0));
  return { w, ok, right: ok.filter(Boolean).length, margin: ok.every(Boolean) ? Math.min(...d.map(Math.abs)) : 0 };
};
// false starts (fires when it should not) and refusals (silent when both hands are on)
const errs = (s, e) => { const w = tiltShift(s.deg, s.c); let start = 0, refuse = 0; CLOUD.forEach((cl, k) => cl.forEach(([a, b]) => { const v = fires(w[0] * (PTS[k][0] + a * ENV[e][1]) + w[1] * (PTS[k][1] + b * ENV[e][2]) + w[2]); if (k === 3) refuse += 1 - v; else start += v; })); return { start, refuse, n: start + refuse }; };
const errAll = (s) => ENV.map((_, e) => errs(s, e)), tot = (s, k) => errAll(s).reduce((t, e) => t + e[k], 0);
const andBench = {
  init: { deg: 0, c: 0.2, e: 0 },
  controls: [
    { type: 'pick', id: 'e', legend: 'Show the machine with', help: 'Switches the picture between healthy and worn sensors. Your line stays where it is.', options: ENV.map((v, i) => [i, v[0]]) },
    { type: 'range', id: 'deg', label: 'Turn the line', help: 'Which sensor the decision listens to more. You can also drag ↻.', min: -180, max: 180, step: 5, d: 0, unit: '°' },
    { type: 'range', id: 'c', label: 'Slide the line', help: 'How much evidence it wants before it starts. You can also drag ✥.', min: -1.5, max: 2, step: 0.05, d: 2 },
  ],
  drag: (s, id, x, y, from) => ({ ...s, ...pull(P4, s.deg, s.c, id, x, y, 5, from) }),
  draw(s) {
    const i = andInfo(s), [, sx, sy] = ENV[s.e], m = errs(s, s.e);
    let g = SHEET + field(P4, i.w), miss = '';
    CLOUD.forEach((cl, k) => cl.forEach(([a, b]) => {
      const x = PTS[k][0] + a * sx, y = PTS[k][1] + b * sy, bad = fires(i.w[0] * x + i.w[1] * y + i.w[2]) !== (k === 3 ? 1 : 0);
      const px = P4.X(x), py = P4.Y(y);
      if (x < P4.lo || x > P4.hi || y < P4.lo || y > P4.hi) return;
      if (bad) miss += `<path class="tk-miss" d="M${n1(px - 2.8)} ${n1(py - 2.8)}l5.6 5.6m0-5.6l-5.6 5.6"/>`;
      else g += k === 3 ? disc(px, py, 2.4, 'tk-speck a') : rect(px - 2.1, py - 2.1, 4.2, 4.2, 'tk-speck');
    }));
    g += edge(P4, i.w) + miss + PTS.map(([x, y], k) => point(P4.X(x), P4.Y(y), k === 3 ? 1 : 0, i.ok[k], 13)).join('');
    g += knobs(grips(P4, [i.w], 13), 0, ['shift', 'tilt']) + hero(50, `${i.right}/4`, 'perfect', 'inputs ok') + hero(146, m.start, 'false', 'starts') + hero(242, m.refuse, 'wrong', 'refusals');
    return {
      stage: svg(342, `Left and right hand sensors with your line. ${i.right} of 4 perfect inputs right. With ${ENV[s.e][0].toLowerCase()}: ${m.start} false starts of 72, ${m.refuse} refusals of 24.`, g) +
        marks(['k1', 'should start'], ['k0', 'should stay off'], ['k-dust', 'real readings'], ['k-miss', 'gone wrong'], ['k-on', 'starts here']) +
        table(['sensors', 'false starts of 72', 'refusals of 24'], errAll(s).map((e, k) => ({ cells: [ENV[k][0].toLowerCase(), e.start, e.refuse], cls: k === s.e ? 'now' : '', act: `e-${k}` }))),
      read: `The machine starts when ${f(i.w[0])}x₁ ${signed(i.w[1])}x₂ ${signed(i.w[2])} ≥ 0. ${i.margin ? `The nearest perfect input is ${f(i.margin)} from your line.` : `${4 - i.right} perfect input${i.right === 3 ? ' is' : 's are'} on the wrong side.`}`,
    };
  },
  act: (s, id) => ({ ...s, e: Number(id.split('-')[1]) }),
  levels: [
    { name: 'Warm-up', task: 'Draw a line that starts the machine only when both hands are on, with room to spare.', tests: (s) => { const i = andInfo(s); return [T('All four perfect inputs are decided correctly', i.right === 4, `${i.right} of 4`), T('The nearest one is at least 0.25 from the line', i.margin >= 0.25, i.margin ? f(i.margin) : 'no gap yet'), T('With new sensors, at most 2 of 96 readings go wrong', errs(s, 0).n <= 2, `${errs(s, 0).n} wrong`)]; } },
    { name: 'Challenge', task: 'The sensors wear out and nobody will come back to adjust your line. Keep mistakes low in all three conditions at once.', hint: 'If the left sensor is unreliable, which way should the line lean? Then ask what that does when it is the right one that wears out.', tests: (s) => ENV.map((v, e) => T(`${v[0]}: at most ${[1, 7, 9][e]} of 96 wrong`, errs(s, e).n <= [1, 7, 9][e], `${errs(s, e).n} wrong`)) },
    { name: 'Your call', task: 'A false start can injure someone. A refusal stops the factory. Decide which mistake this machine should prefer.', picks: [
      { label: 'Protect the hands', tests: (s) => [T('At most 2 false starts across all three conditions', tot(s, 'start') <= 2, `${tot(s, 'start')}`), T('It still starts at least half the time it should', tot(s, 'refuse') <= 36, `${72 - tot(s, 'refuse')} of 72`)], ask: 'Your machine refuses honest workers so that it almost never hurts one. Workers may now try to cheat the switch. Is your line still the safe choice?' },
      { label: 'Keep production running', tests: (s) => [T('At most 2 refusals across all three conditions', tot(s, 'refuse') <= 2, `${tot(s, 'refuse')}`), T('At most 40 false starts of 216', tot(s, 'start') <= 40, `${tot(s, 'start')}`)], ask: 'Your line lets some false starts through. Who should be allowed to decide that this is acceptable? What would you show them first?' },
      { label: 'Treat both the same', tests: (s) => { const a = tot(s, 'start') / 216, b = tot(s, 'refuse') / 72; return [T('False starts and refusals happen equally often (within 2 points)', Math.abs(a - b) <= 0.02, `${pct(a * 100)} and ${pct(b * 100)}`), T('Both stay under 12%', a < 0.12 && b < 0.12, `worst ${pct(Math.max(a, b) * 100)}`)]; }, ask: 'You made both mistakes equally common. Is that the same as treating them as equally bad? Use the factory to explain.' },
    ] },
  ],
  sum: (s) => `${s.deg}°  slide ${f(s.c)}  ${errAll(s).map((e) => e.n).join('/')} wrong`,
  kind: (s) => `${Math.abs(s.deg - 45) <= 10 ? 'even-handed' : s.deg < 45 ? 'listens to the left' : 'listens to the right'}, ${s.c >= 1.1 ? 'cautious' : 'eager'}`,
};

/* ---------- 5 · the cheap chip ---------- */
const ORI = [0.7, 1.1, -1.3], zOf = (w, [x, y]) => w[0] * x + w[1] * y + w[2];
const grid = (n) => Array.from({ length: n * n }, (_, i) => [(i % n) / (n - 1), Math.floor(i / n) / (n - 1)]);
const G25 = grid(5), G81 = grid(9), agree = (s, pts) => pts.filter((q) => fires(zOf(ORI, q)) === fires(zOf([s.w1, s.w2, s.b], q))).length;
const P5 = plane(60, 30, 258, -0.2, 1.2);
const copyBench = {
  init: { w1: 1, w2: -1, b: 1 },
  controls: [['w1', 'Chip w₁', 'Whole numbers only. The chip cannot store 0.7.'], ['w2', 'Chip w₂', 'The second weight, also a whole number.'], ['b', 'Chip b', 'The bias, also a whole number.']].map(([id, label, help]) => ({ type: 'range', id, label, help, min: -15, max: 15, step: 1, d: 0 })),
  draw(s) {
    // The points show what the original decides, so one plane is enough to compare both nodes.
    const c = [s.w1, s.w2, s.b], n = agree(s, G25), k4 = agree(s, PTS);
    const dots = G25.map((q) => {
      const v = fires(zOf(ORI, q)), ok = v === fires(zOf(c, q)), x = P5.X(q[0]), y = P5.Y(q[1]);
      if (q.every((t) => t === 0 || t === 1)) return point(x, y, v, ok, 13);
      return (v ? disc(x, y, 7, 'tk-one') : rect(x - 6.5, y - 6.5, 13, 13, 'tk-zero', 2.5)) + (ok ? '' : `<path class="tk-miss" d="M${n1(x - 3)} ${n1(y - 3)}l6 6m0-6l-6 6"/>`);
    }).join('');
    const g = SHEET + field(P5, c) + edge(P5, ORI, 'tk-was') + edge(P5, c) + dots + recipe(40, 'chip', 'tk-edge', c, 0) + recipe(142, 'original', 'tk-was', ORI, 1) + hero(246, `${n}/25`, 'test points', 'agree');
    return {
      stage: svg(342, `The chip’s line over the original’s. They agree on ${n} of 25 test points and ${k4} of 4 corners.`, g) +
        marks(['k1', 'original fires'], ['k0', 'original stays silent'], ['k-miss', 'chip disagrees'], ['k-on', 'chip fires here']) +
        chips([['corners that agree', `${k4} of 4`, k4 === 4 ? 'ok' : ''], ['size |w₁|+|w₂|+|b|', String(c.reduce((t, v) => t + Math.abs(v), 0))]]),
      read: `The chip agrees with the original on ${n} of 25 test points. The dashed line is the original’s boundary.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Find whole numbers that make the same decision as the original on all four corners.', tests: (s) => PTS.map((q) => { const a = fires(zOf(ORI, q)), b = fires(zOf([s.w1, s.w2, s.b], q)); return T(`Input (${q}) → ${a}`, a === b, `chip says ${b}`); }) },
    { name: 'Challenge', task: 'The chip will also meet inputs between the corners. Match the original on all 25 test points.', hint: 'Multiplying all three numbers by the same positive amount changes no decision. Which amount turns 0.7, 1.1 and −1.3 into nearly whole numbers?', tests: (s) => [T('All four corners agree', agree(s, PTS) === 4, `${agree(s, PTS)} of 4`), T('All 25 test points agree', agree(s, G25) === 25, `${agree(s, G25)} of 25`), T('On a secret set of 81 points, at least 79 agree', agree(s, G81) >= 79, `${agree(s, G81)} of 81`)] },
    { name: 'Your call', task: 'What should “the same node” mean for your customer? Pick a meaning and build that chip.', picks: [
      { label: 'Smallest and cheapest', tests: (s) => [T('Size |w₁| + |w₂| + |b| is 6 or less', Math.abs(s.w1) + Math.abs(s.w2) + Math.abs(s.b) <= 6, String(Math.abs(s.w1) + Math.abs(s.w2) + Math.abs(s.b))), T('All four corners agree', agree(s, PTS) === 4, `${agree(s, PTS)} of 4`)], ask: 'Your chip is tiny and agrees on the corners, but not everywhere. Write the warning label that should be printed on its box.' },
      { label: 'Exactly equal', tests: (s) => [T('At least 80 of the 81 secret points agree', agree(s, G81) >= 80, `${agree(s, G81)} of 81`)], ask: 'You matched every point you could test. Have you proved that the two nodes are the same? What would count as proof?' },
      { label: 'The perfect opposite', tests: (s) => [T('Every one of the 25 test points is reversed', agree(s, G25) === 0, `${25 - agree(s, G25)} of 25 reversed`)], ask: 'Your chip is always wrong in the same way. Does it contain less information than the original, or exactly as much? Explain.' },
    ] },
  ],
  sum: (s) => `(${f(s.w1, 0)}, ${f(s.w2, 0)}, ${f(s.b, 0)})  ${agree(s, G25)}/25`,
  kind: (s) => { const m = Math.max(Math.abs(s.w1), Math.abs(s.w2), Math.abs(s.b)); return `${m <= 3 ? 'small' : m <= 9 ? 'medium' : 'large'} numbers`; },
};

/* ---------- 6 · the perceptron teacher ---------- */
const OR = [0, 1, 1, 1], r6 = (v) => Number(v.toFixed(6));
const pz = (w, k) => w[0] * PTS[k][0] + w[1] * PTS[k][1] + w[2];
const pRight = (w, tg = OR) => PTS.filter((_, k) => fires(pz(w, k)) === tg[k]).length;
const P6 = plane(60, 30, 258, -0.6, 1.6);
const learnBench = {
  fresh: true, // a new position means a new pupil
  init: { eta: 0.1, w: [0.2, 0.4, -0.5], hist: [], log: [], broke: 0, last: '' },
  controls: [
    { type: 'range', id: 'eta', label: 'Learning rate η', help: 'How big each correction is. You may change it between lessons.', min: 0.1, max: 1, step: 0.1, d: 1 },
    { type: 'buttons', legend: 'Give the node one lesson', help: 'Shows it that example and the right answer. It only changes if it was wrong. You can also tap a point.', items: PTS.map((q, k) => [`train-${k}`, `Show (${q})`]) },
  ],
  act(s, id, { L, P }) {
    const k = Number(id.split('-')[1]), t = L === 2 && P === 0 && k === 3 ? 0 : OR[k], y = fires(pz(s.w, k)), e = t - y, log = [...s.log, k];
    if (!e) return { ...s, log, last: `Lesson ${log.length}: (${PTS[k]}) was already answered as taught, so nothing moved.` };
    const w = [s.w[0] + s.eta * e * PTS[k][0], s.w[1] + s.eta * e * PTS[k][1], s.w[2] + s.eta * e].map(r6);
    const ok = (v) => PTS.map((_, j) => fires(pz(v, j)) === OR[j]), was = ok(s.w), now = ok(w), lost = was.findIndex((v, i) => v && !now[i] && i !== k);
    return { ...s, w, log, hist: [...s.hist, s.w].slice(-12), broke: s.broke + (lost >= 0 ? 1 : 0), last: `Lesson ${log.length}: (${PTS[k]}) was wrong by ${signed(e, 0)}. Its z went from ${f(pz(s.w, k))} to ${f(pz(w, k))}.${lost >= 0 ? ` But (${PTS[lost]}) was right before and is now wrong.` : ''}` };
  },
  draw(s, { L, P }) {
    const tg = L === 2 && P === 0 ? [0, 1, 1, 0] : OR, n = pRight(s.w, tg);
    const was = s.hist.at(-1);
    let g = SHEET + field(P6, s.w) + (was ? edge(P6, was, 'tk-was') : '') + edge(P6, s.w);
    PTS.forEach((q, k) => { g += `<g data-act="train-${k}" class="tk-click">${disc(P6.X(q[0]), P6.Y(q[1]), 34, 'tk-hit')}${point(P6.X(q[0]), P6.Y(q[1]), tg[k], fires(pz(s.w, k)) === tg[k], 13)}</g>`; });
    g += recipe(40, 'now', 'tk-edge', s.w, 1) + (was ? recipe(142, 'before', 'tk-was', was, 1) : '') + hero(246, `${n}/4`, 'points', 'right');
    return {
      stage: svg(342, `A node being taught. ${n} of 4 points right after ${s.log.length} lessons. w₁ ${f(s.w[0], 1)}, w₂ ${f(s.w[1], 1)}, b ${f(s.w[2], 1)}.`, g) +
        marks(['k1', 'should fire'], ['k0', 'should stay silent'], ['kx', 'wrong right now'], ['k-on', 'node fires here']) +
        `<p class="tk-log"><span>Lessons so far: ${s.log.length}</span>${s.log.length ? s.log.slice(-14).map((k) => `<b>(${PTS[k]})</b>`).join('') : ''}</p>`,
      read: s.last || `No lessons yet. ${4 - n} points start out wrong. Plan an order before you begin, because every lesson counts.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Teach the node OR: fire when at least one input is 1.', tests: (s) => [T('All four points are right', pRight(s.w) === 4, `${pRight(s.w)} of 4`), T('In 12 lessons or fewer', s.log.length <= 12, `${s.log.length} lessons`)] },
    { name: 'Challenge', start: { w: [-0.8, 0.2, 0.4] }, task: 'A careless teacher has confused this node: only one answer is right. Repair it in three lessons, without ever breaking something it knows.', hint: 'You may change the learning rate between lessons. Two of the wrong points also move the bias up. Which one needs the bias to come down, and when should you show it?', tests: (s) => [T('All four points are right', pRight(s.w) === 4, `${pRight(s.w)} of 4`), T('In 3 lessons or fewer', s.log.length <= 3, `${s.log.length} lessons`), T('No lesson broke a point that was right', s.broke === 0, `${s.broke} broken`)] },
    { name: 'Your call', task: 'A second teacher now insists that (1,1) should be 0. You cannot both be right. Decide how this node is brought up.', picks: [
      { label: 'Believe the new teacher', tests: (s) => [T('(1,1) now stays silent', !fires(pz(s.w, 3)), `z = ${f(pz(s.w, 3))}`), T('At least three of the four answers are as taught', pRight(s.w, [0, 1, 1, 0]) >= 3, `${pRight(s.w, [0, 1, 1, 0])} of 4`)], ask: 'You could not get all four. Which answer did you sacrifice, and is the node failing or is the lesson impossible for one straight line?' },
      { label: 'Overrule them', tests: (s) => [T('All four OR answers are right', pRight(s.w) === 4, `${pRight(s.w)} of 4`), T('(1,1) is beyond doubt: z ≥ 1.0', pz(s.w, 3) >= 1, `z = ${f(pz(s.w, 3))}`)], ask: 'You trusted the first teacher. Real data sets contain wrong labels too. How would you find out which teacher to trust?' },
      { label: 'Leave it out', tests: (s) => [T('(1,1) was never shown', !s.log.includes(3), `shown ${s.log.filter((k) => k === 3).length} times`), T('The other three points are right', [0, 1, 2].every((k) => fires(pz(s.w, k)) === OR[k]), `${[0, 1, 2].filter((k) => fires(pz(s.w, k)) === OR[k]).length} of 3`)], ask: 'You never taught (1,1), yet the node still has an opinion about it. Where did that opinion come from, and should anyone rely on it?' },
    ] },
  ],
  sum: (s) => `${s.log.length} lesson${s.log.length === 1 ? '' : 's'}  w ${s.w.map((v) => f(v, 1)).join(', ')}`,
  kind: (s) => `first lesson (${s.log.length ? PTS[s.log[0]] : 'none'}), ${s.broke ? 'broke something' : 'broke nothing'}`,
};

/* ---------- 7 · two switches, one lamp ---------- */
const XOR = [0, 1, 1, 0];
const wired = (s, [a, b], d = [0, 0, 0]) => { const h1 = fires(s.s1 * (a + b) + s.b1 + d[0]), h2 = fires(s.s2 * (a + b) + s.b2 + d[1]); return { a, b, h1, h2, y: fires(s.s3 * (h1 + h2) + s.b3 + d[2]) }; };
const lamp = (s, d) => PTS.map((q) => wired(s, q, d).y).join('');
const DRIFT = [0, 1, 2].flatMap((i) => [-0.25, 0.25].map((v) => [0, 1, 2].map((j) => (i === j ? v : 0))));
const sturdy = (s, code) => DRIFT.filter((d) => lamp(s, d) === code).length;
const score7 = (s, code) => [...lamp(s)].filter((v, k) => v === code[k]).length;
const GATES = { '0110': 'XOR', '0001': 'AND', '0111': 'OR', 1110: 'NAND', 1000: 'NOR', '0000': 'always off', 1111: 'always on', 1001: 'XNOR' };
const ORIG7 = { s1: 1, b1: -0.5, s2: -1, b2: 1.5, s3: 1, b3: -1.5 };
const night = (h, label, body) => {
  const r = rng(6937); let d = '';
  for (let i = 1; i < 9; i++) { const y = 10 + i * (h / 9); let x = i % 2 ? -34 : 448 + r() * 8; for (let k = 0; k < 3; k++) { const w = i % 2 ? 6 + r() * 8 : 8 + r() * 22; d += `M${n1(x)} ${n1(y)}h${n1(w)}`; x += w + 7; } }
  const spark = (x, y, r) => `<path class="tk-spark" d="M${x} ${y - r}v${r * 0.6}M${x} ${y + r * 0.4}v${r * 0.6}M${x - r} ${y}h${r * 0.6}M${x + r * 0.4} ${y}h${r * 0.6}"/>`;
  return `<svg class="tk-svg" viewBox="0 0 460 ${h}" role="img" aria-label="${label}" focusable="false">${disc(276, h / 2, n1(h * 0.49), 'tk-disc')}<path class="tk-dashes" d="${d}"/>${spark(4, 70, 7)}${spark(462, 161, 7)}${spark(458, 6, 6)}${body}</svg>`;
};
const surgeryBench = {
  init: { q: 3, s1: 1, b1: -1.5, s2: -1, b2: 1.5, s3: 1, b3: -0.5 },
  controls: [
    { type: 'pick', id: 'q', legend: 'Set the two switches', help: 'Chooses which switch positions you watch. It changes no wiring. You can also click the switches in the drawing.', options: PTS.map((q, k) => [k, `(${q})`]) },
    ...[['1', 'h₁'], ['2', 'h₂'], ['3', 'Lamp']].flatMap(([i, n]) => [
      { type: 'pick', id: 's' + i, legend: `${n}: what its inputs do`, name: 'Inputs of h₁, h₂ and the lamp', help: i === '1' ? 'For each node: do its inputs push it on (+1) or hold it back (−1)? You can also click the +1 and −1 labels in the drawing.' : '', options: [[1, 'push on (+1)'], [-1, 'hold back (−1)']], row: true },
      { type: 'range', id: 'b' + i, label: `${n}: bias`, name: 'Bias of h₁, h₂ and the lamp', help: i === '1' ? 'For each node: how ready it is to switch on by itself.' : '', min: -2.5, max: 2.5, step: 0.25, d: 2 },
    ]),
  ],
  act(s, id) { const [what, i] = id.split('-'); return what === 'q' ? { ...s, q: Number(i) } : what === 'flip' ? { ...s, q: s.q ^ Number(i) } : { ...s, ['s' + i]: -s['s' + i] }; },
  draw(s, { L, P }) {
    const r = wired(s, PTS[s.q]), code = L === 2 && P !== null ? ['0001', '0111', '1000'][P] : '0110';
    // The one drawing that keeps its night sky: switches, two chips and a lamp, joined by wires that carry moving signals.
    const wire = (x1, y1, x2, y2, on, neg) => { const m = (x1 + x2) / 2, d = `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`; return `<path class="tk-cable" d="${d}"/>${on ? `<path class="tk-live ${neg ? 'neg' : ''}" d="${d}"/>` : ''}`; };
    const tap = (id, x, y, w, h, part) => `<g class="tk-tap" data-act="${id}">${part}${rect(x - w / 2, y - h / 2, w, h, 'tk-hit', 12)}</g>`;
    const box = (x, y, w, h) => rect(x + 4, y + 5, w, h, 'tk-shade', 8) + sheet(x, y, w, h);
    const c = 398, y = 124;
    let g = r.y ? disc(c, y, 56, 'tk-glow') : '';
    const sw = (bit, y, v, nm) => tap(`flip-${bit}`, 54, y, 68, 60, box(20, y - 30, 68, 60) + rect(30, y - 4, 48, 24, `tk-switch ${v ? 'on' : ''}`, 12) + disc(v ? 66 : 42, y + 8, 9, 'tk-knob') + txt(30, y - 11, nm, 'tk-m', 'start') + txt(78, y - 11, v, 'tk-m', 'end'));
    const chip = (y, v, nm, b) => { let p = ''; for (let i = 0; i < 4; i++) p += `M${206 + i * 20} ${y - 40}v80`; return `<path class="tk-legs" d="${p}"/>` + rect(194, y - 27, 92, 64, 'tk-shade', 7) + rect(190, y - 32, 92, 64, `tk-chip ${v ? 'on' : ''}`, 7) + disc(268, y - 18, 5, `tk-led ${v ? 'on' : ''}`) + txt(202, y - 8, nm, `tk-chip-t ${v ? 'inv' : ''}`, 'start') + txt(236, y + 20, `b ${f(b)}`, `tk-chip-s ${v ? 'inv' : ''}`); };
    const sgn = (i, x, y, v) => tap(`sign-${i}`, x, y, 44, 36, pill(x, y, v > 0 ? '+1' : '−1', v > 0 ? '' : 'neg'));
    g += sw(2, 62, r.a, 'x₁') + sw(1, 212, r.b, 'x₂') + wire(88, 56, 190, 52, r.a, s.s1 < 0) + wire(88, 206, 190, 78, r.b, s.s1 < 0) + wire(88, 68, 190, 196, r.a, s.s2 < 0) + wire(88, 218, 190, 222, r.b, s.s2 < 0) + sgn(1, 146, 30, s.s1) + sgn(2, 146, 244, s.s2) + chip(62, r.h1, 'h₁', s.b1) + chip(212, r.h2, 'h₂', s.b2) + wire(282, 62, 366, 128, r.h1, s.s3 < 0) + wire(282, 212, 378, 146, r.h2, s.s3 < 0) + sgn(3, 326, 52, s.s3);
    if (r.y) g += `<path class="tk-rays" d="${Array.from({ length: 7 }, (_, i) => { const a = (-156 + i * 22) * Math.PI / 180; return `M${n1(c + Math.cos(a) * 46)} ${n1(y + Math.sin(a) * 46)}L${n1(c + Math.cos(a) * 58)} ${n1(y + Math.sin(a) * 58)}`; }).join('')}"/>`;
    g += `<path class="tk-bulb ${r.y ? 'on' : ''}" d="M${c - 17} ${y + 42}C${c - 17} ${y + 26} ${c - 35} ${y + 20} ${c - 35} ${y - 2}A35 35 0 0 1 ${c + 35} ${y - 2}C${c + 35} ${y + 20} ${c + 17} ${y + 26} ${c + 17} ${y + 42}Z"/>` + rect(c - 17, y + 42, 34, 9, 'tk-cap', 2) + rect(c - 14, y + 53, 28, 8, 'tk-cap', 2) + txt(c, y + 9, r.y, `tk-big ${r.y ? 'inv' : ''}`) + txt(c, y + 84, 'lamp', 'tk-m') + txt(c, y + 103, `b ${f(s.b3)}`, 'tk-s');
    return {
      stage: `<div class="tk-night">${night(272, `Two switches at (${PTS[s.q]}). Hidden nodes say ${r.h1} and ${r.h2}. The lamp is ${r.y ? 'on' : 'off'}.`, g)}${table(['switches', 'h₁', 'h₂', 'lamp', 'should be'], PTS.map((q, k) => { const v = wired(s, q), ok = String(v.y) === code[k]; return { cells: [q.join(' '), v.h1, v.h2, v.y, `${code[k]} ${ok ? '✓' : '✕'}`], cls: `${k === s.q ? 'now' : ''} ${ok ? '' : 'no'}`, act: `q-${k}` }; }))}</div>`,
      read: `Right now this wiring is ${GATES[lamp(s)]}. It survives ${sturdy(s, code)} of 6 small bias drifts.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'The hallway lamp is broken. Repair it so that flipping either switch always changes the lamp.', tests: (s) => PTS.map((q, k) => T(`Switches (${q}) → ${XOR[k] ? 'on' : 'off'}`, lamp(s)[k] === '0110'[k], wired(s, q).y ? 'on' : 'off')) },
    { name: 'Challenge', task: 'Cheap parts drift. Wire an XOR that keeps working when any one bias slips by 0.25, without copying the textbook wiring.', hint: 'The textbook version asks “at least one?” and “not both?”. Two other questions carry the same information. Flip a node and see what the lamp now has to look for.', tests: (s) => { const diff = ['s1', 's2', 's3'].filter((k) => s[k] !== ORIG7[k]).length; return [T('All four switch positions are right', lamp(s) === '0110', `${score7(s, '0110')} of 4`), T('It survives all 6 drifts', sturdy(s, '0110') === 6, `${sturdy(s, '0110')} of 6`), T('At least one node has the opposite sign to the textbook (+1, −1, +1)', diff >= 1 && !(s.s1 === -1 && s.s2 === 1 && s.s3 === 1), diff ? `${diff} differ` : 'same as the textbook')]; } },
    { name: 'Your call', task: 'Every room needs a different rule. Choose a room and build its lamp, sturdy enough for cheap parts.', picks: [['A dangerous cellar: both switches must be on', '0001', 'Your cellar lamp needs both switches on. Who is kept safe by that, and who might be left in the dark?'], ['A corridor: either switch turns it on', '0111', 'Your corridor lamp is easy to turn on and hard to turn off. Who pays for that? Would you choose this rule at home?'], ['An emergency light: on only when both are off', '1000', 'Your light comes on when everything else fails. What should it do if one of its own hidden nodes dies?']].map(([label, code, ask]) => ({ label, ask, tests: (s) => [...PTS.map((q, k) => T(`Switches (${q}) → ${code[k] === '1' ? 'on' : 'off'}`, lamp(s)[k] === code[k], wired(s, q).y ? 'on' : 'off')), T('It survives all 6 drifts', sturdy(s, code) === 6, `${sturdy(s, code)} of 6`)] })) },
  ],
  sum: (s) => `${[1, 2, 3].map((i) => `${s['s' + i] > 0 ? '+' : '−'}/${f(s['b' + i])}`).join('  ')}  ${GATES[lamp(s)]}`,
  kind: (s) => [1, 2, 3].map((i) => (s['s' + i] > 0 ? '+' : '−')).join(' ') + ' wiring',
};

/* ---------- 8 · share the blame ---------- */
const W8 = [1.2, 1, 0.6], B8 = -0.3;
const teach8 = (s) => { const h = [s.h1, s.h2, s.h3]; let w = [...W8]; const out = (v) => sig(v.reduce((t, x, i) => t + x * h[i], B8)), a0 = out(w), as = [a0]; for (let i = 0; i < s.n; i++) { const e = as.at(-1) - 0; w = w.map((v, j) => v - s.eta * e * h[j]); as.push(out(w)); } const mv = w.map((v, i) => Math.abs(v - W8[i])); return { h, w, as, a0, a: as.at(-1), mv, tot: mv.reduce((t, v) => t + v, 0) }; };
const W8PX = 92, X8 = (i) => 78 + i * 129;
const gradBench = {
  init: { h1: 0.9, h2: 0.4, h3: 0, eta: 0.2, n: 1 },
  controls: [
    ...[1, 2, 3].map((i) => ({ type: 'range', id: 'h' + i, label: `Hidden unit ${i} was active at h${'₁₂₃'[i - 1]}`, name: 'Activity of each hidden unit', help: i === 1 ? 'How loudly each hidden unit spoke when the network made its mistake. This is the width of its rectangle. You can also drag the yellow dot on each rectangle.' : '', min: 0, max: 1, step: 0.1, d: 1 })),
    { type: 'range', id: 'eta', label: 'Learning rate η', help: 'How much of each rectangle is taken off its weight.', min: 0.1, max: 3, step: 0.1, d: 1 },
    { type: 'range', id: 'n', label: 'Lessons', help: 'How many times the same mistake is corrected.', min: 1, max: 8, step: 1, d: 0 },
  ],
  drag: (s, id, x) => ({ ...s, [id]: snap(clamp((x - X8(Number(id[1]) - 1)) / W8PX, 0, 1), 0.1) }),
  draw(s) {
    // One column per hidden unit. Top: its blame, error high and activity wide; the dot on its edge is the activity you set.
    // Below: an arrow from the weight's old value to its new one. Learning moves it, so it has nothing to hold.
    const r = teach8(s), base = 158, k = 90, W = W8PX, cx = X8, lo = -3.4, hi = 1.4, top = base - r.a0 * k;
    let g = sheet(18, 10, 424, 278, 10) + txt(32, 34, 'blame = error × activity', 'tk-m', 'start') + txt(428, 34, 'first lesson', 'tk-s', 'end');
    g += line(cx(0), base, cx(2) + W, base, 'tk-axis') + line(cx(0), top, cx(2) + W, top, 'tk-grid') + txt(70, base + 4, '0', 'tk-s', 'end') + txt(70, top + 4, f(r.a0), 'tk-s', 'end') + txt(70, top - 14, 'error', 'tk-s', 'end');
    g += txt(32, 208, `what ${s.n > 1 ? `${s.n} lessons do` : 'the lesson does'} to each weight`, 'tk-m', 'start');
    r.h.forEach((h, i) => {
      const x = cx(i), X = (v) => x + ((clamp(v, lo, hi) - lo) / (hi - lo)) * W, y = 228, u = '₁₂₃'[i];
      g += rect(x, top, W, base - top, 'tk-full') + (h ? rect(x, top, h * W, base - top, 'tk-blame') : '') + txt(x + W / 2, top - 8, f(r.a0 * h), 'tk-m') + txt(x + W / 2, base + 18, `h${u} = ${f(h, 1)}`, 'tk-s');
const a = X(W8[i]), b = X(r.w[i]), t = Math.min(6, a - b);
      g += line(x, y, x + W, y, 'tk-axis') + (a - b > 0.3 ? `<path class="tk-shift" d="M${n1(a)} ${y - 5}H${n1(b + t)}L${n1(b)} ${y}L${n1(b + t)} ${y + 5}H${n1(a)}Z"/>` : '');
      g += txt(x + W / 2, y + 26, `w${u} = ${f(r.w[i])}`, 'tk-m') + txt(x + W / 2, y + 42, r.mv[i] < 1e-9 ? 'did not move' : `was ${f(W8[i])}`, 'tk-s') + ball('h' + (i + 1), x + h * W, top + (base - top) / 2);
    });
    const X = (i) => cx(0) + 8 + (i / s.n) * (cx(2) + W - cx(0) - 32), Y = (a) => 412 - a * 62;
    g += sheet(18, 304, 424, 144, 10) + txt(32, 328, 'output a after each lesson', 'tk-m', 'start') + line(cx(0), Y(1), cx(2) + W, Y(1), 'tk-grid') + line(cx(0), Y(0), cx(2) + W, Y(0), 'tk-goal');
    g += txt(70, Y(1) + 4, '1', 'tk-s', 'end') + txt(70, Y(0) + 4, 'aim 0', 'tk-s', 'end') + r.as.map((a, i) => txt(X(i), 433, i, 'tk-s')).join('') + path(r.as.map((a, i) => [X(i), Y(a)]), 'tk-curve') + r.as.map((a, i) => disc(X(i), Y(a), 4.5, 'tk-hub')).join('') + txt(X(s.n), Y(r.a) + (r.a > 0.55 ? 20 : -11), f(r.a), 'tk-m');
    return {
      stage: svg(458, `Three hidden units share one mistake. The output falls from ${f(r.a0)} to ${f(r.a)}. Weights move by ${r.mv.map((v) => f(v)).join(', ')}.`, g),
      read: `The network said ${f(r.a0)} and should have said 0. After ${s.n} lesson${s.n > 1 ? 's' : ''} it says ${f(r.a)}. The weights moved by ${r.mv.map((v) => f(v)).join(', ')}.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'The network is badly wrong, yet one weight must learn nothing at all while the others fix the mistake.', tests: (s) => { const r = teach8(s); return [T('The first output is badly wrong: a ≥ 0.70', r.a0 >= 0.7, f(r.a0)), T('Exactly one weight does not move', r.mv.filter((v) => v < 1e-9).length === 1, `${r.mv.filter((v) => v < 1e-9).length} still`), T('The output ends below 0.50', r.a < 0.5, f(r.a))]; } },
    { name: 'Challenge', task: 'Fix the mistake properly, but do not wreck the rest of the network: no weight may move far.', hint: 'The output depends on weight × activity. If all three units are active, each weight needs to move less for the same effect.', tests: (s) => { const r = teach8(s); return [T('The first output is badly wrong: a ≥ 0.75', r.a0 >= 0.75, f(r.a0)), T('The output ends at 0.25 or below', r.a <= 0.25, f(r.a)), T('No weight moves more than 1.35', Math.max(...r.mv) <= 1.3501, `largest ${f(Math.max(...r.mv))}`), T('In 3 lessons or fewer', s.n <= 3, `${s.n}`)]; } },
    { name: 'Your call', task: 'Someone has to carry the blame. Decide how it should be shared, then set up a network that shares it that way.', picks: [
      { label: 'One unit takes the blame', tests: (s) => { const r = teach8(s); return [T('One weight makes at least 80% of the change', r.tot > 0 && Math.max(...r.mv) / r.tot >= 0.8, r.tot ? pct((100 * Math.max(...r.mv)) / r.tot) : 'no change'), T('The output ends below 0.50', r.a < 0.5, f(r.a))]; }, ask: 'You made one unit an expert that takes all the lessons. What happens to the network on the day that unit breaks?' },
      { label: 'Everyone shares it', tests: (s) => { const r = teach8(s); return [T('The largest and smallest change differ by at most 25%', Math.min(...r.mv) > 0 && Math.max(...r.mv) / Math.min(...r.mv) <= 1.25001, Math.min(...r.mv) > 0 ? `× ${f(Math.max(...r.mv) / Math.min(...r.mv))}` : 'one did not move'), T('The output ends below 0.40', r.a < 0.4, f(r.a))]; }, ask: 'Everybody learned the same lesson. Is that fair if the units mean different things? What might they all forget together?' },
      { label: 'Change as little as possible', tests: (s) => { const r = teach8(s); return [T('The first output is wrong enough to matter: a ≥ 0.75', r.a0 >= 0.75, f(r.a0)), T('The output ends below 0.50', r.a < 0.5, f(r.a)), T('All the weights together move 1.80 or less', r.tot <= 1.8001, f(r.tot))]; }, ask: 'You did the smallest repair that flips the answer. Would you trust it on tomorrow’s examples? Say what you would test.' },
    ] },
  ],
  sum: (s) => { const r = teach8(s); return `h ${f(s.h1, 1)}, ${f(s.h2, 1)}, ${f(s.h3, 1)}  η ${f(s.eta, 1)} × ${s.n}  a ${f(r.a)}`; },
  kind: (s) => { const on = [s.h1, s.h2, s.h3].filter((v) => v > 0).length; return `${on} active unit${on === 1 ? '' : 's'}, ${s.n === 1 ? 'one lesson' : 'several lessons'}`; },
};

/* ---------- 9 · build an XOR network on a budget ---------- */
// Trains one small network on the four XOR points, from random starting weights, and returns it as a function.
const PASSES = 120, RATE = 0.4, trained = new Map();
function makeNet(seed, depth, width, bend) {
  const id = `${seed}-${depth}-${width}-${bend}`;
  if (trained.has(id)) return trained.get(id);
  const r = rng(seed * 2654435761 + depth * 97 + width * 13), L = [];
  let n = 2;
  for (let i = 0; i <= depth; i++) { const m = i === depth ? 1 : width; L.push(Array.from({ length: m }, () => Array.from({ length: n + 1 }, () => gauss(r) * 0.8))); n = m; }
  const run = (x, y) => {
    const acts = [[2 * x - 1, 2 * y - 1]];
    L.forEach((layer, i) => { const v = acts[i]; acts.push(layer.map((w) => { let z = w[v.length]; for (let j = 0; j < v.length; j++) z += w[j] * v[j]; return bend && i < depth ? Math.tanh(z) : z; })); });
    return acts;
  };
  for (let step = 0; step < PASSES; step++) PTS.forEach(([x, y], k) => {
    const acts = run(x, y);
    let blame = [sig(acts[depth + 1][0]) - XOR[k]];
    for (let i = depth; i >= 0; i--) {
      const v = acts[i], next = v.map((a, j) => L[i].reduce((t, w, m) => t + w[j] * blame[m], 0) * (bend && i ? 1 - a * a : 1));
      L[i].forEach((w, m) => { for (let j = 0; j < v.length; j++) w[j] -= RATE * blame[m] * v[j]; w[v.length] -= RATE * blame[m]; });
      blame = next;
    }
  });
  const net = (x, y) => run(x, y)[depth + 1][0];
  if (trained.size > 400) trained.clear();
  trained.set(id, net);
  return net;
}
const netScore = (net) => PTS.filter(([x, y], k) => fires(net(x, y)) === XOR[k]).length;
const P9 = plane(50, 46, 166);
// The region where a field is 0 or more, as one smooth outline: every small cell is cut along a straight line.
function region(p, field, cells = 44) {
  const d = (p.hi - p.lo) / cells, v = Array.from({ length: cells + 1 }, (_, j) => Array.from({ length: cells + 1 }, (_, i) => field(p.lo + i * d, p.lo + j * d)));
  const at = (q) => q.map(([x, y]) => `${p.X(x).toFixed(2)} ${p.Y(y).toFixed(2)}`).join('L');
  let fill = '', edge = '';
  for (let j = 0; j < cells; j++) for (let i = 0, run = -1; i <= cells; i++) {
    const c = i < cells ? [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [p.lo + a * d, p.lo + b * d, v[b][a]]) : [], n = c.filter((q) => q[2] >= 0).length, full = i < cells && n === 4;
    if (full && run < 0) run = i;
    if (!full && run >= 0) { const [x0, x1, y0, y1] = [run, i, j, j + 1].map((t) => p.lo + t * d); fill += `M${at([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])}Z`; run = -1; }
    if (!n || full) continue;
    const out = [], cut = [];
    c.forEach((a, m) => { const b = c[(m + 1) % 4]; if (a[2] >= 0) out.push(a); if (a[2] >= 0 !== b[2] >= 0) { const t = a[2] / (a[2] - b[2]), q = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; out.push(q); cut.push(q); } });
    fill += `M${at(out)}Z`;
    for (let m = 0; m + 1 < cut.length; m += 2) edge += `M${at([cut[m], cut[m + 1]])}`;
  }
  return `<path class="tk-on" d="${fill}"/><path class="tk-cord" d="${edge}"/>`;
}
const design = (s) => `${s.depth}-${s.width}-${s.bend}`;
const parts = (s) => 3 * s.width + (s.depth - 1) * s.width * (s.width + 1) + s.width + 1;
const tally = (s) => s.seen[design(s)] ?? [0, 0, 0, 0, 0];
const add5 = (a) => a.reduce((t, v) => t + v, 0);
const shown = (s) => (s.net && s.net.d === design(s) ? netScore(makeNet(s.net.seed, s.depth, s.width, s.bend)) : null);
const rate9 = (s) => { const t = tally(s), n = add5(t); return n ? (100 * t[4]) / n : 0; };
const flatTries = (s) => Object.entries(s.seen).reduce((t, [k, v]) => t + (k.endsWith('-0') && Number(k[0]) >= 2 ? add5(v) : 0), 0);
const depthBench = {
  init: { depth: 1, width: 3, bend: 0, tries: 0, seen: {}, net: null },
  controls: [
    { type: 'range', id: 'depth', label: 'Hidden layers', help: 'How many layers sit between the inputs and the answer.', min: 1, max: 4, step: 1, d: 0 },
    { type: 'range', id: 'width', label: 'Nodes in each layer', help: 'How many nodes each hidden layer has. More nodes cost more numbers.', min: 1, max: 6, step: 1, d: 0 },
    { type: 'pick', id: 'bend', legend: 'Inside every hidden node', help: 'A plain weighted sum, or a weighted sum that is then bent by tanh.', options: [[0, 'Linear only'], [1, 'Bend it (tanh)']] },
    { type: 'buttons', legend: 'Train this design', help: 'Each training starts from new random weights, studies the four XOR points 120 times, and is then scored on them.', items: [['try-1', 'Train 1'], ['try-10', 'Train 10'], ['try-100', 'Train 100']] },
  ],
  act(s, id) {
    const n = Number(id.split('-')[1]), t = [...tally(s)];
    let seed = 0, top = -1;
    for (let i = 1; i <= n; i++) { const c = netScore(makeNet(s.tries + i + 10, s.depth, s.width, s.bend)); t[c]++; if (c > top) { top = c; seed = s.tries + i + 10; } }
    return { ...s, tries: s.tries + n, seen: { ...s.seen, [design(s)]: t }, net: { d: design(s), seed } };
  },
  draw(s) {
    const n = shown(s), net = n === null ? null : makeNet(s.net.seed, s.depth, s.width, s.bend), p = P9, end = p.oy + p.size;
    let g = sheet(18, 10, 212, 250, 10) + txt(32, 34, net ? 'best of the last batch' : 'not trained yet', 'tk-m', 'start') + rect(p.ox, p.oy, p.size, p.size, 'tk-board') + (net ? region(p, net) : '');
    for (const v of [0, 1]) g += line(p.X(v), p.oy, p.X(v), end, 'tk-grid') + line(p.ox, p.Y(v), p.ox + p.size, p.Y(v), 'tk-grid') + txt(p.X(v), end + 18, v, 'tk-s') + txt(p.ox - 8, p.Y(v) + 4, v, 'tk-s', 'end');
    g += line(p.ox, end, p.ox + p.size, end, 'tk-axis') + line(p.ox, p.oy, p.ox, end, 'tk-axis') + txt(p.ox + p.size, end + 18, 'x₁', 'tk-s', 'end') + txt(p.ox - 8, p.oy + 10, 'x₂', 'tk-s', 'end');
    g += PTS.map(([x, y], i) => point(p.X(x), p.Y(y), XOR[i], !net || fires(net(x, y)) === XOR[i], 13)).join('');
    // The design, drawn as columns of nodes. Links stay faint: the count above says how many numbers they hold.
    const cols = [2, ...Array(s.depth).fill(s.width), 1], cx = (i) => 276 + (i * 136) / (cols.length - 1), cy = (m, j) => 137 + (j - (m - 1) / 2) * 28;
    g += sheet(246, 10, 196, 250, 10) + txt(260, 34, `${parts(s)} numbers to set`, 'tk-m', 'start');
    cols.slice(1).forEach((m, i) => { for (let a = 0; a < cols[i]; a++) for (let b = 0; b < m; b++) g += line(cx(i), cy(cols[i], a), cx(i + 1), cy(m, b), 'tk-thread'); });
    cols.forEach((m, i) => { const mid = i && i < cols.length - 1; for (let j = 0; j < m; j++) { const x = cx(i), y = cy(m, j); g += !mid ? disc(x, y, 9, 'tk-knob') : (s.bend ? disc(x, y, 9, 'tk-run') : rect(x - 8.5, y - 8.5, 17, 17, 'tk-run neg', 3)) + `<path class="tk-glyph" d="M${n1(x - 5)} ${n1(y + 3)}${s.bend ? 'c5 0 5 -6 10 -6' : 'l10 -6'}"/>`; } });
    g += txt(cx(0), 246, 'in', 'tk-s') + txt((cx(0) + cx(cols.length - 1)) / 2, 246, s.bend ? 'tanh' : 'linear', 'tk-s') + txt(cx(cols.length - 1), 246, 'out', 'tk-s');
    const t = tally(s), top = Math.max(1, ...t);
    g += sheet(18, 276, 424, 136, 10) + txt(32, 300, 'points right, out of 4', 'tk-m', 'start') + txt(428, 300, `${add5(t)} trained`, 'tk-s', 'end') + line(32, 380, 428, 380, 'tk-axis') + t.map((v, i) => { const x = 72 + i * 79, h = v ? Math.max(2, (v / top) * 46) : 0; return (v ? rect(x - 22, 380 - h, 44, h, `tk-count ${i === 4 ? 'all' : ''}`) : '') + txt(x, 374 - h, v, v ? 'tk-m' : 'tk-s') + txt(x, 399, i, i === 4 ? 'tk-m' : 'tk-s'); }).join('');
    const rows = Object.entries(s.seen).slice(-5).map(([key9, v]) => { const [a, b, c] = key9.split('-').map(Number), m = add5(v); return { cells: [`${a} × ${b}`, c ? 'tanh' : 'linear', parts({ depth: a, width: b }), m, v[4], pct((100 * v[4]) / m, 1)], cls: key9 === design(s) ? 'now' : '' }; });
    return {
      stage: svg(422, `A network with ${s.depth} hidden layers of ${s.width}, ${s.bend ? 'tanh' : 'linear'}, ${parts(s)} numbers. ${n === null ? 'Not trained yet.' : `The best of the last batch gets ${n} of 4 right.`}`, g) + (rows.length ? table(['layers <span>× nodes</span>', 'inside', 'numbers', 'runs', '4/4', 'success'], rows, 'data-plain') : key()),
      read: n === null ? `This design has ${parts(s)} numbers to set. Train it to see what it can do.` : `Best of the last batch: ${n} of 4. This design has learned XOR in ${t[4]} of ${add5(t)} trainings. ${s.tries} trainings used in total.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Your classmate says: “If one layer fails at XOR, just stack more.” Test the claim fairly, then build something that works.', tests: (s) => [T('At least 100 trainings with two or more linear layers', flatTries(s) >= 100, `${flatTries(s)}`), T('The network on screen gets all four XOR points right', shown(s) === 4, shown(s) === null ? 'not trained' : `${shown(s)} of 4`)] },
    { name: 'Challenge', task: 'Find a design that is small and also learns XOR nearly every time. Training costs money, so plan how you spend it.', hint: 'Keep one thing fixed and change the other. Compare 2, 3 and 4 nodes with the same number of layers, 50 or so trainings each.', tests: (s) => [T('No more than 17 numbers to set', parts(s) <= 17, `${parts(s)}`), T('At least 100 trainings of this design', add5(tally(s)) >= 100, `${add5(tally(s))}`), T('It learns XOR in at least 85% of them', rate9(s) >= 85, pct(rate9(s), 1)), T('No more than 400 trainings in total', s.tries > 0 && s.tries <= 400, `${s.tries}`)] },
    { name: 'Your call', task: 'Best at what? Choose what you would be proud of, then find the design.', picks: [
      { label: 'The smallest possible', tests: (s) => [T('The network on screen gets 4 of 4', shown(s) === 4, shown(s) === null ? 'not trained' : `${shown(s)} of 4`), T('It uses 9 numbers or fewer', parts(s) <= 9, `${parts(s)}`)], ask: 'Your tiny network can solve XOR, but often fails to learn it. Is that the design’s fault or the training’s? Say how you could tell.' },
      { label: 'The most dependable', tests: (s) => [T('At least 200 trainings of this design', add5(tally(s)) >= 200, `${add5(tally(s))}`), T('It learns XOR in at least 99% of them', rate9(s) >= 99, pct(rate9(s), 1))], ask: 'XOR can be solved with far fewer numbers than you used. What are all the extra ones buying you, and when would you stop paying for them?' },
      { label: 'Deep, and still reliable', tests: (s) => [T('Three or more hidden layers', s.depth >= 3, `${s.depth}`), T('At least 100 trainings of this design', add5(tally(s)) >= 100, `${add5(tally(s))}`), T('It learns XOR in at least 85% of them', rate9(s) >= 85, pct(rate9(s), 1))], ask: 'You needed many more numbers to make depth work here. So when might a deep network be worth it, if not for XOR?' },
    ] },
  ],
  sum: (s) => `${s.depth} × ${s.width} ${s.bend ? 'tanh' : 'linear'}  ${parts(s)} numbers  ${f(rate9(s), 1)}%`,
  kind: (s) => `${s.depth} layer${s.depth > 1 ? 's' : ''} of ${s.width}, ${s.bend ? 'bent' : 'linear'}`,
};

/* ---------- 10 · fold the paper ---------- */
const P10 = plane(60, 62, 206);
const H10 = plane(299, 101, 128);
const hid = (s) => {
  const a = tiltShift(s.d1, s.c1), b = tiltShift(s.d2, s.c2), at = (w, [x, y]) => w[0] * x + w[1] * y + w[2];
  const map = PTS.map((q) => [fires(at(a, q)), fires(at(b, q))]), code = map.map((m) => m.join(''));
  let sep = null;
  for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) for (const t of [-1.5, -0.5, 0.5, 1.5]) if ((u || v) && !sep && map.every(([p, q], k) => (u * p + v * q + t >= 0 ? 1 : 0) === XOR[k])) sep = [u, v, t];
  const trays = [...new Set(code)];
  return { a, b, map, sep, code, trays, room: Math.min(...PTS.flatMap((q) => [Math.abs(at(a, q)), Math.abs(at(b, q))])), clash: trays.some((t) => new Set(code.flatMap((c, k) => (c === t ? [XOR[k]] : []))).size > 1) };
};
const roomTest = (s, v) => T(`Every point is at least ${f(v)} from both lines`, hid(s).room >= v - 1e-9, `nearest ${f(hid(s).room)}`);
const spaceBench = {
  init: { d1: 0, c1: 0.35, d2: 90, c2: 0.7 },
  controls: [1, 2].flatMap((n) => [
    { type: 'range', id: 'd' + n, label: `Line ${n}: turn`, name: 'Turn of each line', help: n === 1 ? 'Each line is one hidden node asking a yes-or-no question about a point. You can also drag ↻.' : '', min: -180, max: 180, step: 15, d: 0, unit: '°' },
    { type: 'range', id: 'c' + n, label: `Line ${n}: slide`, name: 'Slide of each line', help: n === 1 ? 'Moves the line across the paper. You can also drag ✥.' : '', min: -1.5, max: 1.5, step: 0.05, d: 2 },
  ]),
  drag(s, id, x, y, from) { const n = id[1], r = pull(P10, s['d' + n], s['c' + n], id[0] === 's' ? 'shift' : 'tilt', x, y, 15, { deg: from['d' + n], c: from['c' + n] }); return { ...s, ['d' + n]: r.deg, ['c' + n]: clamp(r.c, -1.5, 1.5) }; },
  draw(s) {
    const i = hid(s), W = [i.a, i.b], h = grips(P10, W, 13, 18), used = {}, in10 = (w, x, y) => { const q = P10.inv(x, y); return (w[0] * q[0] + w[1] * q[1] + w[2]) * P10.k; };
    const pts = PTS.map(([x, y]) => [P10.X(x), P10.Y(y), 14]), foot = P10.oy + P10.size, right = P10.ox + P10.size;
    let g = sheet(18, 10, 424, 300, 10) + txt(32, 34, 'input paper', 'tk-m', 'start') + txt(300, 34, 'hidden trays', 'tk-m', 'start') + field(P10) + W.map((w) => edge(P10, w)).join('');
    // Each line wears its number at the end that has no handle.
    const busy = [...h.held];
    const tags = W.map((w, n) => {
      const a = h.slide[n], beside = () => { for (let d = 23; d < 70; d += 4) for (let k = 0; k < 16; k++) { const q = [a[0] + d * Math.cos(k * 0.3927), a[1] + d * Math.sin(k * 0.3927)]; if (q[0] > P10.ox + 8 && q[0] < right - 8 && q[1] > P10.oy + 8 && q[1] < foot - 8 && clear(q, [...pts, ...busy], 8)) return q; } return a; };
      const t = (h.e[n] && slot(h.e[n], 0, [...pts, ...busy], 8)) || beside();
      busy.push([...t, 10]);
      return disc(...t, 8.5, 'tk-no') + txt(t[0], t[1] + 4.5, n + 1, 'tk-s tk-no-t');
    }).join('');
    // Each piece of the paper carries the name of the tray it empties into.
    for (const p of [1, 0]) for (const q of [1, 0]) {
      const spots = [];
      for (let x = P10.ox + 14; x < right - 12; x += 8) for (let y = P10.oy + 12; y < foot - 10; y += 8) {
        const u = in10(i.a, x, y) * (p ? 1 : -1), v = in10(i.b, x, y) * (q ? 1 : -1), room = Math.min(u, v, ...[...pts, ...busy].map((t) => Math.hypot(t[0] - x, t[1] - y) - t[2]), 22);
        if (Math.min(u, v) > 0) spots.push([x, y, room]);
      }
      const mx = mean(spots.map((t) => t[0])), my = mean(spots.map((t) => t[1])), score = (t) => t[2] - Math.hypot(t[0] - mx, t[1] - my) * 0.12;
      const best = spots.filter((t) => t[2] >= 13).sort((a, b) => score(b) - score(a))[0];
      if (best) g += txt(best[0], best[1] + 4.5, `${p}${q}`, 'tk-s');
    }
    g += PTS.map(([x, y], k) => point(P10.X(x), P10.Y(y), XOR[k], true, 13)).join('') + tags + knobs(h, 0, ['s1', 't1']) + knobs(h, 1, ['s2', 't2']);
    for (const p of [0, 1]) for (const q of [0, 1]) { const x = H10.X(p), y = H10.Y(q), on = i.sep && i.sep[0] * p + i.sep[1] * q + i.sep[2] >= 0; g += rect(x - 31, y - 31, 62, 62, `tk-bin ${on ? 'on' : ''}`, 6) + txt(x, q ? y - 41 : y + 51, `${p}${q}`, 'tk-s'); }
    if (i.sep) g += edge(H10, i.sep, 'tk-cut');
    // Points that share a tray line up beside the cut, never across it.
    const [u, v] = i.sep ? [i.sep[1], i.sep[0]].map((t) => t / Math.hypot(i.sep[0], i.sep[1])) : [1, 0];
    i.map.forEach(([p, q], k) => { const c = `${p}${q}`, n = (used[c] = (used[c] ?? -1) + 1), same = i.code.filter((m) => m === c).length, t = n % 2 ? 1 : -1; g += point(H10.X(p) + (same > 2 ? t * 13 : same > 1 ? t * u * 15 : 0), H10.Y(q) + (same > 2 ? (n > 1 ? 13 : -13) : same > 1 ? t * v * 15 : 0), XOR[k], true, 11); });
    g += txt(300, foot + 8, '10 = yes to 1,', 'tk-s', 'start') + txt(300, foot + 26, 'no to 2', 'tk-s', 'start');
    return {
      stage: svg(320, `Left: four XOR points and two movable hidden lines. Right: four trays showing where the hidden layer sends them. ${i.sep ? 'One line separates the classes there.' : 'No single line separates them there.'}`, g) +
        chips([['trays in use', String(i.trays.length)], ['nearest point to a line', f(i.room)], ['one straight cut', i.sep ? 'works' : 'fails', i.sep ? 'ok' : '']]),
      read: `The four points land on ${i.map.map((m) => `(${m})`).join(' ')}. ${i.sep ? 'One straight cut now separates the classes.' : i.clash ? 'A 1 and a 0 share a tray, so no later node can tell them apart.' : 'Every tray is pure, but no single straight cut separates them.'}`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Place the two lines so that one straight cut can separate the classes in the trays.', tests: (s) => { const i = hid(s); return [T('No tray holds both a 1 and a 0', !i.clash, i.clash ? 'mixed tray' : 'all pure'), T('One straight cut separates the trays', !!i.sep, i.sep ? 'yes' : 'no')]; } },
    { name: 'Challenge', task: 'The usual answer drops both 1s into the same tray. Find the other answer: the 1s must be apart, and every point well clear of the lines.', hint: 'In the usual answer each line cuts off one of the 0 corners. What if each line cut off one of the 1 corners?', tests: (s) => { const i = hid(s); return [T('One straight cut separates the trays', !!i.sep, i.sep ? 'yes' : 'no'), T('The two 1s land in different trays', i.code[1] !== i.code[2], i.code[1] === i.code[2] ? 'same tray' : 'apart'), roomTest(s, 0.3)]; } },
    { name: 'Your call', task: 'A hidden layer decides what to keep and what to forget. Decide what this one is for.', picks: [
      { label: 'Keep every detail', tests: (s) => [T('Every point has a tray of its own', hid(s).trays.length === 4, `${hid(s).trays.length} trays`), roomTest(s, 0.35)], ask: 'Nothing was lost, yet one straight cut can no longer solve XOR. What does that tell you about what makes a hidden layer useful?' },
      { label: 'Keep only what matters', tests: (s) => [T('Three trays or fewer are used', hid(s).trays.length <= 3, `${hid(s).trays.length} trays`), T('One straight cut still solves XOR', !!hid(s).sep, hid(s).sep ? 'yes' : 'no'), roomTest(s, 0.33)], ask: 'Your hidden layer forgot something on purpose. What exactly can no later node find out, and when would that hurt?' },
      { label: 'Keep a secret', tests: (s) => { const i = hid(s); return [T('More than one tray is used', i.trays.length > 1, `${i.trays.length}`), T('Every tray in use holds as many 1s as 0s', i.trays.every((t) => i.code.filter((c, k) => c === t && XOR[k]).length * 2 === i.code.filter((c) => c === t).length), i.clash ? 'mixed' : 'the trays give it away')]; }, ask: 'Anyone who sees only your trays cannot guess the class. Where might a real system need to hide something like this, and could a second layer undo it?' },
    ] },
  ],
  sum: (s) => `1: ${f(s.d1, 0)}°/${f(s.c1)}  2: ${f(s.d2, 0)}°/${f(s.c2)}  ${hid(s).trays.length} trays`,
  kind: (s) => { const i = hid(s), one = i.code[1] === i.code[2], zero = i.code[0] === i.code[3]; return one && zero ? 'two trays' : one ? 'merges the 1s' : zero ? 'merges the 0s' : 'keeps both pairs apart'; },
};

/* ---------- 11 · ship a curve ---------- */
const truth = (x) => Math.sin(5.6 * x + 0.3) * 0.9;
const TRAIN = (() => { const r = rng(41); return Array.from({ length: 60 }, (_, i) => { const x = ((i * 0.618034) % 1) * 0.98 + 0.01; return [x, truth(x) + gauss(r) * 0.24]; }); })();
const sample = (seed, n) => { const r = rng(seed); return Array.from({ length: n }, () => { const x = 0.02 + r() * 0.96; return [x, truth(x) + gauss(r) * 0.24]; }); };
const TEST = sample(9, 40), FINAL = sample(23, 60);
const basis = (x, d) => { const u = 2 * x - 1, t = [1, u]; for (let k = 2; k <= d; k++) t.push(2 * u * t[k - 1] - t[k - 2]); return t.slice(0, d + 1); };
function fit(data, d, lam) {
  const n = d + 1, A = Array.from({ length: n }, () => Array(n + 1).fill(0));
  for (const [x, y] of data) { const t = basis(x, d); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += t[i] * t[j]; A[i][n] += t[i] * y; } }
  for (let i = 0; i < n; i++) A[i][i] += 1e-9 + lam * i * i * i; // wilder wiggles pay a higher price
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
const SMOOTH = [0, 0.0005, 0.005, 0.05, 0.5], models = {};
const model = (s, deg = s.deg) => (models[`${s.n}-${deg}-${s.lam}`] ??= (() => { const d = TRAIN.slice(0, s.n), fn = fit(d, deg, SMOOTH[s.lam]); return { fn, tr: err(fn, d), te: err(fn, TEST), fin: err(fn, FINAL), worst: Math.max(...FINAL.map(([x, y]) => Math.abs(fn(x) - y))) }; })());
// Cut a drawn line where it leaves the panel. Each trip outside is reported once: [x in the middle of the trip, went up?].
const inside = (pts, top, bot) => {
  const segs = [], trips = []; let seg = [], out = null;
  const side = ([, y]) => (y < top ? -1 : y > bot ? 1 : 0), cross = (a, b, y) => [a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), y];
  pts.forEach((p, i) => {
    const q = pts[i - 1], now = side(p), was = q ? side(q) : now;
    if (now !== was) {
      if (was) { const c = cross(q, p, was < 0 ? top : bot); trips.push([(out + c[0]) / 2, was < 0]); seg = [c]; out = null; }
      if (now) { const c = cross(q, p, now < 0 ? top : bot); seg.push(c); segs.push(seg); seg = []; out = c[0]; }
    } else if (now && out === null) out = p[0];
    if (!now) seg.push(p);
  });
  if (seg.length > 1) segs.push(seg);
  if (out !== null) trips.push([(out + pts.at(-1)[0]) / 2, side(pts.at(-1)) < 0]);
  return { segs, trips };
};
const offMark = (x, y, up) => `<path class="tk-tri" d="M${n1(x)} ${n1(up ? y - 8 : y + 8)}l4.500 ${up ? 7 : -7}h-9z"/>`;
const square = (x, y, r, c) => rect(x - r, y - r, 2 * r, 2 * r, c, 1.5);
const fitBench = {
  init: { deg: 1, n: 12, lam: 0, show: 0, peek: 0 },
  controls: [
    { type: 'range', id: 'deg', label: 'Flexibility', help: 'How many times the curve is allowed to bend. You can also click a number under the error chart.', min: 1, max: 11, step: 1, d: 0 },
    { type: 'range', id: 'lam', label: 'Smoothing', help: 'A pull towards calm curves. At 0 the curve may bend as wildly as it likes.', min: 0, max: 4, step: 1, d: 0 },
    { type: 'pick', id: 'n', legend: 'Training examples', help: 'How many examples the curve learns from.', options: [[12, '12'], [24, '24'], [60, '60']] },
    { type: 'pick', id: 'show', legend: 'Practice-test points', help: 'Points the curve has not learned from. You may look at them while you choose. The final test points stay secret.', options: [[0, 'Hidden'], [1, 'Show']] },
  ],
  act: (s, id) => ({ ...s, deg: Number(id.split('-')[1]) }),
  after: (s) => (s.show ? { ...s, peek: 1 } : s),
  draw(s) {
    // Above: the curve among the points, each point tied to it by its miss. Below: the typical miss at every flexibility.
    const m = model(s), all = Array.from({ length: 11 }, (_, i) => model(s, i + 1)), data = TRAIN.slice(0, s.n);
    const X = (x) => 64 + x * 364, top = 54, bot = 210, Y = (y) => 132 - y * 52, r = s.n > 24 ? 3.5 : 4.5;
    const c = []; for (let x = 0; x <= 1.0001; x += 0.0025) c.push([X(x), Y(m.fn(x))]);
    const cut = inside(c, top, bot), miss = (pts, k) => pts.map(([x, y]) => line(X(x), Y(y), X(x), clamp(Y(m.fn(x)), top, bot), `tk-err ${k}`)).join('');
    let g = sheet(18, 10, 424, 236, 10) + txt(32, 34, 'output y', 'tk-m', 'start') + [1, 0, -1].map((v) => line(64, Y(v), 428, Y(v), 'tk-grid') + txt(55, Y(v) + 4, f(v, 0), 'tk-s', 'end')).join('');
    const green = (x, y) => disc(x, y, 4.5, 'tk-train'), pink = (x, y) => square(x, y, 4, 'tk-prac');
    g += names(428, 34, [['training', green], ...(s.show ? [['practice test', pink]] : [])]);
    g += (s.show ? miss(TEST, 'neg') : '') + miss(data, 'pos') + (s.show ? TEST.map(([x, y]) => square(X(x), Y(y), 3.5, 'tk-prac')).join('') : '');
    g += cut.segs.map((q) => path(q, 'tk-curve')).join('') + cut.trips.map(([x, up]) => offMark(x, up ? top : bot, up)).join('') + data.map(([x, y]) => disc(X(x), Y(y), r, 'tk-train')).join('');
    g += (cut.trips.length ? offMark(68, 235, true) + txt(80, 235, 'curve leaves the chart', 'tk-s', 'start') : '') + txt(428, 235, 'input x', 'tk-s', 'end');
    const EX = (d) => 82 + (d - 1) * 33.2, EY = (e) => 386 - e * 84, two = (k) => inside(all.map((v, i) => [EX(i + 1), EY(v[k])]), EY(1), 408);
    const tr = two('tr'), te = two('te'), on = (i) => i + 1 === s.deg;
    g += sheet(18, 262, 424, 176, 10) + txt(32, 286, 'typical error', 'tk-m', 'start') + [0, 0.5, 1].map((v) => line(64, EY(v), 428, EY(v), v ? 'tk-grid' : 'tk-axis') + txt(55, EY(v) + 4, v || '0', 'tk-s', 'end')).join('');
    g += line(EX(s.deg), EY(0) + 9, EX(s.deg), EY(1), 'tk-now') + rect(EX(s.deg) - 13, 393, 26, 20, 'tk-held', 10);
    g += (s.show ? te.segs.map((q) => path(q, 'tk-trend neg')).join('') + te.trips.map(([x, up]) => offMark(x, EY(1), up)).join('') : '') + tr.segs.map((q) => path(q, 'tk-trend pos')).join('');
    g += all.map((v, i) => (s.show && v.te <= 1 ? square(EX(i + 1), EY(v.te), on(i) ? 5 : 3.5, on(i) ? 'tk-test' : 'tk-prac') : '') + disc(EX(i + 1), EY(v.tr), on(i) ? 5.5 : 3.5, 'tk-train') + txt(EX(i + 1), 407.500, i + 1, on(i) ? 'tk-s inv' : 'tk-s')).join('');
    g += all.map((v, i) => `<g class="tk-tap" data-act="deg-${i + 1}">${rect(EX(i + 1) - 16.6, EY(1), 33.2, 415 - EY(1), 'tk-hit', 6)}</g>`).join('');
    g += names(428, 286, [[f(m.tr), green, 'tk-m'], ...(s.show ? [[f(m.te), pink, 'tk-m']] : [])]);
    g += (s.show && te.trips.length ? offMark(68, 429, true) + txt(80, 429, 'practice error over 1', 'tk-s', 'start') : '') + txt(428, 429, 'flexibility', 'tk-s', 'end');
    return {
      stage: svg(448, `Curve with flexibility ${s.deg} and smoothing ${s.lam} fitted to ${s.n} training examples. Training error ${f(m.tr)}${s.show ? `, practice-test error ${f(m.te)}` : ''}.`, g),
      read: `Flexibility ${s.deg}, smoothing ${s.lam}, ${s.n} examples: training error ${f(m.tr)}, practice-test error ${s.show ? f(m.te) : 'hidden'}. The final test stays secret until you run the tests.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Build a model that looks brilliant on its training examples, and is terrible at anything new.', tests: (s) => { const m = model(s); return [T('Training error is 0.10 or less', m.tr <= 0.1, f(m.tr)), T('Final-test error is at least five times larger', m.fin >= 5 * m.tr, `${f(m.fin)}, × ${f(m.fin / m.tr, 1)}`)]; } },
    { name: 'Challenge', task: 'Your boss insists on flexibility 9 or more, and there are only 12 examples. Make it work on new data anyway.', hint: 'You cannot remove bends and you cannot buy examples. What is left that calms a curve down?', tests: (s) => { const m = model(s); return [T('Flexibility is 9 or more', s.deg >= 9, `${s.deg}`), T('Only 12 examples are used', s.n === 12, `${s.n}`), T('Final-test error is 0.36 or less', m.fin <= 0.36, f(m.fin))]; } },
    { name: 'Your call', task: 'Ship one model. First decide what you will promise the people who use it.', picks: [
      { label: 'Never badly wrong', tests: (s) => { const m = model(s); return [T('The single worst miss on the final test is 0.55 or less', m.worst <= 0.55, f(m.worst))]; }, ask: 'You judged the model by its worst moment. Who would prefer that to a good average, and what did it cost?' },
      { label: 'Cheap and simple', tests: (s) => { const m = model(s); return [T('Only 12 examples are used', s.n === 12, `${s.n}`), T('Flexibility is 4 or less', s.deg <= 4, `${s.deg}`), T('Final-test error is 0.36 or less', m.fin <= 0.36, f(m.fin))]; }, ask: 'Your model is easy to explain and cheap to train. What would have to change in the world before it was no longer good enough?' },
      { label: 'Honestly judged', tests: (s) => { const m = model(s); return [T('You never looked at the practice-test points', !s.peek, s.peek ? 'looked, put it back to start again' : 'not looked'), T('Final-test error is 0.28 or less', m.fin <= 0.28, f(m.fin))]; }, ask: 'If you run the final test ten times and keep the best result, is it still a final test? Write the rule you would set for your team.' },
    ] },
  ],
  sum: (s) => `flex ${s.deg}  smooth ${s.lam}  ${s.n} examples`,
  kind: (s) => `${s.deg <= 4 ? 'stiff' : s.deg <= 8 ? 'medium' : 'very flexible'}, ${s.lam ? 'smoothed' : 'unsmoothed'}, ${s.n} examples`,
};

/* ---------- 12 · the review board ---------- */
// Each case: [id, question, A's answer, B's answer, which report the answer supports ('' = tells you nothing)]
const CASES = [
  { max: 3, head: '99%', note: '“accuracy”', asks: [['a-dec', 'Training accuracy, more decimals', '99.02%', '98.97%', ''], ['a-new', 'Accuracy on unseen data', '96.8%', '71.4%', 'A'], ['a-run', 'Range over 10 repeat runs', '95–98%', '58–83%', 'A'], ['a-mix', 'How many of each class?', '50 / 50', '50 / 50', ''], ['a-set', 'Settings used', 'full list given', '“I don’t remember”', 'A'], ['a-col', 'Colours used in the plots', 'green', 'purple', '']] },
  { max: 2, heads: ['97%', '88%'], note: 'on unseen data, finding sick plants', asks: [['b-dec', 'Unseen accuracy, more decimals', '97.01%', '88.04%', ''], ['b-mix', 'How many test plants were sick?', '30 of 1000', '500 of 1000', 'B'], ['b-hit', 'Of the sick plants, how many were found?', '0 of 30', '431 of 500', 'B'], ['b-run', 'Range over 10 repeat runs', '97–97%', '86–90%', ''], ['b-set', 'Settings used', 'full list given', 'full list given', ''], ['b-tim', 'Training time', '3 minutes', '40 minutes', '']] },
  { max: 4, heads: ['91%', '86%'], note: 'on unseen data, reading X-rays', asks: [['c-run', 'Range over 10 repeat runs', '74–97%', '84–88%', 'B'], ['c-who', 'Who ran the final test?', 'another school', 'the author', 'A'], ['c-num', 'How many test images?', '120', '4,000', 'B'], ['c-new', 'Result at a second hospital', '83%', 'not tried', 'A'], ['c-hit', 'Of the ill patients, how many were missed?', '4 in 100', '9 in 100', 'A'], ['c-set', 'Settings and code', 'shared', '“private”', 'A'], ['c-age', 'Does it work equally well for all ages?', 'not for children', 'yes, checked', 'B'], ['c-pay', 'Who paid for the work?', 'the company selling it', 'a public grant', 'B']] },
];
const ASK = Object.fromEntries(CASES.flatMap((c) => c.asks.map((a) => [a[0], a])));
const backing = (s, who) => s.asked.filter((id) => ASK[id][4] === who).length;
// A share or a range as [from, to] on a 0 to 100 scale. Answers in words have no scale and stay words.
const share = (t) => {
  const p = /^([\d.]+)(?:–([\d.]+))?%$/.exec(t), q = /^([\d,]+) (?:of|in) ([\d,]+)$/.exec(t), num = (v) => Number(v.replace(',', ''));
  return t === '50 / 50' ? [0, 50] : p ? (p[2] ? [Number(p[1]), Number(p[2])] : [0, Number(p[1])]) : q ? [0, (100 * num(q[1])) / num(q[2])] : null;
};
const gauge = (t) => { const v = share(t); return v ? `<i class="tk-rule">${v[1] ? `<i style="left:${n1(v[0])}%;width:${n1(v[1] - v[0])}%"></i>` : ''}</i>` : ''; };
const askBench = {
  init: { asked: [], ta: 50, tb: 50 },
  controls: [
    ...CASES.map((c, k) => ({ type: 'buttons', on: (L) => L === k, legend: `Spend a question (you have ${['three', 'two', 'four'][k]})`, name: 'Your questions', help: k ? '' : 'Both authors must answer whatever you ask. A spent question cannot be taken back.', items: c.asks.map(([id, t]) => [`ask-${id}`, t]) })),
    { type: 'range', id: 'ta', label: 'Your trust in report A', name: 'Your trust in A and in B', help: 'Say how far you would rely on each report. 50% means you have no idea. You can also drag the yellow dots.', min: 0, max: 100, step: 5, d: 0, unit: '%' },
    { type: 'range', id: 'tb', label: 'Your trust in report B', help: '', min: 0, max: 100, step: 5, d: 0, unit: '%' },
  ],
  disabled: (s, id, { L }) => s.asked.length >= CASES[L].max || s.asked.includes(id.slice(4)),
  drag: (s, id, x) => ({ ...s, [id]: snap(clamp((x - 62) / 3, 0, 100), 5) }),
  act: (s, id, c) => (askBench.disabled(s, id, c) ? s : { ...s, asked: [...s.asked, id.slice(4)] }),
  draw(s, { L }) {
    const c = CASES[L];
    // One sheet, two columns: each answer of A stands beside the same answer of B.
    const heads = c.heads ?? [c.head, c.head], answer = (t) => `<span>${t}</span>${gauge(t)}`;
    const rows = Array.from({ length: c.max }, (_, i) => { const q = ASK[s.asked[i]]; return q ? `<div class="tk-pair in" role="group" aria-label="${q[1]} A: ${q[2]}. B: ${q[3]}."><p>${q[1]}</p><div>${answer(q[2])}</div><div>${answer(q[3])}</div></div>` : `<div class="tk-pair"><p>Question ${i + 1}, not asked yet</p><div><span class="nil">?</span></div><div><span class="nil">?</span></div></div>`; }).join('');
    // Both trust settings lie on the same scale, one above the other, so the gap between them shows.
    const scale = [['ta', 'A', 44], ['tb', 'B', 84]].map(([id, n, y]) => { const x = 62 + s[id] * 3; return txt(32, y + 5, n, 'tk-m', 'start') + line(62, y, 362, y, 'tk-axis') + line(62, y, x, y, 'tk-filled') + ball(id, x, y) + txt(428, y + 5, `${s[id]}%`, 'tk-m', 'end'); }).join('');
    const trust = `<svg class="tk-svg tk-sliders" viewBox="32 0 396 112" role="img" aria-label="Your trust on a scale from 0 to 100%: A ${s.ta}%, B ${s.tb}%." focusable="false">${txt(32, 14, 'your trust, from 0 to 100%', 'tk-s', 'start')}${scale}</svg>`;
    const a = ASK[s.asked.at(-1)], left = c.max - s.asked.length;
    return {
      stage: `<div class="tk-dossier"><div class="tk-pair head">${heads.map((h, i) => `<div><p>Report ${'AB'[i]}</p>${answer(h)}</div>`).join('')}<p>${c.note}. Bars run from 0 to 100%.</p></div>${rows}${trust}</div>`,
      read: a ? `“${a[1]}”: A says ${a[2]}, B says ${a[3]}. ${left} question${left === 1 ? '' : 's'} left.` : ['Two classmates make exactly the same claim. Which questions would separate them?', 'A looks better, and the test was on unseen data this time. Is that enough?', 'Both teams are careful, and neither is perfect. A hospital needs your advice.'][L],
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Both reports say 99%. Spend three questions, then show whom you believe.', tests: (s) => [T('You asked at least two questions', s.asked.length >= 2, `${s.asked.length}`), T('At least two answers really separate A from B', backing(s, 'A') >= 2, `${backing(s, 'A')}`), T('Your trust in the better-supported report is at least 30 points higher', s.ta - s.tb >= 30, `A ${s.ta}%, B ${s.tb}%`)] },
    { name: 'Challenge', task: 'This time A’s higher score comes from unseen data. One of these systems is still useless. You have only two questions to find out which.', hint: 'Imagine a system that answers “healthy” every single time. How could it score 97%?', tests: (s) => [T('You found evidence that exposes the useless system', backing(s, 'B') >= 1, `${backing(s, 'B')} useful`), T('Your trust gap points to the useful system, by 30 points or more', s.asked.length > 0 && s.tb - s.ta >= 30, `A ${s.ta}%, B ${s.tb}%`)] },
    { name: 'Your call', task: 'A hospital must decide today. The evidence points both ways, and experts would disagree. Take a position you can defend.', picks: [['Back report A', 'A', 'B', 'You backed A. What is the strongest thing B’s team could say against you, and how would you answer?'], ['Back report B', 'B', 'A', 'You backed B. What is the strongest thing A’s team could say against you, and how would you answer?']].map(([label, me, other, ask]) => ({ label, ask, tests: (s) => { const gap = (s.ta - s.tb) * (me === 'A' ? 1 : -1); return [T(`Your trust in ${me} is at least 20 points higher`, gap >= 20, `${signed(gap, 0)}`), T('At least two answers support your position', backing(s, me) >= 2, `${backing(s, me)}`), T('You also know at least one fact against it', backing(s, other) >= 1, `${backing(s, other)}`)]; } })).concat([{ label: 'Advise waiting', ask: 'You said “not yet”. Patients wait while you gather evidence. Name the one test you would run first, and the result that would change your mind.', tests: (s) => [T('You trust neither more than 60%', s.ta <= 60 && s.tb <= 60, `A ${s.ta}%, B ${s.tb}%`), T('You found a fact in favour of each', backing(s, 'A') >= 1 && backing(s, 'B') >= 1, `${backing(s, 'A')} and ${backing(s, 'B')}`), T('You used all four questions', s.asked.length === 4, `${s.asked.length}`)] }]) },
  ],
  sum: (s) => `${s.asked.length} asked  A ${s.ta}%  B ${s.tb}%`,
  kind: (s) => (s.asked.length ? `asked: ${[...s.asked].sort().map((id) => ASK[id][1].toLowerCase()).join(' + ')}` : 'asked nothing'),
};

/* ---------- 13 · luck or a real difference ---------- */
const SD13 = 5, MYST = [0, 4, 2], SEED13 = [3, 11, 120];
const range13 = (a) => { const m = mean(a), e = a.length > 1 ? (2 * sd(a)) / Math.sqrt(a.length) : 0; return { m, lo: m - e, hi: m + e, top: Math.max(...a) }; };
const draws = (seed, n, diff) => { const r = rng(seed), A = [], B = []; for (let i = 0; i < n; i++) { A.push(clamp(80 + gauss(r) * SD13, 60, 100)); B.push(clamp(80 + diff + gauss(r) * SD13, 60, 100)); } return { A, B, a: range13(A), b: range13(B) }; };
const exp13 = (s, L) => (L ? draws(SEED13[s.m], s['n' + s.m], MYST[s.m]) : draws(s.run * 7919 + 13, s.n, s.diff));
const SIM = (() => { const r = rng(2024); return Array.from({ length: 400 }, () => gauss(r)); })();
const spread13 = (n) => SD13 * Math.sqrt(2 / n);
const rule13 = (s) => { const k = spread13(s.rn), hit = (d) => SIM.filter((g) => d + g * k >= s.gap - 1e-9).length / 4; return { wolf: hit(0), catches: hit(3) }; };
const spent13 = (s) => s.n0 + s.n1 + s.n2;
const call13 = (s, k) => { const e = draws(SEED13[k], s['n' + k], MYST[k]); return s['c' + k] === (MYST[k] ? 1 : 2) && (!MYST[k] || e.b.lo > e.a.hi); };
// Dots in neat columns: each moves at most half a dot along the scale. The dots shrink only when the tallest column would not fit.
const stacks = (at, room, most = 4.5) => {
  for (let r = most; ; r -= 0.25) {
    const step = 2 * r + 0.8, n = {}, put = at.map((x) => { const c = Math.round(x / step); n[c] = (n[c] ?? 0) + 1; return [c * step, (n[c] - 1) * step]; });
    if (Math.max(...Object.values(n)) * step <= room || r <= 1.5) return { r, put };
  }
};
const luckBench = {
  init: { n: 5, diff: 3, run: 1, m: 0, n0: 0, n1: 0, n2: 0, c0: 0, c1: 0, c2: 0, rn: 5, gap: 0 },
  controls: [
    { type: 'range', id: 'n', on: (L) => L === 0, label: 'Trials of each setting', help: 'How many times A and B are each trained and tested.', min: 3, max: 100, step: 1, d: 0 },
    { type: 'range', id: 'diff', on: (L) => L === 0, label: 'True advantage of B', help: 'The secret truth. A real experimenter never sees this number.', min: 0, max: 8, step: 1, d: 0, unit: ' pts' },
    { type: 'buttons', on: (L) => L === 0, legend: 'Same settings, new luck', help: 'Runs the whole experiment again with fresh random results.', items: [['run', 'Repeat the experiment']] },
    { type: 'pick', id: 'm', on: (L) => L === 1, legend: 'Case on the table', help: 'Three pairs of settings. In some of them B is truly better, in others there is no difference.', options: [[0, 'Case 1'], [1, 'Case 2'], [2, 'Case 3']] },
    { type: 'buttons', on: (L) => L === 1, legend: 'Buy trials for this case', help: 'Each trial of A and B together costs 1. You have 180 for all three cases.', items: [['buy-5', '5 more'], ['buy-20', '20 more']] },
    ...[0, 1, 2].map((k) => ({ type: 'pick', id: 'c' + k, on: (L) => L === 1, legend: `Your verdict on case ${k + 1}`, name: 'Your verdicts', help: k ? '' : 'Your conclusion for each case. You may change it until you run the tests.', options: [[0, 'Undecided'], [1, 'B is better'], [2, 'No claim']] })),
    { type: 'range', id: 'rn', on: (L) => L === 2, label: 'Trials per setting', help: 'How much evidence your rule demands each time it is used.', min: 3, max: 100, step: 1, d: 0 },
    { type: 'range', id: 'gap', on: (L) => L === 2, label: 'Claim “B is better” when B leads by at least', help: 'The lead your rule needs before it speaks.', min: 0, max: 6, step: 0.25, d: 2, unit: ' pts' },
  ],
  disabled: (s, id) => id.startsWith('buy') && spent13(s) + Number(id.slice(4)) > 180,
  act: (s, id) => (id === 'run' ? { ...s, run: s.run + 1 } : luckBench.disabled(s, id) ? s : { ...s, ['n' + s.m]: s['n' + s.m] + Number(id.slice(4)) }),
  draw(s, { L }) {
    if (L === 2) {
      // Two worlds on one scale. Everything right of the rule is a claim: pink where it is false, green where it is true.
      const r = rule13(s), k = spread13(s.rn), lo = -13, hi = 16, X = (v) => 32 + ((v - lo) / (hi - lo)) * 396, gx = X(s.gap);
      const bins = (d) => { const b = Array((hi - lo) * 2).fill(0); SIM.forEach((g) => b[clamp(Math.floor((d + g * k - lo) * 2 + 1e-6), 0, b.length - 1)]++); return b; };
      const A = bins(0), B = bins(3), tall = Math.min(2.5, 84 / Math.max(...A, ...B));
      const lane = (y, b, name, c, v, what) => b.map((h, i) => { const a = X(lo + i / 2) + 0.4, e = X(lo + (i + 1) / 2) - 0.4, m = clamp(gx, a, e); return h ? rect(a, y - h * tall, m - a, h * tall, 'tk-col') + rect(m, y - h * tall, e - m, h * tall, `tk-col ${c}`) : ''; }).join('') + line(32, y, 428, y, 'tk-axis') + txt(32, y - 82, name, 'tk-m', 'start') + txt(428, y - 86, pct(v, 1), 'tk-v', 'end') + txt(428, y - 68, what, 'tk-s', 'end');
      const g = sheet(18, 10, 424, 302, 10) + lane(150, A, 'A and B are equal', 'neg', r.wolf, 'false claims') + lane(266, B, 'B is 3 points better', 'pos', r.catches, 'gains caught') +
        line(gx, 40, gx, 266, 'tk-claimline') + txt(gx - 9, 33, 'no claim', 'tk-s', 'end') + txt(gx + 9, 33, 'claim', 'tk-s inv', 'start') + [-12, -6, 0, 6, 12].map((v) => txt(X(v), 284, v ? signed(v, 0) : '0', 'tk-s')).join('') + txt(428, 302, 'B’s lead in one experiment (points)', 'tk-s', 'end');
      return { stage: svg(322, `Four hundred imagined experiments in each of two worlds. Your rule claims B is better in ${f(r.wolf, 1)}% of experiments with no difference and ${f(r.catches, 1)}% of experiments with a real 3 point difference.`, g), read: `Your rule speaks up when B leads by ${f(s.gap)} or more over ${s.rn} trials. It is fooled in ${pct(r.wolf, 1)} of cases with no difference, and catches a real 3 point gain ${pct(r.catches, 1)} of the time.` };
    }
    // A rises, B hangs, and their two likely ranges meet in the middle, where overlap or a gap is easy to see.
    const n = L ? s['n' + s.m] : s.n, X = (v) => 108 + ((clamp(v, 60, 100) - 60) / 40) * 308, t = n ? exp13(s, L) : null;
    const size = t && Math.min(...[t.A, t.B].map((d) => stacks(d.map(X), 72).r));
    const runs = (d, y, dir, c) => stacks(d.map(X), 72, size).put.map(([x, h]) => (c === 'pos' ? disc(x, y + dir * h, size, 'tk-run pos') : square(x, y + dir * h, size * 0.92, 'tk-run neg'))).join('');
    const range = (iv, y, c) => rect(X(iv.lo), y, X(iv.hi) - X(iv.lo), 14, `tk-span ${c}`, 3) + line(X(iv.m), y, X(iv.m), y + 14, 'tk-mean');
    const name = (y, nm, iv) => txt(32, y, nm, 'tk-v', 'start') + (iv ? txt(32, y + 20, 'average', 'tk-s', 'start') + txt(32, y + 37, f(iv.m, 1), 'tk-m', 'start') : '');
    let g = sheet(18, 10, 424, 278, 10) + [60, 70, 80, 90, 100].map((v) => line(X(v), 24, X(v), 242, 'tk-grid') + txt(X(v), 260, v, 'tk-s')).join('') + txt(428, 278, 'test accuracy (%)', 'tk-s', 'end') + name(42, 'A', t?.a) + name(188, 'B', t?.b);
    g += t ? txt(32, 130, 'likely', 'tk-s', 'start') + txt(32, 146, 'ranges', 'tk-s', 'start') + runs(t.A, 100, -1, 'pos') + runs(t.B, 166, 1, 'neg') + range(t.a, 115, 'pos') + range(t.b, 135, 'neg') : txt(X(80), 137, 'no trials yet', 'tk-s halo');
    const apart = t && (t.a.hi < t.b.lo || t.b.hi < t.a.lo), lead = t ? t.b.m - t.a.m : 0;
    return {
      stage: svg(298, t ? `Accuracy of ${n} trials each. A averages ${f(t.a.m, 1)}, B averages ${f(t.b.m, 1)}. Their likely ranges ${apart ? 'do not overlap' : 'overlap'}.` : 'No trials yet.', g) +
        chips([['B leads by', t ? signed(lead, 1) : '?'], ['likely ranges', t ? (apart ? 'apart' : 'overlap') : '?', apart ? 'ok' : ''], L ? ['trials left', String(180 - spent13(s))] : ['best single run', t.b.top > t.a.top ? 'B' : 'A']]),
      read: t ? `${L ? `Case ${s.m + 1}, ${n} trials` : `Experiment ${s.run}`}: A averages ${f(t.a.m, 1)}%, B averages ${f(t.b.m, 1)}%. The solid bars, each mean’s likely range, ${apart ? 'do not overlap.' : 'still overlap.'}` : `Case ${s.m + 1}: nothing measured yet. You have ${180 - spent13(s)} trials left for all three cases.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Fool yourself on purpose. Produce a convincing win for B when B is not better at all.', tests: (s) => { const t = exp13(s, 0); return [T('The true advantage of B is 0', s.diff === 0, `${s.diff} pts`), T('B’s average still beats A’s by 3 points or more', t.b.m - t.a.m >= 3, signed(t.b.m - t.a.m, 1))]; } },
    { name: 'Challenge', task: 'Three mystery cases, 180 trials to share. Give a verdict on each. “B is better” counts only if your evidence shows it.', hint: 'Start with a few trials of every case. An obvious winner needs no more. Save the big spending for the close one.', tests: (s) => [T('A verdict on every case', s.c0 && s.c1 && s.c2, `${[s.c0, s.c1, s.c2].filter(Boolean).length} of 3`), T('When you claim B is better, its likely range is clear of A’s', [0, 1, 2].some((k) => s['c' + k] === 1) && [0, 1, 2].every((k) => { if (s['c' + k] !== 1) return true; const e = draws(SEED13[k], s['n' + k], MYST[k]); return s['n' + k] > 1 && e.b.lo > e.a.hi; }), [0, 1, 2].some((k) => s['c' + k] === 1) ? '' : 'no claim made'), T('All three verdicts match the hidden truth', [0, 1, 2].every((k) => call13(s, k)), s.c0 && s.c1 && s.c2 ? ([0, 1, 2].every((k) => call13(s, k)) ? 'yes' : 'not all') : 'not yet')] },
    { name: 'Your call', task: 'Write a rule for when your team may say “B is better”. The picture uses it 400 times in two imagined worlds.', picks: [
      { label: 'Never cry wolf', tests: (s) => { const r = rule13(s); return [T('False claims: 1% or fewer', r.wolf <= 1, pct(r.wolf, 1)), T('Real gains caught: at least 50%', r.catches >= 50, pct(r.catches, 1)), T('60 trials or fewer per use', s.rn <= 60, `${s.rn}`)]; }, ask: 'Your rule almost never claims something false. Which good ideas does it throw away, and who loses by that?' },
      { label: 'Never miss a good idea', tests: (s) => { const r = rule13(s); return [T('Real gains caught: at least 97%', r.catches >= 97, pct(r.catches, 1)), T('False claims: 25% or fewer', r.wolf <= 25, pct(r.wolf, 1)), T('60 trials or fewer per use', s.rn <= 60, `${s.rn}`)]; }, ask: 'Your rule catches nearly every real gain and is often wrong. In which kind of work is that a fair price?' },
      { label: 'Fast and cheap', tests: (s) => { const r = rule13(s); return [T('15 trials or fewer per use', s.rn <= 15, `${s.rn}`), T('Mistakes of both kinds add up to 45% or less', r.wolf + 100 - r.catches <= 45, pct(r.wolf + 100 - r.catches, 1))]; }, ask: 'Your rule is quick and makes mistakes. What would you do after it says “yes”, before you told the public?' },
    ] },
  ],
  sum: (s, L) => (L === 0 ? `n ${s.n}  truth ${s.diff}  run ${s.run}` : L === 1 ? `${s.n0}/${s.n1}/${s.n2} trials  ${[s.c0, s.c1, s.c2].map((c) => ['?', 'B', '–'][c]).join(' ')}` : `n ${s.rn}  lead ${f(s.gap)}`),
  kind: (s, L) => (L === 0 ? `${s.n < 10 ? 'few' : s.n < 30 ? 'some' : 'many'} trials` : L === 1 ? `most trials on case ${[s.n0, s.n1, s.n2].indexOf(Math.max(s.n0, s.n1, s.n2)) + 1}` : `${s.rn <= 15 ? 'few' : s.rn <= 40 ? 'some' : 'many'} trials, ${s.gap < 1 ? 'small' : s.gap < 2.5 ? 'medium' : 'large'} lead`),
};

/* ---------- 14 · who does the average hide ---------- */
const skill = (own, other) => 50 + 49 * (1 - Math.exp(-(own + 0.12 * other) / 240)); // more labelled examples of a group, better results for it
const crowd = (s) => { const a = skill(s.na, s.nb), b = skill(s.nb, s.na), okA = Math.round(9 * a), okB = Math.round(b); return { a: okA / 9, b: okB, okA, okB, all: (okA + okB) / 10, cost: s.na + 3 * s.nb }; };
const budget14 = (s) => T('The bill is 1,000 credits or less', crowd(s).cost <= 1000, `${crowd(s).cost}`);
const crowdBench = {
  init: { na: 200, nb: 0 },
  controls: [
    { type: 'range', id: 'na', label: 'Examples collected from group A', help: '1 credit each. Group A is easy to reach.', min: 0, max: 1000, step: 10, d: 0 },
    { type: 'range', id: 'nb', label: 'Examples collected from group B', help: '3 credits each, because reaching this group means travel and translation.', min: 0, max: 600, step: 10, d: 0 },
  ],
  draw(s) {
    // One dot per person. Both groups stand 25 rows tall, so height is accuracy and width is how many people the group has.
    const k1 = (v) => v.toLocaleString('en-US'), c = crowd(s), q = 7.6, x0 = 32, y0 = 62, up = 8, bot = y0 + 25 * up, gB = x0 + 36 * q + 18;
    const block = (x, cols, ok, c) => Array.from({ length: cols * 25 }, (_, i) => { const px = x + ((i % cols) + 0.5) * q, py = bot - (Math.floor(i / cols) + 0.5) * up, k = i < ok ? c : 'miss'; return c === 'pos' ? disc(px, py, 3, `tk-who ${k}`) : rect(px - 2.8, py - 2.8, 5.6, 5.6, `tk-who ${k}`, 1); }).join('');
    const names = (x, nm, size, v, bad) => txt(x, 34, pct(v), 'tk-v') + txt(x, 52, `${bad} wrong`, 'tk-s') + txt(x, bot + 20, nm, 'tk-m') + txt(x, bot + 37, `${size} people`, 'tk-s');
    const ya = bot - (c.all / 100) * 25 * up, right = gB + 4 * q, full = Math.max(1000, c.cost), W = (v) => (v / full) * 396, lim = 32 + W(1000);
    let g = sheet(18, 10, 424, 306, 10) + block(x0, 36, c.okA, 'pos') + block(gB, 4, c.okB, 'neg') + names(x0 + 18 * q, 'group A', 900, c.a, 900 - c.okA) + names(gB + 2 * q, 'group B', 100, c.b, 100 - c.okB);
    g += [[gB - 16, gB - 2], [right + 2, right + 12]].map(([a, b]) => line(a, ya, b, ya, 'tk-avg')).join('') + txt(right + 16, ya + 4, 'average', 'tk-s', 'start');
    g += sheet(18, 332, 424, 80, 10) + txt(32, 356, 'credits spent', 'tk-m', 'start') + txt(428, 356, `${k1(c.cost)}${c.cost > 1000 ? ', overspent' : ''}`, 'tk-m', 'end') + rect(32, 367, 396, 10, 'tk-trough', 2) + rect(32, 367, W(s.na), 10, 'tk-span pos', 2) + rect(32 + W(s.na) + (s.nb && s.na ? 1 : 0), 367, W(3 * s.nb) - (s.nb && s.na ? 1 : 0), 10, 'tk-span neg', 2) + line(lim, 364, lim, 380, 'tk-mean');
    g += txt(32, 399, `A ${k1(s.na)}`, 'tk-s', 'start') + txt(104, 399, `B ${k1(3 * s.nb)}`, 'tk-s', 'start') + txt(lim, 399, 'limit 1,000', 'tk-s', lim < 340 ? 'start' : 'end');
    return {
      stage: `<p class="tk-headline"><strong>${f(c.all, 1)}%</strong><span>overall accuracy<br>the number on the poster</span></p>` +
        svg(422, `One dot per person, 1000 in total. Group A ${c.okA} of 900 correct. Group B ${c.okB} of 100 correct. ${c.cost} of 1,000 credits spent.`, g),
      read: `The poster says ${f(c.all, 1)}%. Group A gets ${pct(c.a)}, group B gets ${pct(c.b)}. The bill is ${c.cost} of 1,000 credits.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'The marketing team wants a headline of 94% or more, and does not ask about anything else. Give them one, then look at who paid for it.', tests: (s) => { const c = crowd(s); return [T('Headline accuracy is 94% or more', c.all >= 94, pct(c.all, 1)), budget14(s), T('The headline hides a gap of at least 20 points', c.a - c.b >= 20, `${f(c.a - c.b, 0)} points`)]; } },
    { name: 'Challenge', task: 'Keep the headline respectable and close the gap, with the same budget.', hint: 'The last 200 examples of group A hardly change anything. What would the same credits buy for group B?', tests: (s) => { const c = crowd(s); return [T('Headline accuracy is 86% or more', c.all >= 86, pct(c.all, 1)), T('The gap between the groups is 8 points or less', Math.abs(c.a - c.b) <= 8, `${f(Math.abs(c.a - c.b), 1)} points`), budget14(s)]; } },
    { name: 'Your call', task: 'People disagree about what “fair” means. Choose a meaning, spend the 1,000 credits by it, and be ready to defend it.', picks: [
      { label: 'The most people served', tests: (s) => { const c = crowd(s); return [T('Headline accuracy is 95% or more', c.all >= 95, pct(c.all, 1)), budget14(s)]; }, ask: 'You served the largest number of people. What would you say to a person from group B, face to face?' },
      { label: 'Nobody left far behind', tests: (s) => { const c = crowd(s); return [T('Both groups reach at least 80%', Math.min(c.a, c.b) >= 80, `lowest ${pct(Math.min(c.a, c.b), 1)}`), budget14(s)]; }, ask: 'You spent most of the money on one person in ten. How would you defend that to someone from group A who got a wrong answer?' },
      { label: 'Equal results for both', tests: (s) => { const c = crowd(s); return [T('The gap is 1.5 points or less', Math.abs(c.a - c.b) <= 1.5, `${f(Math.abs(c.a - c.b), 1)} points`), T('Nobody is below 75%', Math.min(c.a, c.b) >= 75, `lowest ${pct(Math.min(c.a, c.b), 1)}`), budget14(s)]; }, ask: 'You could make both groups equal by making group A worse. Is that fair? Say when equal is not the same as good.' },
    ] },
  ],
  sum: (s) => `A ${s.na}  B ${s.nb}  ${f(crowd(s).all, 1)}%  gap ${f(crowd(s).a - crowd(s).b, 0)}`,
  kind: (s) => { const p = (3 * s.nb) / Math.max(1, crowd(s).cost); return p < 0.15 ? 'nearly all money on A' : p < 0.5 ? 'most money on A' : p < 0.7 ? 'an even split of the money' : 'most money on B'; },
};

/* ---------- 15 · design the experiment ---------- */
const FACT = { epochs: 'Training time', lr: 'Learning rate', data: 'Data and split', seeds: 'Starting weights' };
const SIZES = [2, 4, 8];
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
  [!s.epochs, 'The bigger networks also trained for longer.'], [!s.lr, 'The learning rate changed too.'], [!s.data, 'Each size saw different data.'],
  [!s.seeds, 'Each size started from different random weights.'], [s.n < 5, s.n < 5 ? `Luck: only ${s.n} run${s.n > 1 ? 's' : ''} per size.` : 'Luck: too few runs per size.'], [!!s.metric, 'It measures fit to seen data, not new data.'],
];
const rivals = (s) => objections(s).filter(([on]) => on);
const means15 = (s) => (s.done ? runLab(s, s.done).map(mean) : null);
const clean = (s) => T('The sceptic has no objections left', !!s.done && !rivals(s).length, s.done ? `${rivals(s).length} left` : 'not run');
// Spread dots sideways from a centre line without overlap: each keeps its exact height.
const swarm = (at, r) => {
  const put = [];
  return at.map((y) => {
    const near = put.filter(([q]) => Math.abs(q - y) < 2 * r), tries = [0, ...near.flatMap(([q, h]) => { const e = Math.sqrt(4 * r * r - (q - y) ** 2) + 0.01; return [h + e, h - e]; })];
    const h = tries.filter((t) => near.every(([q, k]) => Math.hypot(q - y, k - t) >= 2 * r - 1e-6)).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    put.push([y, h]); return h;
  });
};
const labBench = {
  init: { epochs: 0, lr: 0, data: 0, seeds: 1, metric: 1, n: 1, run: 0, done: 0, wins: [0, 0, 0], claim: 0, ship: 0 },
  controls: [
    ...Object.entries(FACT).map(([id, label], i) => ({ type: 'pick', id, legend: label, name: 'Training time, learning rate, data, starting weights', help: i ? '' : 'For each of these four, decide whether all three networks get the same treatment.', options: [[1, 'Same for all'], [0, 'Let it vary']], row: true })),
    { type: 'pick', id: 'metric', legend: 'Measure accuracy on', help: 'Examples the network has learned from, or examples it has never seen.', options: [[0, 'New data'], [1, 'Training data']], row: true },
    { type: 'range', id: 'n', label: 'Runs for each size', help: 'Each run costs computer time, and there are three sizes.', min: 1, max: 20, step: 1, d: 0 },
    { type: 'buttons', legend: 'When the design is ready', help: 'Trains every network and plots one dot for each run. Changing the design clears the plot.', items: [['run', 'Run the experiment']] },
    { type: 'pick', id: 'claim', on: (L) => L === 1, legend: 'What you will claim', help: 'The sentence you are willing to sign after seeing the result.', options: [[1, 'Bigger is clearly better'], [2, 'Size hardly matters here'], [3, 'I cannot tell yet']] },
    { type: 'pick', id: 'ship', on: (L) => L === 2, legend: 'The size you recommend', help: 'The network you would put in the product.', options: [[2, '2 nodes'], [4, '4 nodes'], [8, '8 nodes']] },
  ],
  after: (s, id) => (['run', 'claim', 'ship'].includes(id) ? s : { ...s, done: 0, wins: [0, 0, 0] }),
  act(s) { const run = s.run + 1, m = runLab(s, run).map(mean), w = [...s.wins]; w[m.indexOf(Math.max(...m))]++; return { ...s, run, done: run, wins: w }; },
  draw(s) {
    // One dot per run on a shared scale; the dark bar is the average. Green marks the highest average.
    const Y = (v) => 262 - ((clamp(v, 65, 100) - 65) / 35) * 178, res = s.done ? runLab(s, s.done) : null, m = res?.map(mean), win = m ? m.indexOf(Math.max(...m)) : -1, rv = rivals(s);
    let r15 = 4.5, side = res?.map((a) => swarm(a.map(Y), r15 + 0.4));
    while (res && r15 > 2 && Math.max(...side.flat().map(Math.abs)) + r15 > 48) { r15 -= 0.25; side = res.map((a) => swarm(a.map(Y), r15 + 0.4)); }
    let g = sheet(18, 10, 424, 314, 10) + txt(32, 34, `accuracy on ${s.metric ? 'seen' : 'new'} data (%)`, 'tk-s', 'start') + txt(32, 64, 'average', 'tk-s', 'start') + [70, 80, 90, 100].map((v) => line(64, Y(v), 428, Y(v), 'tk-grid') + txt(55, Y(v) + 4, v, 'tk-s', 'end')).join('') + line(64, 262, 428, 262, 'tk-axis');
    SIZES.forEach((n, i) => {
      const x = 126 + i * 122;
      g += txt(x, 64, res ? `${f(m[i], 1)}%` : '?', 'tk-v');
      if (res) g += line(x - 56, Y(m[i]), x + 56, Y(m[i]), 'tk-avg15') + res[i].map((v, k) => disc(x + side[i][k], Y(v), r15, `tk-trial ${i === win ? 'top' : ''}`)).join('');
      g += Array.from({ length: n }, (_, k) => disc(x + (k - (n - 1) / 2) * 13, 282, 4.5, 'tk-node')).join('') + txt(x, 309, `${n} nodes`, 'tk-m');
    });
    if (!res) g += txt(248, Y(85) + 4, 'not run yet', 'tk-s');
    else g += names(428, 34, [['top average', (x, y) => disc(x, y, 4.5, 'tk-trial top')]]);
    return {
      stage: svg(334, res ? `Results: mean accuracy ${m.map((v) => f(v, 1)).join(', ')} for 2, 4 and 8 hidden nodes.` : 'An empty chart with a column each for 2, 4 and 8 hidden nodes.', g) +
        `<div class="tk-critic ${rv.length ? '' : 'ok'}"><p>${rv.length ? 'A sceptic could say' : 'The sceptic has run out of objections'}</p><ul>${objections(s).map(([on, t]) => (on ? `<li>${t}</li>` : `<li class="off"><s>${t}</s><span class="tk-sr"> Answered.</span></li>`)).join('')}</ul></div>`,
      read: res ? `${s.metric ? 'Training' : 'New-data'} accuracy: ${m.map((v, i) => `${SIZES[i]} nodes ${f(v, 1)}%`).join(', ')}. This design has now been run ${add5(s.wins)} time${add5(s.wins) === 1 ? '' : 's'}, and 2, 4, 8 nodes came top ${s.wins.join(', ')} times.` : `Design not run yet. ${rv.length || 'No'} objection${rv.length === 1 ? '' : 's'} could be raised against it.`,
    };
  },
  levels: [
    { name: 'Warm-up', task: 'Be the villain. Design an experiment that “proves” 8 nodes are far better, and notice how easy it is.', tests: (s) => { const m = means15(s); return [T('The experiment has been run', !!s.done, s.done ? 'yes' : 'not yet'), T('8 nodes beat 2 nodes by at least 5 points', !!m && m[2] - m[0] >= 5, m ? signed(m[2] - m[0], 1) : '?'), T('The sceptic has at least two good objections', rivals(s).length >= 2, `${rivals(s).length}`)]; } },
    { name: 'Challenge', task: 'Now be honest. Leave the sceptic speechless on a small budget, and sign only a claim that your own results support.', hint: 'Differences of 1 or 2 points are about the size of the wobble between runs. Would you bet on them?', tests: (s) => { const m = means15(s), gap = m ? Math.max(...m) - Math.min(...m) : 0, top = m ? m[2] - Math.max(m[0], m[1]) : 0; return [clean(s), T('30 runs or fewer in total', 3 * s.n <= 30, `${3 * s.n}`), T('Your claim fits your results', !!m && (s.claim === 1 ? top >= 3 : s.claim === 2 ? gap < 3 : s.claim === 3 ? gap >= 3 && top < 3 : false), s.claim ? (m ? `largest gap ${f(gap, 1)}` : 'not run') : 'no claim yet')]; } },
    { name: 'Your call', task: 'Somebody has to choose a network for the product. Decide what “best” means, then recommend one size.', picks: [
      { label: 'It must fit a tiny device', tests: (s) => { const m = means15(s); return [clean(s), T('You recommend 2 nodes', s.ship === 2, s.ship ? `${s.ship}` : 'none yet'), T('2 nodes come within 3 points of the best', !!m && Math.max(...m) - m[0] <= 3, m ? f(Math.max(...m) - m[0], 1) : '?')]; }, ask: 'You gave up a little accuracy for size. How much would you give up before you changed your mind, and who should set that limit?' },
      { label: 'Only the top score counts', tests: (s) => { const m = means15(s); return [clean(s), T('At least 15 runs for each size', s.n >= 15, `${s.n}`), T('You recommend the size with the highest average', !!m && s.ship === SIZES[m.indexOf(Math.max(...m))], s.ship ? `${s.ship}` : 'none yet')]; }, ask: 'Your winner leads by a small amount. Would you still recommend it if a repeat experiment crowned another size?' },
      { label: 'Others must be able to repeat it', tests: (s) => [clean(s), T('The same clean design was run at least three times', !rivals(s).length && add5(s.wins) >= 3, `${add5(s.wins)}`), T('The size you recommend came top in most of them', s.ship > 0 && s.wins[SIZES.indexOf(s.ship)] * 2 > add5(s.wins), s.ship ? `${s.wins[SIZES.indexOf(s.ship)]} of ${add5(s.wins)}` : 'none yet')], ask: 'Write down everything a stranger would need to repeat your result. What did you almost forget?' },
    ] },
  ],
  sum: (s) => `${6 - rivals(s).length}/6 answered  ${s.n} runs  ${s.done ? `8−2: ${signed(means15(s)[2] - means15(s)[0], 1)}` : 'not run'}`,
  kind: (s, L) => (L === 2 ? `recommends ${s.ship} nodes` : L === 1 ? `claim: ${['none', 'bigger is better', 'size hardly matters', 'cannot tell'][s.claim]}` : `left uncontrolled: ${rivals(s).length}`),
};

export const BENCHES = {
  'weighted-sum': weightedSum, 'sigmoid-at-zero': sigmoidBench, 'step-vs-sigmoid': stepBench, 'and-boundary': andBench, 'positive-rescaling': copyBench,
  'perceptron-update': learnBench, 'xor-hand-network': surgeryBench, 'output-weight-gradient': gradBench, 'linear-depth-no-xor': depthBench, 'hidden-features': spaceBench,
  'train-test-gap': fitBench, 'report-held-out': askBench, 'repeated-trials': luckBench, 'underrepresented-group': crowdBench, 'control-hidden-nodes': labBench,
};
export const show = (c, v) => f(Number(v), c.d ?? 0) + (c.unit ?? '');
// The state a level starts from, and the tests that judge it.
export const begin = (b, L) => ({ ...structuredClone(b.init), ...structuredClone(b.levels[L].start ?? {}) });
export const judge = (b, s, L, P) => { const v = b.levels[L]; return (v.picks ? v.picks[P].tests : v.tests)(s); };
