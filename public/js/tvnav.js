/* Marquee — getting around with a TV remote: moving, scrolling, choosing and coming back to where you were.
   Only used while the TV layout is on; every other screen keeps the simpler arrow-key handling in boot.js. */
'use strict';
const TvNav = (() => {
  const FOCUSABLE = 'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), [tabindex="0"]';
  const on = () => TvLayout.on();
  const scope = () => document.querySelector('.modal-wrap:last-of-type .modal') || document.querySelector('.modal-wrap .modal') || document.querySelector('.lightbox') || document;
  const seen = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };

  function focus(el) {
    el.focus({ preventScroll: true });
    if (el.closest('.topbar')) return scrollTo(0, 0);
    // Keep the chosen thing mid-screen, so there is always something to see above and below it
    el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.8 ? 'nearest' : 'center', inline: 'center', behavior: 'auto' });
  }
  /** Scrolls the page (or the open window) a step. False when it is already at the end. */
  function scrollStep(root, dir) {
    const box = root === document ? document.scrollingElement : root;
    const before = box.scrollTop;
    box.scrollTop += (dir === 'down' ? 1 : -1) * Math.round(innerHeight * 0.4);
    return box.scrollTop !== before;
  }
  const gap = (a1, a2, b1, b2) => Math.max(0, b1 - a2, a1 - b2);

  function move(dir) {
    const root = scope();
    const cur = root.contains(document.activeElement) && document.activeElement !== document.body && document.activeElement.matches(FOCUSABLE) && seen(document.activeElement) ? document.activeElement : null;
    if (!cur) return start(true) || ((dir === 'down' || dir === 'up') && scrollStep(root, dir));
    const a = cur.getBoundingClientRect(), across = dir === 'left' || dir === 'right';
    // Scrolled on past the chosen thing to read something: come back the same way before moving on
    if ((dir === 'up' && a.bottom < 0) || (dir === 'down' && a.top > innerHeight)) return scrollStep(root, dir);
    let best = null, bestScore = Infinity, box = null;
    for (const el of root.querySelectorAll(FOCUSABLE)) {
      if (el === cur) continue;
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      let score;
      if (across) { // stay on the same line
        if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < Math.min(a.height, b.height) * 0.3) continue;
        const d = dir === 'right' ? b.left - a.left : a.right - b.right;
        if (d < 4) continue;
        score = d + Math.abs((b.top + b.bottom - a.top - a.bottom) / 2);
      } else { // nearest line first, then whatever is closest to straight up or down
        const d = dir === 'down' ? b.top - a.bottom : a.top - b.bottom;
        if (d < -Math.min(a.height, b.height) * 0.4) continue;
        if (dir === 'down' ? b.top <= a.top : b.bottom >= a.bottom) continue;
        score = Math.max(0, d) + gap(a.left, a.right, b.left, b.right) * 0.2 + Math.abs((b.left + b.right - a.left - a.right) / 2) * 0.01;
      }
      if (score < bestScore && seen(el)) { bestScore = score; best = el; box = b; }
    }
    if (across) { if (best) focus(best); return; }
    // The next button is a long way off, or there isn't one: scroll so everything in between can be read
    const away = !best ? Infinity : dir === 'down' ? box.top - innerHeight : -box.bottom;
    if (away > innerHeight * 0.3 && scrollStep(root, dir)) return;
    if (best) focus(best);
  }

  // ---------- where to start, and where you were ----------
  const spots = new Map(); // page address -> { href, index }
  let back = false, wait = 0;
  const key = () => location.hash || '#/';
  function remember() {
    const el = document.activeElement, main = document.querySelector('#main');
    if (!main?.contains(el) || !el.matches('a[href]')) return;
    const line = el.closest('.tv-line');
    spots.set(key(), { href: el.getAttribute('href'), index: line ? +line.dataset.from + [...line.children].indexOf(el) : 0 });
    if (spots.size > 40) spots.delete(spots.keys().next().value);
  }
  function start(anything) {
    if (location.hash.startsWith('#/play')) return false;
    const main = document.querySelector('#main') || document.querySelector('#app');
    if (!main) return false;
    const was = back && spots.get(key());
    let el = was && [...main.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === was.href);
    if (was && !el && !anything) return false; // still loading
    for (const s of ['.hero .btn.primary', '.detail-head .btn.primary', '.settings-tile', '.who-grid button', '.kids-grid .card', '.grid .card', '.scroller .card']) {
      if (el) break;
      el = [...main.querySelectorAll(s)].find(seen);
    }
    if (!el) { // a settings page: its first control. Never a typing box, which would pop up the TV's keyboard
      el = [...main.querySelectorAll('#s .panel:not([hidden])')].flatMap(p => [...p.querySelectorAll(FOCUSABLE)]).find(x => seen(x) && !typing(x));
      if (!el && anything) el = [...main.querySelectorAll(FOCUSABLE)].find(x => seen(x) && !typing(x));
    }
    if (!el) return false;
    focus(el);
    if (el.closest('.hero, .detail-head') || (!was && el.closest('#s'))) scrollTo(0, 0);
    return true;
  }
  function arrive() {
    clearInterval(wait);
    if (!on()) return;
    let tries = 0;
    wait = setInterval(() => {
      const el = document.activeElement;
      const idle = !el || el === document.body || el.matches('.page-title');
      if (!idle || document.querySelector('.modal-wrap') || (start(tries > 12) || ++tries > 25)) { clearInterval(wait); back = false; }
    }, 120);
  }
  addEventListener('hashchange', arrive);
  document.addEventListener('click', e => { if (on() && e.target.closest('a[href]')) { e.target.closest('a[href]').focus({ preventScroll: true }); remember(); back = false; } }, true);

  // ---------- drop-downs as a full list (TV browsers don't reliably open them with OK) ----------
  const typing = el => el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|file|color)$/.test(el.type));
  function choose(select) {
    const label = select.getAttribute('aria-label') || select.closest('.list-item')?.querySelector('.t')?.textContent || select.closest('.field')?.querySelector('label, span')?.textContent || 'Choose one';
    const m = modal(`<h2>${esc(label)}</h2><div class="tv-options">${[...select.options].map((o, i) => `<button data-i="${i}" class="${o.selected ? 'on' : ''}" ${o.disabled ? 'disabled' : ''}><span>${esc(o.textContent)}</span>${o.selected ? ICON.check : ''}</button>`).join('')}</div>`,
      { onClose: () => { if (select.isConnected) focus(select); } });
    m.el.classList.add('tv-choose');
    m.el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
      const changed = select.selectedIndex !== +b.dataset.i;
      select.selectedIndex = +b.dataset.i;
      m.close();
      if (changed) { select.dispatchEvent(new Event('input', { bubbles: true })); select.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    setTimeout(() => { const b = m.el.querySelector('.on') || m.el.querySelector('button'); if (b) focus(b); }, 70);
  }

  // ---------- a wall of posters ----------
  // However many films there are, only the lines around the screen exist on the page. Each line is placed once and never
  // moves, so stepping down costs the TV one new line of posters rather than a check of every film in the library.
  const AHEAD = 2;
  function wall(grid, items, render) {
    const lines = new Map(), wanted = back ? spots.get(key())?.index || 0 : 0;
    let cols = 1, height = 0, top = 0, frame = 0;
    grid.classList.add('tv-wall');
    const line = n => {
      const el = document.createElement('div');
      el.className = 'tv-line'; el.dataset.from = n * cols;
      el.style.cssText = `top:${n * height}px;grid-template-columns:repeat(${cols},minmax(0,1fr))`;
      el.innerHTML = items.slice(n * cols, (n + 1) * cols).map(render).join('').replace(/ loading="lazy"/g, '');
      grid.append(el); lines.set(n, el);
      return el;
    };
    function show(from, to) {
      const last = Math.ceil(items.length / cols) - 1;
      from = Math.max(0, from); to = Math.min(last, to);
      for (const [n, el] of lines) if ((n < from || n > to) && !el.contains(document.activeElement)) { el.remove(); lines.delete(n); }
      for (let n = from; n <= to; n++) if (!lines.has(n)) line(n);
    }
    const update = () => { frame = 0; if (grid.isConnected) show(Math.floor((scrollY - top) / height) - AHEAD, Math.floor((scrollY + innerHeight - top) / height) + AHEAD); };
    function build() {
      if (!grid.isConnected) return;
      lines.forEach(el => el.remove()); lines.clear();
      const em = parseFloat(getComputedStyle(document.body).fontSize), gap = em * 1.4, min = Math.max(150, Math.min(230, innerWidth * 0.116));
      cols = Math.max(2, Math.floor((grid.clientWidth + gap) / (min + gap)));
      height = 0; height = Math.ceil(line(0).offsetHeight + em * 1.7);
      grid.style.height = `${Math.ceil(items.length / cols) * height}px`;
      top = grid.getBoundingClientRect().top + scrollY;
      const n = Math.floor(wanted / cols);
      if (n) show(n - AHEAD, n + AHEAD); else update();
    }
    if (!items.length) return;
    build();
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', build);
    onLeave(() => { removeEventListener('scroll', onScroll); removeEventListener('resize', build); cancelAnimationFrame(frame); });
  }

  arrive();
  return { wall, on, move, choose, arrive, leaving() { back = true; } };
})();
