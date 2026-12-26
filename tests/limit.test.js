// Ghost's child safety: a rating limit from outside can only ever make a profile see less.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mq-limit-'));
const PORT = 8000 + Math.floor(Math.random() * 1500), base = `http://127.0.0.1:${PORT}`;

test('limits by cookie and by app key', { timeout: 60000 }, async t => {
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.js'],
    { env: { ...process.env, PORT: String(PORT), CONFIG_DIR: dir, DEFAULT_LIBRARIES: '', SCAN_INTERVAL_MIN: '0' }, stdio: 'ignore' });
  t.after(() => child.kill());
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/api/status')).ok) break; } catch {} await new Promise(r => setTimeout(r, 250)); }
  process.env.CONFIG_DIR = dir;
  const { db } = require('../server/db');
  const lib = Number(db.prepare("INSERT INTO libraries(name,type,path,kids_safe) VALUES ('Films','movie','/nowhere',0)").run().lastInsertRowid);
  const add = (title, level) => Number(db.prepare("INSERT INTO items(library_id,type,title,sort_title,path,level,added_at) VALUES (?,'movie',?,?,?,?,?)").run(lib, title, title.toLowerCase(), '/nowhere/' + title, level, Date.now()).lastInsertRowid);
  const ids = { g: add('Gentle', 0), pg: add('Perky', 1), m: add('Mature', 2), none: add('Mystery', null) };
  db.prepare("INSERT INTO profiles(name,color,is_admin,is_kids,max_level,created_at) VALUES ('Grown','#fff',1,0,4,1),('Teen','#fff',0,0,1,1)").run();
  const pid = n => db.prepare('SELECT id FROM profiles WHERE name=?').get(n).id;
  const session = (n, tok) => db.prepare('INSERT INTO sessions(token,profile_id,created_at,last_seen,guest) VALUES (?,?,?,?,0)').run(tok, pid(n), Date.now(), Date.now());
  session('Grown', 'a'.repeat(64)); session('Teen', 'b'.repeat(64));
  db.prepare("INSERT INTO app_tokens(token,profile_id,kind,name,created_at) VALUES ('mq_test',?,'assistant','Ghost',1)").run(pid('Grown'));
  const get = async (p, limit, who = 'a') => (await fetch(base + p, { headers: { cookie: `mq_session=${who.repeat(64)}` + (limit == null ? '' : `; mq_limit=${limit}`) } })).status;
  const sees = async (limit, who) => { const out = []; for (const k of Object.keys(ids)) if (await get(`/api/items/${ids[k]}`, limit, who) === 200) out.push(k); return out.join(); };
  assert.equal(await sees(null), 'g,pg,m,none');
  assert.equal(await sees(0), 'g'); assert.equal(await sees(1), 'g,pg');
  assert.equal(await sees(4, 'b'), 'g,pg', 'a limit never raises what the profile may see');
  assert.equal(await sees('9'), 'g,pg,m,none');
  assert.equal(await get('/api/admin/overview'), 200); assert.equal(await get('/api/admin/overview', 0), 403);

  const ask = async (text, maxLevel) => (await (await fetch(base + '/ext/v1/assistant', { method: 'POST', headers: { authorization: 'Bearer mq_test', 'content-type': 'application/json' }, body: JSON.stringify({ text, maxLevel }) })).json());
  assert.equal((await ask('play mature')).ok, true);
  assert.equal((await ask('play mature', 0)).ok, false); assert.equal((await ask('play mystery', 0)).ok, false);
  assert.equal((await ask('play gentle', 0)).action.itemId, ids.g);
  assert.equal((await ask('play perky', 0)).ok, false); assert.equal((await ask('play perky', 1)).action.itemId, ids.pg);
  assert.equal((await ask('play mature', 'lots')).ok, false, 'nonsense counts as G');
  db.prepare('INSERT INTO progress(profile_id,item_id,position,duration,watched,updated_at) VALUES (?,?,600,6000,0,?)').run(pid('Grown'), ids.m, Date.now());
  assert.equal((await ask('continue watching')).ok, true); assert.equal((await ask('continue watching', 0)).ok, false);
  const widget = async q => (await (await fetch(base + '/ext/v1/widget' + q, { headers: { authorization: 'Bearer mq_test' } })).json());
  assert.equal((await widget('?maxLevel=0')).continueWatching.length, 0);
  assert.deepEqual((await widget('?maxLevel=0')).newArrivals.map(x => x.title), ['Gentle']);
  const caps = await (await fetch(base + '/ext/v1/assistant/capabilities', { headers: { authorization: 'Bearer mq_test' } })).json();
  assert.equal(caps.maxLevel, 1);
});
