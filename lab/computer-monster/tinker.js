// Wires the challenges to the page: briefing, levels, controls, dragging, tests, attempts, notes.
// Everything a student does or writes stays in this browser (localStorage) and is never sent.
import { BENCHES, show, begin, judge } from './benches.js';

const KEY = 'neural-networks-lab:computer-monster-tinker:v2', OLD = KEY.replace('v2', 'v1');
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? {}; } catch { return {}; } };
const store = (() => {
  const blank = { done: {}, notes: {}, guess: {}, checks: {}, tab: {}, pick: {}, tries: {}, kinds: {}, held: {} }, saved = read(KEY), old = read(OLD);
  for (const k of Object.keys(blank)) if (saved[k] && typeof saved[k] === 'object') blank[k] = saved[k];
  blank.notes = { ...(old.notes && typeof old.notes === 'object' ? old.notes : {}), ...blank.notes }; // keep what was written in the earlier version
  return blank;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode: keep going */ } };
const list = (o, k) => (Array.isArray(o[k]) ? o[k] : (o[k] = []));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const scrollTo = (e, block) => e.scrollIntoView({ block, behavior: calm.matches ? 'auto' : 'smooth' });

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
  const $ = (s) => root.querySelector(s), stage = $('[data-stage]'), readout = $('[data-read]'), rows = $('[data-tests]'), verdict = $('[data-verdict]');
  const tabs = [...root.querySelectorAll('[data-tab]')], ask = card.querySelector('[data-ask]');
  let tab = [0, 1, 2].includes(store.tab[id]) ? store.tab[id] : -1, state, tall = 0, grip = null, ran = null;
  const L = () => Math.max(0, tab), P = () => (L() === 2 && bench.levels[2].picks[store.pick[id]] ? store.pick[id] : null);
  const ctx = () => ({ L: L(), P: P() }), slot = () => `${id}:${L()}`, ready = () => L() < 2 || P() !== null;
  state = begin(bench, L());

  const paint = () => {
    const out = bench.draw(state, ctx());
    stage.innerHTML = out.stage;
    readout.textContent = out.read;
    // The readout may grow but never shrinks, so controls stay put under a finger.
    readout.style.minHeight = '';
    tall = Math.max(tall, readout.offsetHeight);
    readout.style.minHeight = `${tall}px`;
    if (grip) stage.querySelector(`[data-drag="${grip}"]`)?.classList.add('is-held');
    for (const c of bench.controls) {
      if (c.type === 'range') {
        const e = $(`[data-set="${c.id}"]`);
        e.value = String(state[c.id]);
        e.style.setProperty('--at', `${((state[c.id] - c.min) / (c.max - c.min)) * 100}%`);
        e.setAttribute('aria-valuetext', show(c, state[c.id]));
        $(`[data-show="${c.id}"]`).textContent = show(c, state[c.id]);
      } else if (c.type === 'pick') root.querySelectorAll(`[data-set="${c.id}"]`).forEach((e) => { e.checked = Number(e.value) === state[c.id]; });
    }
    if (bench.disabled) root.querySelectorAll('.tk-controls [data-act]').forEach((b) => { b.setAttribute('aria-disabled', String(bench.disabled(state, b.dataset.act, ctx()))); });
  };

  // The test list shows what will be checked before the first run, and what was found after it.
  const paintTests = () => {
    rows.replaceChildren();
    if (!ready()) { rows.append(el('li', 'wait', 'Choose a position first. Each one is judged by different tests.')); return; }
    (ran ?? judge(bench, state, L(), P())).forEach((t) => {
      const li = el('li', ran ? (t.ok ? 'ok' : 'no') : '');
      li.append(el('span', 'tk-mark', ran ? (t.ok ? '✓' : '✕') : ''), el('span', 'tk-what', t.t));
      if (ran) li.append(el('span', 'tk-got', t.got || (t.ok ? 'yes' : 'no')), el('span', 'tk-sr', t.ok ? ' Passed.' : ' Not passed.'));
      rows.append(li);
    });
  };
  const paintAttempts = () => {
    const a = list(store.tries, slot()), k = list(store.kinds, slot()), box = $('[data-attempts]');
    box.replaceChildren();
    a.forEach((t) => {
      const b = el('button', t.ok ? 'ok' : ''), li = el('li');
      b.type = 'button';
      b.append(el('span', 'tk-mark', t.ok ? '✓' : ''), el('span', 'tk-what', t.sum), el('span', 'tk-got', `${t.n}/${t.of}`));
      b.setAttribute('aria-label', `Load attempt: ${t.sum}, ${t.n} of ${t.of} tests passed`);
      b.addEventListener('click', () => { state = { ...begin(bench, L()), ...structuredClone(t.s) }; if (L() === 2 && t.P !== null) { store.pick[id] = t.P; save(); } ran = null; frame(); });
      li.append(b); box.append(li);
    });
    $('[data-attempts-none]').hidden = a.length > 0;
    $('[data-kinds]').textContent = k.length ? `${k.length} different approach${k.length === 1 ? '' : 'es'} passed` : 'Select one to load it again';
  };
  // Everything that depends on the tab or the chosen position.
  const frame = () => {
    const on = tab >= 0, d = list(store.done, id), lv = bench.levels[L()], p = P();
    root.classList.toggle('is-brief', !on);
    tabs.forEach((t, i) => {
      const sel = i - 1 === tab;
      t.setAttribute('aria-selected', String(sel)); t.tabIndex = sel ? 0 : -1;
      if (sel) t.parentElement.scrollLeft = t.offsetLeft - 60;
      t.classList.toggle('is-done', d.includes(i - 1));
      const s = t.querySelector('[data-tab-state]'); if (s) s.textContent = d.includes(i - 1) ? ' ✓' : '';
    });
    root.querySelectorAll('[data-brief]').forEach((e) => { e.hidden = on; });
    root.querySelectorAll('[data-level]').forEach((e) => { e.hidden = !on; });
    if (on) {
      $('[data-panel]').setAttribute('aria-labelledby', `tk-tab-${id}-${tab}`);
      $('[data-level-name]').textContent = ['Warm-up', 'Challenge', 'Your call'][tab];
      $('[data-task]').textContent = lv.task;
      $('[data-picks]').hidden = !lv.picks;
      root.querySelectorAll('[data-pick]').forEach((e) => { e.checked = Number(e.value) === p; });
      const held = list(store.held, id);
      root.querySelectorAll('[data-pick-state]').forEach((e, i) => { e.textContent = held.includes(i) ? ' ✓' : ''; });
      const hint = $('[data-hint]'); hint.hidden = !lv.hint; $('[data-hint-text]').textContent = lv.hint ?? '';
      bench.controls.forEach((c, i) => { $(`[data-control="${i}"]`).hidden = !!c.on && !c.on(tab); });
      $('[data-run]').setAttribute('aria-disabled', String(!ready()));
    }
    const pos = tab === 2 && p !== null ? lv.picks[p] : null;
    ask.hidden = !pos;
    if (pos) { ask.querySelector('strong').textContent = `Your position: ${pos.label}.`; ask.querySelector('span').textContent = pos.ask; }
    verdict.hidden = !ran;
    paint(); paintTests(); if (on) paintAttempts();
  };
  const open = (t) => { if (t === tab) return; tab = t; store.tab[id] = t; save(); state = begin(bench, L()); ran = null; tall = 0; $('[data-hint]').open = false; frame(); };

  const change = (next, by) => {
    state = bench.after ? bench.after(next, by) : next;
    if (ran) { ran = null; verdict.hidden = true; paintTests(); }
    paint();
  };

  // Beside the controls the drawing is pinned. Shrink it a little, never below its drawn size, if that lets the whole column fit the window;
  // if it is still too tall, pin it by its lower edge, so that scrolling always reaches all of it.
  const view = $('.tk-view'), BAR = 58, GAP = 12;
  const fit = () => {
    if (!view.offsetHeight) return;
    const pic = stage.querySelector('.tk-svg:not(.tk-sliders)'), room = innerHeight - BAR - GAP;
    let tallView = view.offsetHeight;
    if (pic) {
      const box = pic.viewBox.baseVal, full = Math.min(pic.clientWidth, parseFloat(getComputedStyle(pic).maxWidth) || Infinity) * box.height / box.width;
      const rest = view.offsetHeight - pic.getBoundingClientRect().height, high = Math.floor(clampTo(room - rest, Math.min(full, Math.max(full * 0.7, box.height)), full));
      view.style.setProperty('--fit', `${high}px`);
      tallView = rest + high;
    }
    view.style.setProperty('--pin', `${Math.min(BAR, innerHeight - GAP - tallView)}px`);
  };
  new ResizeObserver(fit).observe(view);
  addEventListener('resize', fit);

  const button = (text, go) => { const b = el('button', 'tk-next', text); b.type = 'button'; b.addEventListener('click', go); return b; };
  const run = () => {
    if (!ready()) return;
    const lv = bench.levels[tab], res = judge(bench, state, tab, P()), n = res.filter((t) => t.ok).length, ok = n === res.length, d = list(store.done, id), sum = bench.sum(state, tab);
    ran = res;
    const a = list(store.tries, slot());
    if (a[0]?.sum !== sum || a[0]?.P !== P()) a.unshift({ s: structuredClone(state), P: P(), ok, n, of: res.length, sum });
    a.length = Math.min(a.length, 6);
    const kinds = list(store.kinds, slot()), kind = bench.kind(state, tab), fresh = ok && !kinds.includes(kind);
    if (fresh) kinds.push(kind);
    if (ok && !d.includes(tab)) d.push(tab);
    if (ok && tab === 2 && !list(store.held, id).includes(P())) store.held[id].push(P());
    save(); frame(); paintTotal();
    const head = el('p', 'tk-verdict-h', ok ? (tab === 2 ? 'Your position holds up.' : 'All tests passed.') : `${n} of ${res.length} tests passed.`), body = el('p'), more = el('p'), acts = el('div', 'tk-acts');
    if (!ok) body.textContent = a.filter((t) => !t.ok).length >= 3 && lv.hint ? 'Look at the first test that failed, change one thing and run again. There is a hint under the task if you want it.' : 'Look at the first test that failed. Change one thing, predict what it will do, and run again.';
    else if (tab === 2) {
      const left = lv.picks.length - store.held[id].length;
      body.textContent = lv.picks[P()].ask;
      more.textContent = left ? 'You could also defend another position. It needs a different design.' : 'You have now made every position work. Which one do you believe?';
      acts.append(button('Write my answer', () => { const t = card.querySelector('[data-note]'); scrollTo(t.closest('.tk-explain'), 'start'); t.focus({ preventScroll: true }); }));
    } else {
      const g = card.querySelector('[data-guess]:checked')?.nextElementSibling.textContent;
      body.textContent = `${fresh ? `Your approach: ${kind}. ` : ''}${tab ? 'Other designs pass too. Can you find one that works for a different reason?' : g ? `Before you started you predicted “${g}”. Would you still say that?` : 'Other designs pass too. Can you find one?'}`;
      acts.append(button(tab ? 'Go to Your call' : 'Go to the challenge', () => { open(tab + 1); root.querySelector(`#tk-tab-${id}-${tab}`).focus({ preventScroll: true }); scrollTo(root, 'start'); }));
    }
    verdict.className = `tk-verdict ${ok ? 'ok' : ''}`;
    verdict.replaceChildren(head, body, ...(more.textContent ? [more] : []), acts);
    const r = rows.getBoundingClientRect();
    if (r.bottom > innerHeight || r.top < 60) scrollTo($('[data-results]'), r.height > innerHeight * 0.6 ? 'start' : 'nearest');
  };

  root.addEventListener('input', (e) => {
    const c = e.target.closest('[data-set]');
    if (!c) return;
    stage.classList.remove('is-act');
    change({ ...state, [c.dataset.set]: Number(c.value) }, c.dataset.set);
  });
  root.querySelectorAll('[data-pick]').forEach((e) => e.addEventListener('change', () => { store.pick[id] = Number(e.value); save(); ran = null; if (bench.fresh) state = begin(bench, 2); frame(); }));
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => open(i - 1));
    t.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: 3 }[e.key];
      if (to === undefined || !tabs[to]) return;
      e.preventDefault(); open(to - 1); tabs[to].focus();
    });
  });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-start]')) { open(0); tabs[1].focus({ preventScroll: true }); scrollTo(root, 'start'); return; }
    if (e.target.closest('[data-run]')) { run(); return; }
    if (e.target.closest('[data-tinker-reset]')) { state = begin(bench, L()); ran = null; frame(); return; }
    const a = e.target.closest('[data-act]');
    if (!a || tab < 0 || a.getAttribute('aria-disabled') === 'true') return;
    stage.classList.add('is-act');
    change(bench.act(state, a.dataset.act, ctx()), a.dataset.act);
    // On a phone the result can be far above the button that asked for it.
    if (a.dataset.act === 'run' && stage.firstElementChild.getBoundingClientRect().bottom < 120) scrollTo(stage, 'start');
  });
  if (bench.drag) {
    let offset = [0, 0], from = null;
    const at = (e) => { const s = stage.querySelector('svg'), m = s.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; };
    stage.addEventListener('pointerdown', (e) => {
      if (grip || tab < 0 || !e.target.closest('[data-drag]')) return;
      // Touch areas may overlap, so take the nearest handle.
      const gap = (g) => { const r = g.querySelector('.tk-grip').getBoundingClientRect(); return Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY); };
      const h = [...stage.querySelectorAll('[data-drag]')].sort((a, b) => gap(a) - gap(b))[0];
      h.classList.add('is-held');
      grip = h.dataset.drag;
      from = state;
      const [x, y] = at(e), c = h.querySelector('circle.tk-grip');
      offset = [c.cx.baseVal.value - x, c.cy.baseVal.value - y];
      stage.setPointerCapture(e.pointerId);
      stage.classList.remove('is-act');
      stage.classList.add('is-dragging');
      e.preventDefault();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!grip) return;
      const [x, y] = at(e);
      change(bench.drag(state, grip, x + offset[0], y + offset[1], from), grip);
    });
    const drop = () => { grip = null; stage.querySelector('.is-held')?.classList.remove('is-held'); stage.classList.remove('is-dragging'); };
    stage.addEventListener('pointerup', drop);
    stage.addEventListener('pointercancel', drop);
    // A touch that starts on a handle moves the handle, not the page.
    stage.addEventListener('touchstart', (e) => { if (tab >= 0 && e.target.closest('[data-drag]')) e.preventDefault(); }, { passive: false });
  }

  // Prediction, written explanation and self-check.
  card.querySelectorAll('[data-guess]').forEach((e) => {
    e.checked = store.guess[id] === e.value;
    e.addEventListener('change', () => { store.guess[id] = e.value; save(); });
  });
  const note = card.querySelector('[data-note]'), saved = card.querySelector('[data-note-state]');
  if (typeof store.notes[id] === 'string') note.value = store.notes[id];
  const words = () => { const n = note.value.trim().split(/\s+/).filter(Boolean).length; saved.textContent = n ? `${n} word${n === 1 ? '' : 's'} · saved in this browser` : 'Nothing written yet'; };
  note.addEventListener('input', () => { store.notes[id] = note.value; save(); words(); });
  words();
  const checks = [...card.querySelectorAll('[data-check]')];
  checks.forEach((e, i) => {
    e.checked = Array.isArray(store.checks[id]) && store.checks[id].includes(i);
    e.addEventListener('change', () => { store.checks[id] = checks.flatMap((c, k) => (c.checked ? [k] : [])); save(); });
  });

  root.querySelectorAll('[data-tinker-enhance]').forEach((e) => { e.hidden = false; });
  root.classList.add('is-live');
  frame();
  let wide = root.offsetWidth;
  addEventListener('resize', () => { if (root.offsetWidth !== wide) { wide = root.offsetWidth; tall = 0; paint(); } });
  painters.push(() => {
    tab = -1; state = begin(bench, 0); ran = null;
    card.querySelectorAll('[data-guess], [data-check]').forEach((e) => { e.checked = false; });
    frame();
  });
}
paintTotal();

// "Reset progress" clears levels, attempts, predictions and self-checks, but never the written answers.
document.querySelector('[data-quiz-reset]')?.addEventListener('click', () => {
  for (const k of Object.keys(store)) if (k !== 'notes') store[k] = {};
  save();
  painters.forEach((p) => p());
  paintTotal();
  const n = document.querySelector('[data-reset-note]');
  if (n) n.textContent = 'Progress reset. Your written explanations are kept.';
});
