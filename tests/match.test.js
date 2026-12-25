// Film matching, against a small stand-in for The Movie Database. Run: node --test tests/match.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'marquee-match-'));
process.env.CONFIG_DIR = path.join(tmp, 'config');
process.env.TRANSCODE_DIR = path.join(tmp, 'transcode');
process.env.TMDB_API_KEY = 'test';
process.env.DEFAULT_LIBRARIES = '';
fs.mkdirSync(process.env.CONFIG_DIR, { recursive: true });
const LIB = path.join(tmp, 'Movies');
fs.mkdirSync(LIB);

// [id, title, year, minutes, votes, other names, rating] — in the misleading order TMDB returns them
const FILMS = [
  [76341, 'Mad Max: Fury Road', 2015, 121, 22000, [], 'MA 15+'], [272878, 'Max', 2015, 111, 900, [], 'PG'],
  [8587, 'The Lion King', 1994, 89, 18000], [420818, 'The Lion King', 2019, 118, 10000],
  [1734, 'The Mummy Returns', 2001, 130, 8000], [282035, 'The Mummy', 2017, 110, 7000], [564, 'The Mummy', 1999, 125, 9000],
  [1830, 'Lord of War', 2005, 122, 4800], [10431, 'War', 2007, 103, 1500],
  [921, 'Cinderella Man', 2005, 145, 2300], [593910, 'Cinderella', 2021, 113, 1600],
  [435, 'The Day After Tomorrow', 2004, 124, 7000], [18, 'The Fifth Element', 1997, 126, 10000],
  [550, 'Fight Club', 1999, 139, 29000], [861, 'Total Recall', 1990, 113, 5700], [64635, 'Total Recall', 2012, 118, 5200],
  [9986, "Charlotte's Web", 2006, 97, 1800], [4538, 'The Darjeeling Limited', 2007, 91, 3700],
  [23566, 'Nanny McPhee and the Big Bang', 2010, 109, 1800, ['Nanny McPhee Returns']],
  [335984, 'Blade Runner 2049', 2017, 164, 13000], [78, 'Blade Runner', 1982, 118, 13000],
  [850, 'A Christmas Story', 1983, 93, 1500], [920, 'Cars', 2006, 117, 13000], [49013, 'Cars 2', 2011, 106, 7500], [260514, 'Cars 3', 2017, 102, 5500],
  [45243, 'The Hangover Part II', 2011, 102, 9800], [513576, 'Bad Trip', 2021, 86, 700],
  [157336, 'Interstellar', 2014, 169, 35000], [13397, "Rudolph the Red-Nosed Reindeer", 1964, 55, 500],
  [1395720, 'Distant', 2024, 5, 1], [748230, 'Distant', 2023, 87, 200], [1830000, 'Distant', 2002, 110, 400],
  [622532, 'AAA ARENA TOUR 2016 - LEAP OVER -', 2016, 180, 1], [342473, 'Ballerina', 2016, 89, 2400, ['Leap!']], [604775, 'Leap', 2018, 95, 3],
  [72003, 'Dark Nemesis', 2011, 86, 5, ['The Dark Knight']], [155, 'The Dark Knight', 2008, 152, 32000],
  [38356, 'Transformers: Dark of the Moon', 2011, 154, 8000, ['Transformers 3']], [90001, 'Space Transformer', 1989, 63, 2],
  [40807, 'Tom and Jerry', 2021, 101, 2100], [7777, "It's Magic, Charlie Brown", 1981, 25, 30],
].map(([id, title, year, runtime, vote_count, alt = [], cert]) => ({ id, title, original_title: title, release_date: `${year}-06-01`, runtime, vote_count, alt, cert }));
const plain = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
let calls = 0;
global.fetch = async input => {
  const url = new URL(String(input));
  calls++;
  const json = body => ({ ok: true, status: 200, json: async () => body });
  if (url.hostname === 'image.tmdb.org') return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode('jpg').buffer };
  if (url.pathname === '/3/search/movie') {
    const q = plain(url.searchParams.get('query')).split(' '), y = url.searchParams.get('primary_release_year');
    // Like TMDB: every word has to be there somewhere, spelled right; it doesn't care about word boundaries at the start
    const has = f => [f.title, ...f.alt].some(n => q.every(w => plain(n).includes(w)));
    return json({ results: FILMS.filter(f => has(f) && (!y || f.release_date.startsWith(y))) });
  }
  const m = url.pathname.match(/^\/3\/movie\/(\d+)$/);
  const f = m && FILMS.find(x => x.id === +m[1]);
  if (f) return json({ ...f, overview: 'About ' + f.title, genres: [], poster_path: `/${f.id}.jpg`, backdrop_path: null, credits: { cast: [], crew: [] }, videos: { results: [] },
    alternative_titles: { titles: f.alt.map(title => ({ title })) }, release_dates: { results: f.cert ? [{ iso_3166_1: 'AU', release_dates: [{ type: 3, certification: f.cert }] }] : [] } });
  return { ok: false, status: 404, json: async () => ({}) };
};

