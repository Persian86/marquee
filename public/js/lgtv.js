/* Marquee — LG TV remote. Does nothing anywhere else. */
'use strict';
(() => {
  if (!/Web0S/.test(navigator.userAgent)) return;
  const sys = window.webOSSystem || window.PalmSystem;
  const press = key => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  const atHome = () => !document.querySelector('.modal-wrap, .lightbox') && ['', '#/', '#/who'].includes(location.hash.split('?')[0]);
  // LG sends Back and the playback buttons as numbers with no name
  addEventListener('keydown', e => {
    if (!e.isTrusted) return;
    const p = window.__player;
    if (e.keyCode === 461) {
      if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.target.blur();
      else if (atHome()) { if (sys?.platformBack) sys.platformBack(); else window.close(); }
      else press('GoBack');
    } else if (p && e.keyCode === 415) p.resume();
    else if (p && e.keyCode === 19) p.pause();
    else if (p && e.keyCode === 413) p.stop();
    else if (p && e.keyCode === 412) p.seek(Math.max(0, p.cur() - 10));
    else if (p && e.keyCode === 417) p.seek(p.cur() + 30);
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  // ---------- staying up to date ----------
  // An LG TV keeps Marquee open in the background for days, so an update would never show. On coming back to it,
  // check whether the server has a newer version and start fresh if so (never while something is playing).
  let loaded = null;
  async function fresh() {
    try {
      const v = (await (await fetch('/sw.js', { cache: 'no-store' })).text()).match(/SHELL_CACHE = '([^']+)'/)?.[1];
      if (!v) return;
      if (loaded && v !== loaded && !window.__player) return location.reload();
      loaded = loaded || v;
    } catch {}
  }
  fresh();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh(); });
  document.addEventListener('webOSRelaunch', fresh);

  // ---------- Nebula TV home screen ----------
  const LINK = 'mq_tvlink';
  if (new URLSearchParams(location.search).has('tvlink')) { sessionStorage.setItem(LINK, '1'); history.replaceState(null, '', '/' + location.hash); }
  // Asked for from Nebula TV: once a profile is chosen, give the home screen a key that can only read this profile's feeds
  async function linkHome() {
    if (!sessionStorage.getItem(LINK) || !me) return;
    sessionStorage.removeItem(LINK);
    try {
      const { token } = await api('/api/app-tokens', { body: { kind: 'widget', name: 'Nebula TV' } });
      const Bridge = window.WebOSServiceBridge || window.PalmServiceBridge;
      const b = window.__tvBridge = new Bridge();
      b.onservicecallback = m => { if (JSON.parse(m).returnValue === false) toast('Couldn’t open Nebula TV'); };
      b.call('luna://com.webos.applicationManager/launch', JSON.stringify({ id: 'com.persian86.nebulatv', params: { marquee: { server: location.origin, token } } }));
    } catch (e) { toast(`Couldn’t link the home screen: ${e.message}`); }
  }
  setInterval(linkHome, 1500);
  // Marquee was already open and Nebula TV asked for something
  document.addEventListener('webOSRelaunch', () => {
    let p = {}; try { p = JSON.parse(sys.launchParams || '{}'); } catch {}
    if (/^\d+$/.test(String(p.play || ''))) go(`#/play/${p.play}`);
    if (p.link) { sessionStorage.setItem(LINK, '1'); go('#/who'); me = null; }
  });
})();
