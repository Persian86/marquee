// Works out which film a file really is.
//
// The Movie Database's first search result is often the wrong film: "Max (2015)" finds "Mad Max: Fury Road", and
// "The Lion King (2019)" finds the 1994 one. So every candidate is scored on three things — how well the
// name fits, how close the year is, and whether the film is as long as the file — and is only used when it is a
// convincing fit. No match (and a line in Library health) is better than the wrong poster.
const parse = require('./parse');

const NUMBERS = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', ix: '9', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', mr: 'mister', dr: 'doctor' };
const SMALL = new Set(['the', 'a', 'an', 'and', 'of', 'in', 'to', 'on', 'for', 'with', 'at', 'part', 'movie', 'film']);

function words(s) {
  return String(s || '').toLowerCase().replace(/¢/g, 'c').replace(/\$/g, 's').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘`´]/g, '').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean)
    .map(w => NUMBERS[w] || w);
}

function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
const isNumber = w => /^\d+$/.test(w);
// "tomarrow" and "tomorrow" are the same word with a typo; "2" and "3" never are
function sameWord(a, b) {
  if (a === b) return true;
  if (isNumber(a) || isNumber(b) || Math.min(a.length, b.length) < 5) return false;
  const max = Math.min(a.length, b.length) >= 8 ? 2 : 1;
  return editDistance(a, b, max) <= max;
}

function compare(A, B) {
  if (!A.length || !B.length) return 0;
  if (A.join('') === B.join('')) return 1;                       // "ConAir" = "Con Air", "ODessa" = "O'Dessa"
  const bare = l => (l.length > 1 && ['the', 'a', 'an'].includes(l[0]) ? l.slice(1) : l);
  if (bare(A).join('') === bare(B).join('')) return 0.97;        // "Hitman's Wife's Bodyguard" = "The Hitman's…"
  const weight = w => (SMALL.has(w) ? 0.3 : 1);
  const left = B.slice();
  let shared = 0;
  for (const w of A) {
    let i = left.indexOf(w), typo = false;
    if (i < 0) { i = left.findIndex(x => sameWord(w, x)); typo = true; }
    if (i >= 0) { shared += weight(w) * (typo ? 0.92 : 1); left.splice(i, 1); }
  }
  const sum = l => l.reduce((n, w) => n + weight(w), 0);
  let score = 2 * shared / (sum(A) + sum(B));
  // A different number is a different film: "Cars" / "Cars 3", "Toy Story 2" / "Toy Story 3"
  const nums = l => l.filter(isNumber).sort().join();
  if (nums(A) !== nums(B)) score = Math.min(score * 0.75, 0.6);
  return Math.min(score, 0.96);
}

/** How alike two film names are, from 0 (nothing in common) to 1 (the same). */
function similarity(a, b) {
  const A = words(a), B = words(b);
  let best = compare(A, B);
  // One of them leaves off the subtitle: "Brexit" / "Brexit: The Uncivil War", "F1 The Movie" / "F1"
  for (const [long, short] of [[b, A], [a, B]]) {
    const head = String(long || '').split(/\s*[:–—]\s+|\s+-\s+/)[0];
    if (head && head !== long && short.length && words(head).join('') === short.join('')) best = Math.max(best, 0.84);
  }
  const plain = l => l.filter(w => w !== 'movie' && w !== 'the' && w !== 'film');
  if (best < 0.9 && plain(A).length && plain(A).join('') === plain(B).join('')) best = 0.9;
  return best;
}

/** 'good' | 'ok' | 'off' | 'bad' | null (can't tell). minutes = the file, runtime = the film according to TMDB. */
function runtimeFit(minutes, runtime) {
  if (!minutes || !runtime || minutes < 1) return null;
  const diff = Math.abs(minutes - runtime), ratio = diff / Math.max(runtime, minutes);
  if (diff <= 3 || ratio <= 0.05) return 'good';                 // PAL discs run 4% fast
  if (ratio <= 0.12) return 'ok';
  return ratio <= 0.28 ? 'off' : 'bad';                          // longer cuts are "off"; another film is "bad"
}
const RUNTIME_POINTS = { good: 22, ok: 10, off: -12, bad: -40 };

/** Score one candidate against one reading of the file name. */
function score(reading, film, minutes) {
  const names = [film.title, film.original_title].filter(Boolean);
  let sim = Math.max(0, ...names.map(n => similarity(reading.title, n))), alt = false;
  for (const n of film.altTitles || []) { const v = similarity(reading.title, n) * 0.96; if (v > sim) { sim = v; alt = true; } }
  const gap = reading.year && film.year ? Math.abs(reading.year - film.year) : null;
  const run = runtimeFit(minutes, film.runtime);
  let points = sim * 60;
  points += gap == null ? 0 : gap === 0 ? 25 : gap === 1 ? 17 : gap === 2 ? 0 : -15;
  points += run ? RUNTIME_POINTS[run] : 0;
  points += Math.min(6, Math.log10(1 + (film.votes || 0)) * 1.6); // equally good? then the film people have heard of
  // A few-minute short never is the feature-length file with the same name
  const short = !!(film.runtime && film.runtime <= 15 && minutes >= 45);
  return { points: points - (short ? 40 : 0), sim, gap, run, alt, short, loose: !!reading.loose };
}

/** Is that good enough to put its poster on the file? */
function convincing(s) {
  if (s.short) return false;
  if (s.alt && s.gap > 3) return false;                          // another film's other title, from another time
  if (s.loose && s.run !== 'good' && s.run !== 'ok') return false;
  if (s.run === 'bad') return s.sim >= 0.96 && s.gap === 0;       // same name and year; the file may be cut short, or a long edition
  const yearOk = s.gap != null && s.gap <= 1;
  if (s.sim >= 0.84 && yearOk) return true;
  if (s.sim >= 0.84 && s.gap == null) return s.run !== 'off' || s.sim >= 0.96;
  if (s.sim >= 0.9) return s.run === 'good' || s.run === 'ok';    // the year in the file name is wrong ("The Dark Knight (2026)")
  return s.sim >= 0.6 && yearOk && s.run === 'good';
}

/**
 * Find the film for a file. readings = [{ title, year }], best first (see parse.movieReadings).
 * api.search(query, year) → [{ id, title, original_title, year, votes }], api.details(id) → { …, runtime, altTitles }.
 * Returns { id, details, score } or null.
 */
async function findMovie(readings, minutes, api) {
  const pool = new Map(), asked = new Set(), looked = new Map();
  const ask = async (query, year) => {
    const key = `${query.toLowerCase()}|${year || ''}`;
    if (asked.has(key) || !query) return;
    asked.add(key);
    (await api.search(query, year)).slice(0, 12).forEach((r, rank) => {
      const had = pool.get(r.id);
      if (had) had.rank = Math.min(had.rank, rank); else pool.set(r.id, { ...r, rank });
    });
  };
  const rate = film => readings.map((r, i) => {
    const s = score(r, { ...film, ...(looked.get(film.id) || {}) }, minutes);
    s.points -= Math.min(i, 4) * 1.5;                              // trust the main reading of the name most
    return s;
  }).sort((a, b) => (convincing(b) - convincing(a)) || b.points - a.points)[0];
  const ranked = () => [...pool.values()].map(film => ({ film, s: rate(film) }))
    .sort((a, b) => (convincing(b.s) - convincing(a.s)) || b.s.points - a.s.points || a.film.rank - b.film.rank);
  // Check the front runners properly (running time and other names) until the leader is one we've checked
  const settle = async budget => {
    for (let i = 0; i < budget; i++) {
      const list = ranked();
      const top = list[0], solid = top && looked.has(top.film.id) && convincing(top.s) && top.s.sim >= 0.96 && (top.s.gap || 0) <= 1 && top.s.run !== 'off' && top.s.run !== 'bad';
      const next = list.slice(0, 4).find(x => !looked.has(x.film.id) && (x === top || !convincing(top.s) || x.s.points > top.s.points - 24))
        // TMDB also finds films by their other titles ("Leap!" is listed as "Ballerina"): look at its own first picks too
        || (solid ? null : list.filter(x => x.film.rank < 4 && !looked.has(x.film.id)).sort((a, b) => a.film.rank - b.film.rank)[0]);
      if (!next) break;
      if (looked.has(list[0].film.id) && convincing(list[0].s) && ['good', null].includes(list[0].s.run) && list[0].s.sim >= 0.96 && list[0].s.gap === 0) break;
      looked.set(next.film.id, await api.details(next.film.id));
    }
    const best = ranked().find(x => looked.has(x.film.id) && convincing(x.s));
    return best ? { id: best.film.id, details: looked.get(best.film.id), score: best.s } : null;
  };

  let weak = null;
  for (const r of readings) {
    if (r.year) await ask(r.title, r.year);
    await ask(r.title);
    let hit = await settle(6);
    const fine = h => h && h.score.run !== 'off' && h.score.run !== 'bad' && (h.score.gap || 0) <= 1;
    if (!fine(hit) && r.year && !r.loose) {
      // Released in one country before the other: the year is often one out
      await ask(r.title, r.year + 1); await ask(r.title, r.year - 1);
      hit = await settle(4) || hit;
    }
    if (fine(hit)) return hit;
    weak = hit || weak;
  }
  if (weak) return weak;
  // Nothing: probably a spelling mistake, which TMDB's search doesn't forgive. Search without one word at a time.
  // Try the whole name and the name inside brackets ("05 Rankin-Bass (Santa Clause is Comin' to Town)").
  // "Transformer 3 (2011)": look for the series in that year, the number is usually one of its other titles
  const numbered = readings.find(r => r.year && !r.loose && /^.{4,}\s\d$/.test(r.title));
  if (numbered) {
    await ask(numbered.title.slice(0, -2), numbered.year);
    const hit = await settle(4);
    if (hit) return hit;
  }
  const sure = readings.filter(r => !r.loose && r.title.split(/\s+/).length >= 3);
  const tries = [...new Set([sure[0], sure.slice(1).sort((a, b) => a.title.length - b.title.length)[0]])].filter(Boolean);
  for (const r of tries) {
    const parts = r.title.split(/\s+/);
    // "It was the Best Birthday Ever" / "It Was My Best Birthday Ever": little words are the likeliest slip
    const big = parts.filter(w => !SMALL.has(w.toLowerCase()));
    if (big.length >= 2 && big.length < parts.length) await ask(big.join(' '), r.year);
    const order = [parts.length - 1, 0, ...parts.map((_, i) => i).slice(1, -1).sort((a, b) => parts[b].length - parts[a].length)].slice(0, 5);
    for (const i of order) await ask(parts.filter((_, j) => j !== i).join(' '), r.year);
    if (r.year) for (const i of order.slice(0, 2)) await ask(parts.filter((_, j) => j !== i).join(' '));
    const hit = await settle(4);
    if (hit) return hit;
  }
  return null;
}

/** Quick check, without asking TMDB: does the film a file is matched to still look right? */
function looksRight(readings, item) {
  const minutes = item.duration ? item.duration / 60 : null;
  return readings.some(r => {
    const s = score(r, { title: item.title, year: item.year, runtime: item.runtime }, minutes);
    return s.sim >= 0.9 && (s.gap == null || s.gap <= 1) && s.run !== 'off' && s.run !== 'bad';
  });
}

/** Is a film clearly not this file: another name or time, and another length? */
function contradicts(s) {
  return !convincing(s) && (s.run === 'bad' || s.short) && (s.sim < 0.8 || s.gap >= 2);
}

module.exports = { contradicts, similarity, runtimeFit, score, convincing, findMovie, looksRight, words };
