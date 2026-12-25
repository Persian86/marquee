/* Marquee — app-style icon tiles, from Adam's "flat dark" phone icon set: one bright colour on a black squircle.
   Use tileIcon('film') for an SVG string. The small line icons in core.js (ICON) are still used inside buttons. */
'use strict';
const TILES = (() => {
  const W = '#fff', K = '#121216', T = 'fill="none"';
  const COL = {
    amber: ['#ffc94d', '#f59a00'], blue: ['#5aa8ff', '#1f5fe8'], sky: ['#7fd6ff', '#2a8cff'], teal: ['#2ee0d0', '#0b8f9e'],
    green: ['#45e07a', '#12a150'], red: ['#ff7a7a', '#e0322f'], orange: ['#ffa040', '#ff5a1f'], pink: ['#ff8cc8', '#e0367f'],
    purple: ['#c07bff', '#7a2cff'], slate: ['#b8c0cc', '#5c6677'], gold: ['#ffd86b', '#e08a00'],
  };
  // name: [colour, shape, detail drawn on top]
  const G = {
    marquee: ['amber', `<rect x="3" y="5" width="18" height="12.5" rx="2.2"/><path ${T} stroke-width="2.2" d="M8 20.5h8M12 17.5v3"/>`, `<path d="M6.4 8h0M9.2 8h0M12 8h0M14.8 8h0M17.6 8h0M6.4 14.5h0M9.2 14.5h0M12 14.5h0M14.8 14.5h0M17.6 14.5h0" stroke="${K}" stroke-width="1.6"/><path d="M10.7 9.4v3.8l3.2-1.9z" fill="${W}"/>`],
    film: ['red', '<rect x="3.5" y="9" width="17" height="11.5" rx="2"/><path d="M3.3 8.6l15.4-4.5 1 3-15.4 4.5z"/>', `<path d="M7.5 7.3l2.2 2.2M12 6l2.2 2.2" stroke="${K}" stroke-width="1.1"/><path d="M10.5 12.5v4.8l4.2-2.4z" fill="${W}"/>`],
    tv: ['blue', `<rect x="2.6" y="4.5" width="18.8" height="13.5" rx="2.5"/><path ${T} stroke-width="2.3" d="M8 21h8"/>`, `<path d="M10.2 8v6.5l5.4-3.25z" fill="${W}"/>`],
    music: ['green', `<path ${T} stroke-width="2.4" d="M9 17.5V5.8l10-2.3v12"/><path d="M9 5.8l10-2.3v3.5L9 9.3z"/><circle cx="6.5" cy="17.5" r="2.8"/><circle cx="16.5" cy="15.5" r="2.8"/>`, ''],
    podcast: ['purple', `<circle cx="12" cy="10" r="2.8"/><path ${T} stroke-width="2.4" d="M12 13.5v7M7.8 14.2a6 6 0 1 1 8.4 0M5 17a9.5 9.5 0 1 1 14 0"/>`, ''],
    photo: ['pink', `<path ${T} stroke-width="2" d="M3.5 16V5.5a2 2 0 0 1 2-2H17"/><rect x="6.5" y="6.5" width="14.5" height="13.5" rx="2"/>`, `<path d="M8 17.5l3.5-3.5 3 3 2-2 3 3" ${T} stroke="${W}" stroke-width="1.3"/><circle cx="16.3" cy="10.3" r="1.2" fill="${W}"/>`],
    camera: ['sky', '<rect x="2.5" y="6.5" width="13.5" height="11" rx="2.5"/><path d="M16 10.5l5.5-3v9L16 13.5z"/>', `<circle cx="7" cy="10" r="1.1" fill="${W}"/>`],
    bookmark: ['orange', '<path d="M6 4.5A1.7 1.7 0 0 1 7.7 2.8h8.6A1.7 1.7 0 0 1 18 4.5v16.7l-6-4.4-6 4.4z"/>', `<path d="M12 6.3l1.1 2.3 2.5.3-1.9 1.7.5 2.5-2.2-1.2-2.2 1.2.5-2.5-1.9-1.7 2.5-.3z" fill="${W}"/>`],
    stack: ['purple', '<path d="M12 2.8l9.5 4.7L12 12.2 2.5 7.5z"/><path d="M4.6 10.8L12 14.5l7.4-3.7 2.1 1.2L12 16.7 2.5 12z" opacity=".75"/><path d="M4.6 15.3L12 19l7.4-3.7 2.1 1.2L12 21.2l-9.5-4.7z" opacity=".5"/>', ''],
    plus: ['green', '<rect x="3" y="3" width="18" height="18" rx="4.5"/>', `<path d="M12 7.3v9.4M7.3 12h9.4" stroke="${W}" stroke-width="2.4"/>`],
    ticket: ['gold', '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5v2a2.5 2.5 0 0 0 0 5v2a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5v-2a2.5 2.5 0 0 0 0-5z"/>', `<path d="M15.5 7v10" stroke="${K}" stroke-width="1" stroke-dasharray="1.2 1.3"/><path d="M9 9.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" fill="${W}"/>`],
    heart: ['pink', '<path d="M12 20.8S3.3 15.5 3.3 9.3a4.6 4.6 0 0 1 8.7-2.2 4.6 4.6 0 0 1 8.7 2.2c0 6.2-8.7 11.5-8.7 11.5z"/>', ''],
    download: ['teal', `<rect x="3.5" y="14" width="17" height="6.5" rx="2"/><path ${T} stroke-width="2.5" d="M12 3v9M8 8.6l4 4 4-4"/>`, `<circle cx="16.8" cy="17.2" r=".9" fill="${W}"/>`],
    remote: ['sky', '<rect x="7.5" y="2.8" width="9" height="18.4" rx="4.5"/>', `<circle cx="12" cy="8" r="2.2" fill="${W}"/><circle cx="12" cy="13.5" r="1" fill="${K}"/><circle cx="12" cy="16.6" r="1" fill="${K}"/>`],
    users: ['orange', '<circle cx="8.5" cy="8.5" r="3.4"/><path d="M2.3 19.5a6.2 6.2 0 0 1 12.4 0z"/><circle cx="16.6" cy="9.4" r="2.7" opacity=".65"/><path d="M16 13.6a5.2 5.2 0 0 1 5.8 5.9h-5.4a8 8 0 0 0-2-4.9z" opacity=".65"/>', ''],
    user: ['teal', '<circle cx="12" cy="8.2" r="4"/><path d="M4.5 20.2a7.5 7.5 0 0 1 15 0z"/>', ''],
    search: ['blue', `<circle cx="10.5" cy="10.5" r="6.4" fill="none" stroke-width="2.8"/><path ${T} stroke-width="3.2" d="M15.4 15.4l5 5"/>`, ''],
    share: ['green', '<path d="M2.8 11.2l17.8-7.4c.8-.3 1.6.4 1.3 1.2l-5 14.6c-.3.8-1.3 1-1.9.4l-4.1-3.7-2.3 2.6v-4.5l7.4-6.8-9.3 5.6-3.7-1.2c-.9-.3-1-1.5-.2-1.8z"/>', ''],
    star: ['gold', '<path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"/>', ''],
    bell: ['red', '<path d="M12 2.8a6 6 0 0 0-6 6c0 6-2.6 7.6-2.6 8.6h17.2c0-1-2.6-2.6-2.6-8.6a6 6 0 0 0-6-6z"/><path d="M9.6 18.8h4.8a2.4 2.4 0 0 1-4.8 0z"/>', ''],
    pulse: ['teal', '<rect x="3" y="3" width="18" height="18" rx="4.5"/>', `<path d="M5.5 12.5h3l1.8-4.6 3 8.4 1.9-3.8h3.3" ${T} stroke="${W}" stroke-width="1.7"/>`],
    settings: ['slate', `<circle cx="12" cy="12" r="6.6"/><path ${T} stroke-width="3.4" d="M12 3.3v2.9M12 17.8v2.9M3.3 12h2.9M17.8 12h2.9M5.8 5.8l2 2M16.2 16.2l2 2M5.8 18.2l2-2M16.2 7.8l2-2"/>`, `<circle cx="12" cy="12" r="2.6" fill="${K}"/>`],
    play: ['amber', '<circle cx="12" cy="12" r="9.2"/>', `<path d="M10 7.8v8.4l6.6-4.2z" fill="${W}"/>`],
    devices: ['sky', `<rect x="2.8" y="4.5" width="13.5" height="9.8" rx="1.4"/><path ${T} stroke-width="2" d="M1.8 17h15"/><rect x="15.6" y="8.5" width="6.2" height="11.5" rx="1.4"/>`, `<rect x="4.3" y="6" width="10.5" height="6.8" rx=".5" fill="${K}"/><rect x="16.8" y="10" width="3.8" height="7.6" rx=".5" fill="${K}"/>`],
    shield: ['red', '<path d="M12 2.3l8.2 3.3v5.9c0 4.9-3.5 8.7-8.2 10.2-4.7-1.5-8.2-5.3-8.2-10.2V5.6z"/>', `<rect x="8.8" y="11" width="6.4" height="5" rx="1" fill="${W}"/><path d="M10.2 11V9.6a1.8 1.8 0 0 1 3.6 0V11" ${T} stroke="${W}" stroke-width="1.3"/>`],
    folder: ['gold', '<path d="M3 6a1.5 1.5 0 0 1 1.5-1.5h4.8l2 2.5h8.2A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/>', `<path d="M10.4 11v5l4.4-2.5z" fill="${W}"/>`],
    subs: ['sky', '<rect x="2.8" y="4.5" width="18.4" height="15" rx="3"/>', `<path d="M6 12h5M13.5 12H18M6 15.5h7.5M16 15.5h2" stroke="${K}" stroke-width="1.7"/>`],
    wifi: ['blue', `<path ${T} stroke-width="2.3" d="M3 9.5a13 13 0 0 1 18 0M6.2 12.8a8.5 8.5 0 0 1 11.6 0M9.3 16a4 4 0 0 1 5.4 0"/><circle cx="12" cy="19.2" r="1.7"/>`, ''],
    server: ['slate', '<rect x="6" y="2.8" width="12" height="18.4" rx="2.2"/>', `<path d="M8.5 7h7M8.5 10.5h7M8.5 14h7" stroke="${K}" stroke-width="1.3"/><circle cx="9.3" cy="17.8" r=".8" fill="${W}"/><circle cx="12" cy="17.8" r=".8" fill="${W}"/>`],
    archive: ['orange', '<rect x="3" y="3.8" width="18" height="5" rx="1.3"/><rect x="4.2" y="9.4" width="15.6" height="11" rx="1.3"/>', `<path d="M10 12.8h4" stroke="${K}" stroke-width="1.7"/>`],
    robot: ['purple', `<rect x="4.5" y="7.5" width="15" height="11.5" rx="3.2"/><path ${T} stroke-width="1.6" d="M12 7.5V4.5"/><circle cx="12" cy="3.6" r="1.4"/>`, `<circle cx="9" cy="12.6" r="1.6" fill="${W}"/><circle cx="15" cy="12.6" r="1.6" fill="${W}"/><path d="M9.5 16h5" stroke="${K}" stroke-width="1.2"/>`],
    plug: ['green', `<path d="M6.8 8h10.4v4a5.2 5.2 0 0 1-10.4 0z"/><path ${T} stroke-width="1.9" d="M9.5 3.5V8M14.5 3.5V8M12 17v4.5"/>`, ''],
  };
  // Settings pages pick a tile by what their title is about (first match wins)
  const BY_TITLE = [[/poster/i, 'photo'], [/subtitle/i, 'subs'], [/cinema|playback|intro/i, 'play'], [/profile/i, 'user'], [/appearance|holiday/i, 'star'], [/accounts|sign|pin/i, 'shield'],
    [/this device|scrub|tv layout/i, 'devices'], [/librar/i, 'folder'], [/request/i, 'plus'], [/trakt|histor|activity/i, 'pulse'], [/address/i, 'wifi'], [/notif/i, 'bell'], [/backup|space|storage/i, 'archive'],
    [/prepared|android|update/i, 'download'], [/share/i, 'share'], [/connected|apps/i, 'plug'], [/face|people/i, 'users'], [/smart|ai/i, 'robot'], [/server/i, 'server']];
  let n = 0;
  function svg(name, { label = '' } = {}) {
    const g = G[name] || G.settings, [hi, lo] = COL[g[0]], id = 'tl' + (++n);
    return `<svg class="tile-icon" viewBox="0 0 48 48" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><defs>
      <linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="22"><stop stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>
      <path d="M24 1C40 1 47 8 47 24S40 47 24 47 1 40 1 24 8 1 24 1z" fill="#08080a"/><path d="M24 1.5C39.7 1.5 46.5 8.3 46.5 24S39.7 46.5 24 46.5 1.5 39.7 1.5 24 8.3 1.5 24 1.5z" fill="none" stroke="#fff" stroke-opacity=".1"/>
      <g transform="translate(9.6 9.6) scale(1.2)" stroke-linecap="round" stroke-linejoin="round"><g fill="url(#${id})" stroke="url(#${id})" stroke-width=".6">${g[1]}</g><g>${g[2]}</g></g></svg>`;
  }
  return { svg, names: Object.keys(G), forTitle: t => (BY_TITLE.find(([re]) => re.test(t)) || [0, 'settings'])[1] };
})();
const tileIcon = (name, o) => TILES.svg(name, o);
if (typeof module === 'object' && module.exports) module.exports = TILES;
