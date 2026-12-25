// Turns messy file / folder names into titles, years, seasons and episodes.
const path = require('path');

const VIDEO_EXT = new Set(['.mp4', '.m4v', '.mkv', '.avi', '.mov', '.wmv', '.ts', '.m2ts', '.webm', '.mpg', '.mpeg', '.flv', '.3gp', '.ogv', '.divx', '.vob']);

const JUNK = /\b(2160p|1080p|1080i|720p|576p|480p|4k|uhd|hdr10\+?|hdr|dv|dolby ?vision|bluray|blu-ray|brrip|bdrip|webrip|web-dl|webdl|web|hdtv|dvdrip|dvd|remux|x264|x265|h\.?264|h\.?265|hevc|avc|aac\d?(\.\d)?|ac3|eac3|dts(-hd)?|truehd|atmos|ddp?\d?(\.\d)?|10bit|8bit|proper|repack|extended|unrated|directors\.?cut|imax|yts|yify|rarbg|internal|limited|multi|subs?)\b.*$/i;

function isVideo(file) {
  return VIDEO_EXT.has(path.extname(file).toLowerCase());
}

function isSample(file) {
  return /(^|[\W_])sample([\W_]|$)/i.test(path.basename(file)) || /[-_. ](trailer|teaser)\d*\.\w+$/i.test(path.basename(file)) || /[\\/](samples?|extras|featurettes|behind the scenes|trailers?)[\\/]/i.test(file);
}

function clean(s) {
  return s
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[._]+/g, ' ')
    .replace(/\s+-\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// "The Matrix (1999)", "The.Matrix.1999.1080p.BluRay" -> { title, year }
function parseTitleYear(raw) {
  let s = raw.replace(/\.[a-z0-9]{2,4}$/i, '');
  let year = null;
  const paren = s.match(/^(.*?)[\s._]*[(\[]((?:19|20)\d{2})[)\]]/);
  if (paren) {
    year = parseInt(paren[2], 10);
    s = paren[1];
  } else {
    // A bare year followed by junk/end — use the LAST plausible year so "2001 A Space Odyssey 1968" works
    const re = /[\s._-]((?:19|20)\d{2})(?=[\s._-]|$)/g;
    let m, last = null;
    while ((m = re.exec(s))) if (m.index > 0) last = m;
    if (last) {
      year = parseInt(last[1], 10);
      s = s.slice(0, last.index);
    }
  }
  s = s.replace(JUNK, '');
  s = s.replace(/\{[^}]*\}/g, '');
  const title = clean(s) || clean(raw);
  return { title, year };
}

// Find SxxEyy / 1x02 / "Season 1 Episode 2" in a path
function parseEpisode(relPath) {
  const name = path.basename(relPath);
  let m = name.match(/[Ss](\d{1,2})[\s._-]*[Ee](\d{1,3})(?:[\s._-]*[Ee-](\d{1,3}))?/);
  if (m) return { season: +m[1], episode: +m[2], episodeEnd: m[3] ? +m[3] : null };
  m = name.match(/(?:^|[\s._-])(\d{1,2})x(\d{2,3})(?:[\s._-]|$)/i);
  if (m) return { season: +m[1], episode: +m[2] };
  m = relPath.match(/season[\s._-]*(\d{1,2}).*?(?:episode|ep|e)[\s._-]*(\d{1,3})/i);
  if (m) return { season: +m[1], episode: +m[2] };
  // "Season 2/03 - Title.mkv", "Bluey S02/Episode 5.mkv", "Series 2/Bluey - 05 - Title.mkv"
  const dirs = path.dirname(relPath);
  const seasonDir = dirs.match(/(?:season|series|staffel|saison|temporada)[\s._-]*(\d{1,2})/i) || dirs.match(/(?:^|[\\/\s._-])s(\d{1,2})(?=$|[\\/\s._-])/i)
    || (/specials/i.test(dirs) ? [null, '0'] : null);
  const ep = name.match(/^(?:e|ep|episode)?[\s._-]*(\d{1,3})(?:[\s._-]|$)/i)
    || name.match(/(?:^|[\s._-])(?:e|ep|episode)[\s._-]*(\d{1,3})(?:[\s._-]|$)/i)
    || name.match(/[\s._]-[\s._]*(\d{1,3})[\s._]*(?:-|\.[a-z0-9]{2,4}$)/i);
  if (seasonDir && ep) return { season: +seasonDir[1], episode: +ep[1] };
  return null;
}

