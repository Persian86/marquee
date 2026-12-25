/* Marquee — how the app is laid out on this screen (saved per device) */
'use strict';

// Android TVs give a web page a small, zoomed-in canvas (often only 960 wide), so a layout made for a living room
// can end up with everything oversized. The size setting asks for a wider canvas instead, and the edge setting keeps
// things clear of the picture edge on TVs that crop it.
const TvLayout = (() => {
  const SIZES = { small: ['Small', 1600], medium: ['Medium', 1280], large: ['Large', 1120], xlarge: ['Extra large', 960] };
  const EDGES = { none: ['None', 0], small: ['Small', 16], medium: ['Medium', 32], large: ['Large', 48] };
  const MODES = { auto: ['Automatic'], tv: ['TV'], standard: ['Standard'] };
  const isTv = /MarqueeTV|Web0S/.test(navigator.userAgent);
  const canResize = /Android/.test(navigator.userAgent) && Math.max(screen.width, screen.height) >= 720;
  const meta = document.querySelector('meta[name="viewport"]');
  const original = meta?.content;
  const pick = (table, value, fallback) => (Object.hasOwn(table, value) ? value : fallback);
  const get = () => {
    const s = store.get('mq_tv_layout', {}) || {};
    return { mode: pick(MODES, s.mode, 'auto'), size: pick(SIZES, s.size, 'medium'), edge: pick(EDGES, s.edge, 'none') };
  };
  const on = () => { const { mode } = get(); return mode === 'tv' || (mode === 'auto' && isTv); };
  function apply() {
    const s = get(), active = on();
    document.body.classList.toggle('tv-layout', active);
    document.body.style.setProperty('--tv-edge', `${active ? EDGES[s.edge][1] : 0}px`);
    if (!meta || !canResize) return;
    const width = SIZES[s.size][1], scale = (screen.width / width).toFixed(4);
    const next = active ? `width=${width}, initial-scale=${scale}, minimum-scale=${scale}, maximum-scale=${scale}, viewport-fit=cover` : original;
    if (meta.content !== next) meta.content = next;
  }
  function set(change) { store.set('mq_tv_layout', { ...get(), ...change }); apply(); }

  const choice = (key, title, help, table) => `<div class="list-item tv-choice"><div class="grow"><div class="t">${title}</div><div class="s">${help}</div></div>
    <div class="seg" id="tv${key[0].toUpperCase()}${key.slice(1)}" role="group" aria-label="${title}">${Object.entries(table).map(([k, [label]]) => `<button data-tvk="${key}" data-tvv="${k}">${label}</button>`).join('')}</div></div>`;
  const rows = () => choice('mode', 'Layout', 'Automatic uses the TV layout on a TV and the standard one everywhere else', MODES)
    + (canResize ? choice('size', 'Size', 'Smaller fits more posters on the screen', SIZES) : '')
    + choice('edge', 'Screen edge', 'Add a gap if your TV cuts off the edges of the picture', EDGES);
  function wire(root) {
    const draw = () => {
      const s = get();
      $$('[data-tvk]', root).forEach(b => {
        const chosen = s[b.dataset.tvk] === b.dataset.tvv;
        b.classList.toggle('on', chosen); b.setAttribute('aria-pressed', chosen);
        b.closest('.tv-choice').hidden = b.dataset.tvk !== 'mode' && !on();
      });
    };
    $$('[data-tvk]', root).forEach(b => b.onclick = () => { set({ [b.dataset.tvk]: b.dataset.tvv }); draw(); b.scrollIntoView({ block: 'nearest' }); });
    draw();
  }
  function open() {
    const m = modal(`<h2>TV layout</h2><div id="tvLayoutRows">${rows()}</div><button class="btn primary" id="tvDone" style="margin-top:18px">Done</button>`);
    m.el.classList.add('tv-layout-modal');
    wire(m.el);
    $('#tvDone', m.el).onclick = m.close;
  }
  apply();
  return { isTv, on, get, set, rows, wire, open };
})();
