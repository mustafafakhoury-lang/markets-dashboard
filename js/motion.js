/* Qimto motion, shared by the public pages (js/app.js) and My Qimto (js/my.js).
   Every effect is short, explains a change, never delays data, and is skipped with reduced motion. */
(function (g) {
  'use strict';
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GLIDE = 'cubic-bezier(.2,.8,.2,1)';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- FLIP: keyed elements start where they were and glide to where they are now
  const rects = (box, key) => new Map([...box.querySelectorAll(`[${key}]`)].map(el => [el.getAttribute(key), el.getBoundingClientRect()]));
  function flip(box, key, before, skip) {
    if (calm() || !box) return;
    box.querySelectorAll(`[${key}]`).forEach(el => {
      if (el === skip) return;
      const a = before.get(el.getAttribute(key)); if (!a) return;
      const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > .5 || Math.abs(dy) > .5) el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 320, easing: GLIDE });
    });
  }

  // ---- Delete collapse: the item folds away; then `done` changes the data and redraws, and the rest close the gap
  function fold(el, box, key, done) {
    if (!el || calm()) { done(); return; }
    const before = rects(box, key);
    el.style.pointerEvents = 'none';
    el.animate([{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'scaleY(.6) translateY(-6px)', filter: 'blur(3px)' }],
      { duration: 190, easing: GLIDE, fill: 'forwards' }).finished.then(() => { done(); flip(box, key, before); }, done);
  }

  // ---- Number odometer: each digit rolls from its old value to its new one, then the plain text comes back
  // Used only on headline figures; `from` is the text shown before the redraw.
  const DIGITS = [...'0123456789'].map(d => `<span>${d}</span>`).join('');
  function roll(el, from) {
    if (!el) return;
    const to = el.textContent;
    if (calm() || !from || from === to || !/\d/.test(from) || !/\d/.test(to)) return;
    const a = [...from].reverse(), b = [...to].reverse(); // align from the right, where the units are
    let n = 0;
    const html = b.map((ch, i) => {
      if (!/\d/.test(ch)) return `<span class="odo-c">${esc(ch)}</span>`;
      const old = /\d/.test(a[i] || '') ? +a[i] : 0, now = +ch;
      if (old === now) return `<span class="odo-c">${ch}</span>`;
      n++;
      return `<span class="odo-d" style="--from:${old};--to:${now};--i:${n}"><span class="odo-s">${DIGITS}</span></span>`;
    }).reverse().join('');
    if (!n) return;
    el.setAttribute('aria-label', to);
    el.innerHTML = `<span class="odo" aria-hidden="true">${html}</span>`;
    el.querySelectorAll('.odo-d').forEach(d => { d.getBoundingClientRect(); d.classList.add('go'); });
    clearTimeout(el._odo);
    el._odo = setTimeout(() => { if (el.querySelector('.odo')) { el.textContent = to; el.removeAttribute('aria-label'); } }, 1100);
  }

  // ---- A tick that draws itself: the circle closes, then the check draws
  const TICK = '<svg class="tick" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.25" pathLength="1"/><path d="M6.2 10.3l2.6 2.6 5-5.5" pathLength="1"/></svg>';

  // ---- Toast stack: notices pile up with the newest in front; hovering or focusing the pile spreads it out.
  // Each notice keeps its own Undo and its own timer, paused while the pile is open.
  let pile = null;
  const items = [];
  function box() {
    if (pile && pile.isConnected) return pile;
    pile = document.createElement('div'); pile.className = 'toasts'; pile.setAttribute('role', 'status'); pile.setAttribute('aria-live', 'polite');
    document.body.append(pile);
    const open = v => { pile.classList.toggle('open', v); items.forEach(t => v ? t.pause() : t.resume()); };
    pile.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(true); });
    pile.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pile.contains(document.activeElement)) open(false); });
    pile.addEventListener('focusin', () => open(true));
    pile.addEventListener('focusout', e => { if (!pile.contains(e.relatedTarget)) open(false); });
    return pile;
  }
  function order() { items.forEach((t, i) => t.el.style.setProperty('--i', items.length - 1 - i)); }
  function toast(msg, opt = {}) {
    const p = box(), el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${opt.ok ? TICK : ''}<span class="toast-t">${esc(msg)}</span>${opt.undo ? '<button class="undo-btn" type="button">Undo</button>' : ''}`;
    const t = { el, left: opt.ms || (opt.undo ? 6000 : 4000), at: 0, timer: 0 };
    t.pause = () => { if (!t.timer) return; clearTimeout(t.timer); t.timer = 0; t.left -= Date.now() - t.at; };
    t.resume = () => { if (t.timer || t.gone) return; t.at = Date.now(); t.timer = setTimeout(t.close, Math.max(t.left, 1500)); };
    t.close = () => {
      if (t.gone) return; t.gone = true; clearTimeout(t.timer);
      const i = items.indexOf(t); if (i >= 0) items.splice(i, 1);
      const bye = () => { el.remove(); order(); if (!items.length) p.classList.remove('open'); };
      if (calm()) bye(); else { el.classList.add('out'); setTimeout(bye, 180); }
      order();
    };
    if (opt.undo) el.querySelector('.undo-btn').addEventListener('click', () => { t.close(); opt.undo(); });
    items.push(t); p.append(el);
    while (items.length > 4) items[0].close();
    order();
    if (p.classList.contains('open')) t.pause(); else t.resume();
    return t;
  }
  const closeAll = () => items.slice().forEach(t => t.close());

  // ---- Theme wipe: the new theme spreads out from the control that was used, like ink
  function wipe(from, apply) {
    if (!from || calm() || !document.startViewTransition || document.hidden) { apply(); return; }
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(apply);
    vt.ready.then(() => document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: Math.min(900, 380 + reach / 3), easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  }

  // ---- Swipe actions (touch): a row slides left and its action stretches in behind it; far enough runs it.
  // The row's own button stays, so nothing depends on the gesture.
  function swipe(root, sel, label, run) {
    if (!root || root._swipe) return; root._swipe = true;
    let s = null;
    root.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      const row = e.target.closest(sel); if (!row || e.target.closest('button,a,input,select')) return;
      s = { row, x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId };
    });
    root.addEventListener('pointermove', e => {
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; } if (dx > -12) return;
        s.on = true; s.row.classList.add('swiping');
        s.bg = document.createElement('span'); s.bg.className = 'swipe-act'; s.bg.setAttribute('aria-hidden', 'true'); s.bg.textContent = label; s.row.append(s.bg); }
      s.dx = Math.max(-160, Math.min(0, dx + 12));
      const far = s.dx < -96;
      s.row.style.setProperty('--sx', s.dx + 'px'); s.bg.classList.toggle('far', far);
    }, { passive: true });
    const end = () => {
      if (!s) return; const x = s; s = null;
      if (!x.on) return;
      const far = x.dx < -96;
      x.row.classList.remove('swiping');
      if (far) { run(x.row); return; }
      x.row.style.setProperty('--sx', '0px');
      setTimeout(() => { x.bg && x.bg.remove(); x.row.style.removeProperty('--sx'); }, 220);
    };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  }

  // ---- Sliding indicator: one shape per group (CSS .sl::before) glides to the selected item
  function slide(box, sel) {
    if (!box || box.classList.contains('sl')) return;
    box.classList.add('sl');
    let placed = false;
    const place = () => {
      const a = box.querySelector(sel);
      if (!a || !box.offsetWidth || !a.offsetWidth) { box.style.setProperty('--io', '0'); placed = false; box.classList.remove('sl-live'); return; }
      let x = 0, y = 0, e = a; while (e && e !== box) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
      const s = box.style; s.setProperty('--ix', x + 'px'); s.setProperty('--iy', y + 'px'); s.setProperty('--iw', a.offsetWidth + 'px'); s.setProperty('--ih', a.offsetHeight + 'px'); s.setProperty('--io', '1');
      if (!placed) { placed = true; requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('sl-live'))); }
    };
    new MutationObserver(place).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed', 'aria-selected', 'hidden'] });
    new ResizeObserver(place).observe(box);
    place();
  }

  g.Motion = { calm, GLIDE, rects, flip, fold, roll, toast, closeAll, TICK, wipe, swipe, slide };
})(typeof globalThis !== 'undefined' ? globalThis : this);