// ---- which show does a file belong to? ----
// Folder that is only a season: "Season 1", "Series 2", "S03", "Specials"
const SEASON_DIR = /^(?:(?:season|series|staffel|saison|temporada)[\s._-]*\d{1,3}|s\d{1,2}|specials?)$/i;
// Folder for one episode or one disc — never the show itself
const EPISODE_DIR = /[Ss]\d{1,2}[\s._-]*[Ee]\d{1,3}|(?:^|[\s._-])\d{1,2}x\d{2,3}(?:[\s._-]|$)/;
const DISC_DIR = /^(?:disc|disk|cd|dvd|part|vol(?:ume)?)[\s._-]*\d+$/i;
// Show and season in one folder name: "Bluey Season 2", "Bluey - Series 1-3", "Bluey.S02.1080p.WEB", "Bluey Complete Series"
const SEASON_SUFFIXES = [
  /[\s._-]*[\[(]?(?:seasons?|series|staffel|saison|temporada)[\s._-]*\d{1,3}(?:[\s._-]*(?:-|to|&|and)[\s._-]*\d{1,3})?[\])]?.*$/i,
  /[\s._-]+s\d{1,2}(?:[\s._-]*-?[\s._-]*s?\d{1,2})?(?=$|[\s._-]).*$/i,
  /[\s._-]*[\[(]?(?:the[\s._-]+)?complete[\s._-]+(?:series|collection|seasons?|tv[\s._-]series).*$/i,
  /[\s._-]*[\[(]s(?:eason)?[\s._-]*\d{1,3}[\])].*$/i,
];
function stripSeason(name) {
  for (const re of SEASON_SUFFIXES) {
    const cut = name.replace(re, '');
    if (cut !== name && clean(cut).length >= 1) return cut;
  }
  return name;
}
/** A stable key for "the same show": lower-case title plus year if the folder gave one. */
function showKey(rawName) {
  const { title, year } = parseTitleYear(rawName);
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + (year ? ` (${year})` : '');
}
/**
 * parts = the file's path inside the library, split into folders + file name.
 * Returns { name, key, folder }: name to show/look up, key that is equal for every folder of the same show,
 * and folder = the show's own folder (for poster.jpg / theme.mp3 / tvshow.nfo) when it has exactly one.
 */
function showFromPath(parts) {
  const file = parts[parts.length - 1];
  const dirs = parts.slice(0, -1);
  const fromFile = () => {
    const m = file.match(/^(.*?)[\s._-]*(?:[Ss]\d{1,2}[\s._-]*[Ee]\d|\d{1,2}x\d{2})/);
    const name = m && clean(m[1]) ? m[1] : file.replace(/\.[a-z0-9]{2,4}$/i, '');
    return { name, key: showKey(name), folder: null };
  };
  if (!dirs.length) return fromFile();
  // The show is the folder just above the first season folder…
  let idx = dirs.findIndex(d => SEASON_DIR.test(d.trim())) - 1;
  if (idx === -1) return fromFile();            // "Season 1" sitting directly in the library
  if (idx < -1) {
    // …or, with no season folders, the deepest folder that isn't just one episode or one disc
    idx = dirs.length - 1;
    while (idx > 0 && (EPISODE_DIR.test(dirs[idx]) || DISC_DIR.test(dirs[idx].trim()))) idx--;
    if (idx === 0 && EPISODE_DIR.test(dirs[0])) return fromFile(); // "Show.S01E01.1080p/Show.S01E01.mkv" loose in the library
  }
  const raw = dirs[idx];
  const stripped = stripSeason(raw);
  return { name: stripped, key: showKey(stripped), folder: stripped === raw ? dirs.slice(0, idx + 1).join('/') : null };
}

function episodeTitleFromName(name) {
  const base = name.replace(/\.[a-z0-9]{2,4}$/i, '');
  const m = base.match(/(?:[Ss]\d{1,2}[Ee]\d{1,3}(?:-?[Ee]\d{1,3})?|\d{1,2}x\d{2,3})[\s._-]*(.*)$/);
  // "01 - Pups Make a Splash", "Episode 5 - Title", "Bluey - 07 - Fairies"
  const alt = !m && (base.match(/^(?:e|ep|episode)?[\s._-]*\d{1,3}[\s._]*[-.:][\s._]*(.+)$/i) || base.match(/[\s._]-[\s._]*\d{1,3}[\s._]*-[\s._]*(.+)$/));
  const rest = m ? m[1] : alt ? alt[1] : null;
  if (!rest) return null;
  const t = clean(rest.replace(JUNK, ''));
  return t || null;
}

// "{edition-Director's Cut}" (Plex style) or common edition words in the name
const EDITIONS = [[/director'?s[ ._-]?cut/i, "Director's Cut"], [/extended[ ._-]?(edition|cut)?/i, 'Extended Edition'], [/theatrical[ ._-]?(cut|edition)?/i, 'Theatrical Cut'],
  [/\bunrated\b/i, 'Unrated'], [/\bremastered\b/i, 'Remastered'], [/special[ ._-]edition/i, 'Special Edition'], [/final[ ._-]cut/i, 'Final Cut'],
  [/ultimate[ ._-]?(edition|cut)/i, 'Ultimate Edition'], [/\bimax\b/i, 'IMAX'], [/criterion/i, 'Criterion'], [/anniversary[ ._-]edition/i, 'Anniversary Edition']];
function parseEdition(name) {
  const m = name.match(/\{edition-([^}]+)\}/i);
  if (m) return m[1].trim();
  for (const [re, label] of EDITIONS) if (re.test(name)) return label;
  return null;
}

function sortTitle(title) {
  return title.toLowerCase().replace(/^(the|a|an)\s+/, '').trim();
}

/**
 * A clean name to search for and to show when nothing matched:
 * "Pixar Short Films Collection - Volume 2 (2007–2012) (" → "Pixar Short Films Collection - Volume 2".
 * (Only for searching and display — the scanner's show identity is left alone.)
 */
function searchTitle(raw) {
  let s = String(raw || '');
  s = s.replace(/[(\[]\s*(?:19|20)\d{2}\s*[-–—]\s*(?:(?:19|20)\d{2})?\s*[)\]]?/g, ' '); // (2007–2012), [2007-]
  s = s.replace(/[(\[][^)\]]*$/, ' ');   // an unclosed "(" and whatever follows it
  s = s.replace(/[(\[]\s*[)\]]/g, ' ');  // empty brackets
  const { title } = parseTitleYear(s + '.mkv'); // a pretend extension, so a real word at the end isn't taken for one
  // Junk like "(1080p BluRay x265)" is cut from its first word, which can leave a "(" behind
  return clean(title.replace(/[(\[][^)\]]*$/, ' ').replace(/[(\[]\s*[)\]]/g, ' ')).replace(/[\s:–—-]+$/, '').trim();
}

// ---- films: every sensible way to read a file or folder name ----
// (TV folders keep using parseTitleYear: show grouping depends on it staying exactly as it is.)
// Words that are never part of a film's name…
const HARD_JUNK = /[\s([]*\b(?:2160p|1080p|1080i|720p|576p|480p|360p|4k|uhd|hdr10\+?|dolby ?vision|blu-?ray|brrip|bdrip|web-?rip|web-?dl|hdtv|hd-?rip|dvd-?rip|dvd-?scr|hd-?cam|hd-?ts|x26[45]|h[ .]?26[45]|hevc|xvid|divx|aac\d?(?: ?\d)?|e?ac3|dts(?:-hd)?|truehd|atmos|ddp?\d(?: ?\d)?|(?:10|8)bit|yts|yify|rarbg|etrg|\d{3,4}mb)\b.*$/i;
// …and words that only sometimes are: "Charlotte's Web" and "The Darjeeling Limited" need theirs
const SOFT_JUNK = /(?:\s+|[([])(?:web|hdr|dv|dvd|remux|avc|proper|repack|extended(?: (?:cut|edition|version))?|unrated(?: (?:cut|edition|version))?|uncut|theatrical(?: (?:cut|edition|version))?|(?:the )?director'?s ?cut|final cut|imax|internal|limited|multi|dual audio|subs?|subbed|dubbed|remastered|restored|colou?rized|alternate ending|criterion|open matte|cam|full movie|\d+(?:st|nd|rd|th) anniversary(?: edition)?|(?:special|ultimate|anniversary|collector'?s|deluxe) edition|3d)[)\]]?$/i;
// Web-page titles saved as file names
const SITE_TAIL = /\s*[-–—|]\s*(?:watch (?:movies|full|free|online|tv)\b.*|[\w.-]*(?:movies|flix|123)[\w.-]*)$/i;
const SITE_WRAP = /^watch\s+(.+?)\s+(?:online(?:\s+(?:full|free|hd)\b.*)?|full movie\b.*|(?:hd|free) online\b.*)$/i;
const GENERIC = /^(?:movies?|films?|videos?|video[ _]ts|new folder.*|downloads?|untitled|title ?\d*|disc ?\d*|cd ?\d*|dvd ?\d*|part ?\d*|vts[ _\d]*|main|feature|temp|misc|extra copies)$/i;
const maxYear = () => new Date().getFullYear() + 2;
const plausible = y => y >= 1900 && y <= maxYear();

function tidyFilm(s, soft = false) {
  let t = s.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(HARD_JUNK, '').trim();
  for (let i = 0; soft && i < 4; i++) {
    const cut = t.replace(SOFT_JUNK, '').trim();
    if (cut === t || cut.length < 2) break;
    t = cut;
  }
  t = t.replace(/[(\[]\s*[)\]]/g, ' ');
  // brackets that lost their other half
  if ((t.match(/\(/g) || []).length > (t.match(/\)/g) || []).length) t = t.replace(/\(([^)]*)$/, ' $1');
  if ((t.match(/\)/g) || []).length > (t.match(/\(/g) || []).length) t = t.replace(/\)(?=[^)]*$)/, ' ');
  return t.replace(/[\[\]{}]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,:–—-]+|[\s,:–—-]+$/g, '').trim();
}