const parse = require('../server/parse');
const match = require('../server/match');
const { db } = require('../server/db');
const scanner = require('../server/scanner');
const health = require('../server/features/health');
db.prepare('DELETE FROM libraries').run();
const lib = Number(db.prepare("INSERT INTO libraries (name, type, path) VALUES ('Movies', 'movie', ?)").run(LIB).lastInsertRowid);

// Put a "film" in the library: [path, minutes, already matched to (id)]
function add(file, minutes, was, extra = {}) {
  const full = path.join(LIB, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, 'x');
  const st = fs.statSync(full), old = was && FILMS.find(f => f.id === was);
  const cols = { library_id: lib, type: 'movie', folder_key: file, title: old ? old.title : '?', sort_title: '?', year: old ? +old.release_date.slice(0, 4) : null, runtime: old ? old.runtime : null,
    tmdb_id: was || null, poster: was ? 'old.jpg' : null, overview: was ? 'old' : null, path: full, size: st.size, mtime: Math.floor(st.mtimeMs), duration: minutes ? minutes * 60 : null,
    metadata_done: was ? 2 : 0, meta_version: was ? scanner.META_VERSION : 0, added_at: Date.now(), ...extra };
  return Number(db.prepare(`INSERT INTO items (${Object.keys(cols)}) VALUES (${Object.keys(cols).map(() => '?')})`).run(...Object.values(cols)).lastInsertRowid);
}
const get = id => db.prepare('SELECT * FROM items WHERE id = ?').get(id);

test('file names keep the words that belong to the film', () => {
  const first = n => parse.readFilmName(n)[0];
  assert.deepStrictEqual(first('Charlottes.Web.2006.1080p.BluRay.mp4'), { title: 'Charlottes Web', year: 2006 });
  assert.strictEqual(first('The Darjeeling Limited (2007).mkv').title, 'The Darjeeling Limited');
  assert.deepStrictEqual(first('Blade Runner 2049.mkv'), { title: 'Blade Runner 2049', year: null });
  assert.ok(parse.readFilmName('The.Matrix.1999').some(r => r.title === 'The Matrix' && r.year === 1999));
  assert.strictEqual(first('Barbie and the Diamond Castle - Watch Movies, TV Shows, and Listen to Audiobooks Online Free.mp4').title, 'Barbie and the Diamond Castle');
  assert.strictEqual(first('Watch Winx Club- The Mystery of the Abyss Online Full Movie — PopcornMovies.mp4').title, 'Winx Club- The Mystery of the Abyss');
  assert.deepStrictEqual(parse.filmIds('The Matrix (1999) {tmdb-603}.mkv'), { tmdb_id: 603, imdb_id: null });
});

test('names are compared the way a person would', () => {
  assert.ok(match.similarity('Hitmans Wifes Bodyguard', "The Hitman's Wife's Bodyguard") > 0.95);
  assert.ok(match.similarity('ConAir', 'Con Air') === 1);
  assert.ok(match.similarity('The Christmas Chronicles 2', 'The Christmas Chronicles: Part Two') > 0.9);
  assert.ok(match.similarity('Max', 'Mad Max: Fury Road') < 0.5);
  assert.ok(match.similarity('Cars', 'Cars 3') <= 0.6);
  assert.ok(match.similarity('Richie Rich', 'Ri¢hie Ri¢h') === 1);
  assert.ok(match.similarity('Mr Magoos Christmas Carol', "Mister Magoo's Christmas Carol") === 1);
});

