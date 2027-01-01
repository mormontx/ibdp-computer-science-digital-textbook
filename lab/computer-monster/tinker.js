// Wires the tinkering benches to the page: controls, dragging, experiments, notes.
// Everything a student writes stays in this browser (localStorage) and is never sent.
import { BENCHES, show } from './benches.js';

const KEY = 'neural-networks-lab:computer-monster-tinker:v1';
const store = (() => {
  const blank = { done: {}, notes: {}, guess: {}, checks: {} };
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    for (const k of Object.keys(blank)) if (s && typeof s[k] === 'object' && s[k]) blank[k] = s[k];
  } catch { /* start fresh */ }
  return blank;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode: keep going */ } };

const roots = [...document.querySelectorAll('[data-bench]')];
const total = roots.length * 3;
const painters = [];

function paintTotal() {
  const n = Object.values(store.done).reduce((t, a) => t + a.length, 0);
  document.querySelectorAll('[data-tinker-total]').forEach((e) => { e.textContent = String(n); });
  document.querySelectorAll('[data-tinker-bar]').forEach((e) => { e.style.width = `${Math.round((n / total) * 100)}%`; });
}

for (const root of roots) {
  const id = root.dataset.bench, bench = BENCHES[id], card = root.closest('.qm-card');
  const stage = root.querySelector('[data-stage]'), read = root.querySelector('[data-read]');
  const items = [...root.querySelectorAll('[data-mission]')], steps = root.querySelector('[data-steps]');
  let state = structuredClone(bench.init), prev = null, memory = {};
  const done = () => (Array.isArray(store.done[id]) ? store.done[id] : (store.done[id] = []));

  const paintMissions = (fresh = []) => {
    const d = done();
    items.forEach((li, i) => {
      li.classList.toggle('is-done', d.includes(i));
      li.classList.toggle('is-fresh', fresh.includes(i));
      li.querySelector('[data-mission-state]').textContent = d.includes(i) ? 'Done. ' : '';
    });
    steps.dataset.steps = String(d.length);
    root.querySelector('[data-mission-count]').textContent = `${d.length} of 3`;
  };
  const paint = () => {
    const out = bench.draw(state);
    stage.innerHTML = out.stage;
    read.textContent = out.read;
    for (const c of bench.controls) {
      if (c.type === 'range') {
        const el = root.querySelector(`[data-set="${c.id}"]`);
        el.value = String(state[c.id]);
        el.style.setProperty('--at', `${((state[c.id] - c.min) / (c.max - c.min)) * 100}%`);
        el.setAttribute('aria-valuetext', show(c, state[c.id]));
        root.querySelector(`[data-show="${c.id}"]`).textContent = show(c, state[c.id]);
      } else if (c.type === 'pick') {
        root.querySelectorAll(`[data-set="${c.id}"]`).forEach((el) => { el.checked = Number(el.value) === state[c.id]; });
      }
    }
    if (bench.disabled) root.querySelectorAll('.tk-controls [data-act]').forEach((b) => { b.disabled = bench.disabled(state, b.dataset.act); });
  };
  const change = (next, by) => {
    prev = state;
    state = bench.after ? bench.after(next, by) : next;
    const d = done(), fresh = [];
    bench.missions.forEach((test, i) => { if (test(state, prev, memory) && !d.includes(i)) { d.push(i); fresh.push(i); } });
    paint();
    if (fresh.length) { save(); paintMissions(fresh); paintTotal(); }
  };

  root.addEventListener('input', (e) => {
    const el = e.target.closest('[data-set]');
    if (el) change({ ...state, [el.dataset.set]: Number(el.value) }, el.dataset.set);
  });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-tinker-reset]')) { state = structuredClone(bench.init); prev = null; memory = {}; paint(); return; }
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled) change(bench.act(state, el.dataset.act), el.dataset.act);
  });
  if (bench.drag) {
    let grip = null, offset = [0, 0], from = null;
    const at = (e) => { const s = stage.querySelector('svg'), m = s.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; };
    stage.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('[data-drag]');
      if (!h) return;
      grip = h.dataset.drag;
      from = state;
      const [x, y] = at(e), c = h.querySelector('circle.tk-grip');
      offset = [c.cx.baseVal.value - x, c.cy.baseVal.value - y];
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-dragging');
      e.preventDefault();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!grip) return;
      const [x, y] = at(e);
      change(bench.drag(state, grip, x + offset[0], y + offset[1], from), grip);
    });
    const drop = () => { grip = null; stage.classList.remove('is-dragging'); };
    stage.addEventListener('pointerup', drop);
    stage.addEventListener('pointercancel', drop);
    // A touch that starts on a handle moves the handle, not the page.
    stage.addEventListener('touchstart', (e) => { if (e.target.closest('[data-drag]')) e.preventDefault(); }, { passive: false });
  }

  // Prediction, written explanation and self-check.
  card.querySelectorAll('[data-guess]').forEach((el) => {
    el.checked = store.guess[id] === el.value;
    el.addEventListener('change', () => { store.guess[id] = el.value; save(); });
  });
  const note = card.querySelector('[data-note]'), saved = card.querySelector('[data-note-state]');
  if (typeof store.notes[id] === 'string') note.value = store.notes[id];
  const words = () => { const n = note.value.trim().split(/\s+/).filter(Boolean).length; saved.textContent = n ? `${n} word${n === 1 ? '' : 's'} · saved in this browser` : 'Nothing written yet'; };
  note.addEventListener('input', () => { store.notes[id] = note.value; save(); words(); });
  words();
  const checks = [...card.querySelectorAll('[data-check]')];
  checks.forEach((el, i) => {
    el.checked = Array.isArray(store.checks[id]) && store.checks[id].includes(i);
    el.addEventListener('change', () => { store.checks[id] = checks.flatMap((c, k) => (c.checked ? [k] : [])); save(); });
  });

  root.querySelectorAll('[data-tinker-enhance]').forEach((e) => { e.hidden = false; });
  paint();
  paintMissions();
  painters.push(() => {
    state = structuredClone(bench.init); prev = null; memory = {};
    card.querySelectorAll('[data-guess], [data-check]').forEach((el) => { el.checked = false; });
    paint(); paintMissions();
  });
}
paintTotal();

// "Reset progress" clears experiments, predictions and self-checks, but never the written answers.
document.querySelector('[data-quiz-reset]')?.addEventListener('click', () => {
  store.done = {}; store.guess = {}; store.checks = {};
  save();
  painters.forEach((p) => p());
  paintTotal();
  const n = document.querySelector('[data-reset-note]');
  if (n) n.textContent = 'Progress reset. Your written explanations are kept.';
});