/** One name → its readings, best first. "Wonder Woman 1984.mkv" → [Wonder Woman 1984], [Wonder Woman, 1984]. */
function readFilmName(raw) {
  let s = String(raw || '');
  if (isVideo(s)) s = s.slice(0, -path.extname(s).length);
  s = s.replace(/^\s*(?:\[[^\]]*\]\s*)+(?=\S)/, '').replace(/^\s*www[. ]\S+?[. ][a-z]{2,4}\s*[-_ ]+\s*/i, '');
  // Dots and underscores stand for spaces, unless there are real spaces ("Dr. No", "Vol. 2")
  s = /\s/.test(s.trim()) ? s.replace(/_+/g, ' ').replace(/\.(?=\S)/g, ' ') : s.replace(/[._]+/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(SITE_TAIL, '').replace(/[\s-]+(?:cd|dis[ck])\s?\d$/i, '').trim();
  const wrapped = s.match(SITE_WRAP);
  if (wrapped) s = wrapped[1]; else s = s.replace(/^watch\s+(?=(?:the|a|an)\s)/i, '');

  const out = [];
  // loose = a guess that drops part of the name: only believed when the running time agrees too (see match.js)
  const add = (title, year, loose = false) => {
    title = String(title || '').replace(/\s+/g, ' ').replace(/^[\s:,–-]+/, '').trim();
    if (title.length < 1 || !/[\p{L}\p{N}]/u.test(title) || GENERIC.test(title) || /^(?:the|a|an)$/i.test(title)) return;
    if (!out.some(r => r.title.toLowerCase() === title.toLowerCase() && r.year === year)) out.push({ title, year: year || null, ...(loose ? { loose } : {}) });
  };

  let year = null, title = s;
  const paren = [...s.matchAll(/[(\[]?\s*((?:19|20)\d{2})\s*[)\]]/g)].filter(m => m.index > 0 && plausible(+m[1])).pop();
  if (paren) {
    year = +paren[1];
    // What follows the year is usually junk, but "Title (1977) (Subtitle)" isn't
    title = s.slice(0, paren.index);
  } else {
    const bare = [...s.matchAll(/(?:^|[\s-])((?:19|20)\d{2})(?=[\s-]|$)/g)].filter(m => m.index > 0 && plausible(+m[1])).pop();
    if (bare) {
      year = +bare[1];
      title = s.slice(0, bare.index);
      // Nothing after it: it may be part of the name ("Wonder Woman 1984")
      if (!s.slice(bare.index + bare[0].length).trim()) add(tidyFilm(s), null);
    }
  }
  const whole = tidyFilm(title), main = tidyFilm(title, true);
  add(whole, year);
  add(main, year);
  // "Damaged 2024 (2024)"
  if (year && main.endsWith(' ' + year)) add(main.slice(0, -5), year);
  // "01 - Iron Man", "3. Cars", "05 Rankin-Bass (…)"
  const unnumbered = main.replace(/^(?:\d{1,3}\s*[-.)]\s+|0\d\s+)/, '');
  if (unnumbered !== main) add(unnumbered, year);
  // "Tom and Jerry (The Night Before Christmas)", "Hanna Barbera - (A Christmas Story)"
  const inside = unnumbered.match(/^(.*?)\s*[-–:]?\s*\(\s*([^()]{3,})\s*\)\s*(.*)$/);
  if (inside) {
    const [, before, within, after] = inside.map(x => x.trim());
    if (before) add(`${before}: ${within}`, year);
    add(within, year, within.length < 5);
    if (before) add(`${before} ${after}`, year, true);
  }
  // "Total Recall Mind Bending Edition"
  const edition = unnumbered.match(/^(.+)\s(?:edition|version|cut|revival)$/i);
  if (edition) {
    const w = edition[1].split(' ');
    for (const n of [0, 1, 2]) {
      const left = w.slice(0, w.length - n);
      if (left.join('').length >= 4 && !/^(?:the|a|an|of|and|in|to|on|for)$/i.test(left[left.length - 1])) add(left.join(' '), year, n > 0);
    }
  }
  return out;
}