const NEW = [ // file, minutes, expected id
  ['Max (2015)/Max.2015.720p.mp4', 111, 272878], ['The.Lion.King.2019.1080p.WEBRip.mp4', 118, 420818], ['The Mummy (2017).mkv', 110, 282035], ['The Mummy.mkv', 124, 564],
  ['War (2007).mkv', 103, 10431], ['Cinderella.2021.1080p.mp4', 113, 593910], ['The Day After Tomarrow.mkv', 123, 435], ['The Fifth Element Remastered.mkv', 126, 18],
  ['Fight Club 10th Anniversary Edition.mkv', 139, 550], ['Total Recall Mind Bending Edition.mkv', 113, 861], ["Charlotte's Web.mkv", 97, 9986], ['The Darjeeling Limited.mkv', 91, 4538],
  ['Nanny McPhee Returns (2010).mkv', 109, 23566], ['Blade Runner 2049.mkv', 163, 335984], ['Interstellar 2014.mkv', 169, 157336], ['Cars.mkv', 117, 920], ['3. Cars 3 (2017).mkv', 102, 260514],
  ['Specials/01 Rankin-Bass (Rudolph, the Red-Nosed Reindeer).mkv', 52, 13397],
  ['Distant.2024.1080p.mp4', 87, 748230], ['Leap!.2016.1080p.mp4', 89, 342473], ['Transformer.3.2011.1080p.mp4', 154, 38356], ['The.Dark.Knight.2026.1080p.mp4', 89, null],
  // The right answer is "none": the only film with that name is far too long
  ['Specials/Hanna Barbera - (A Christmas Story).mkv', 25, null], ['Specials/Tom and Jerry ( The Night Before Christmas).mkv', 9, null], ['Specials/Another One.mkv', 9, null],
];

test('new files get the right film, or none', async () => {
  const ids = NEW.map(([f, min]) => add(f, min));
  await scanner.scanAll();
  assert.strictEqual(scanner.status.lastError, null);
  NEW.forEach(([f, , want], i) => assert.strictEqual(get(ids[i]).tmdb_id, want, f));
  const none = get(ids[NEW.length - 3]);
  assert.strictEqual(none.poster, null);
  assert.strictEqual(none.title, 'Hanna Barbera - (A Christmas Story)');
});

test('wrong matches are corrected; good and hand-picked ones are left alone', async () => {
  const wrong = add('Fix/Max (2015)/Max.mp4', 111, 76341, { certification: 'MA15+', level: 3 });
  const hand = add('Fix/The Lion King (2019)/a.mkv', 118, 8587, { matched_by: 'manual' });
  const length = add('Fix/Bad Trip (2020)/Bad.Trip.mkv', 102, 45243); // the name says Bad Trip, the length says Hangover: keep
  const art = add('Fix/The Mummy (2017)/The Mummy.mkv', 110, 1734, { locked: '["poster"]' });
  const drop = add('Fix/The.Dark.Knight.2026.mp4', 89, 155);          // 18 years and an hour out, and nothing better
  const gone = add('Fix/Interstellar (2014)/x.mkv', 169, 157336); db.prepare('UPDATE items SET tmdb_id = 999999, title = ? WHERE id = ?').run('Deleted', gone);
  const good = add('Fix/Fight Club (1999)/Fight Club.mkv', 139, 550);
  await scanner.scanAll();
  assert.deepStrictEqual([get(wrong).tmdb_id, get(wrong).title, get(wrong).certification, get(wrong).level, get(wrong).overview], [272878, 'Max', 'PG', 1, 'About Max']);
  assert.notStrictEqual(get(wrong).poster, 'old.jpg');
  assert.strictEqual(get(hand).tmdb_id, 8587);
  assert.strictEqual(get(length).tmdb_id, 45243);
  assert.deepStrictEqual([get(art).tmdb_id, get(art).poster], [282035, 'old.jpg']);
  assert.deepStrictEqual([get(good).tmdb_id, get(good).poster], [550, 'old.jpg']);
  assert.deepStrictEqual([get(drop).tmdb_id, get(drop).poster, get(drop).title], [null, null, 'The Dark Knight']);
  assert.strictEqual(get(gone).tmdb_id, 157336);
  assert.strictEqual(scanner.status.lastError, null);
  const h = await health.report({ fresh: true });
  assert.deepStrictEqual(h.corrected.map(x => x.id).sort(), [wrong, art, drop, gone].sort());
});

test('a scan with nothing new asks TMDB nothing', async () => {
  calls = 0;
  await scanner.scanAll();
  assert.strictEqual(calls, 0);
});