/** An exact id written in the name: "{tmdb-603}", "[tmdbid=603]", "tt0133093" */
function filmIds(...names) {
  const s = names.join(' ');
  const t = s.match(/[[{(]\s*tmdb(?:id)?\s*[-=: ]\s*(\d+)\s*[\]})]/i), i = s.match(/\b(tt\d{7,9})\b/i);
  return { tmdb_id: t ? +t[1] : null, imdb_id: i ? i[1].toLowerCase() : null };
}

/**
 * Every reading of a film file, best first. ownFolder = the folder holds just this film, so its name counts too.
 * ('shared' = it holds two, so the file's own name goes first). A year found in one of the two names is lent to the other.
 */
function movieReadings(file, ownFolder) {
  const fromFile = readFilmName(path.basename(file));
  const fromDir = ownFolder ? readFilmName(path.basename(path.dirname(file))) : [];
  const yearIn = l => (l.find(r => r.year) || {}).year || null;
  const fy = yearIn(fromFile), dy = yearIn(fromDir);
  const lists = fromDir.length && ownFolder !== 'shared' && (dy || !fy) ? [fromDir, fromFile] : [fromFile, fromDir];
  const out = [];
  const add = r => { if (!out.some(x => x.title.toLowerCase() === r.title.toLowerCase() && x.year === r.year)) out.push(r); };
  const lend = (l, y) => l.map(r => (r.year || yearIn(l) || !y ? r : { ...r, year: y, lent: true }));
  const [first, second] = [lend(lists[0], fy || dy), lend(lists[1], fy || dy)];
  if (first[0]) add(first[0]);
  if (second[0]) add(second[0]);
  for (const r of [...first.slice(1), ...second.slice(1)]) add(r);
  return out.slice(0, 10);
}
/** The name to show for a film that isn't matched (yet). */
function movieName(file, ownFolder) {
  const list = movieReadings(file, ownFolder);
  return list.find(r => r.year && !r.lent) || list[0] || { title: clean(path.basename(file, path.extname(file))), year: null };
}

module.exports = { movieReadings, movieName, readFilmName, filmIds, searchTitle, showFromPath, showKey, stripSeason, parseEdition, isVideo, isSample, parseTitleYear, parseEpisode, episodeTitleFromName, sortTitle, VIDEO_EXT };
