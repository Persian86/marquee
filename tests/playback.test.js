// Real-file checks for the seek, H.265 and sound changes, plus the "away from home" sign-in rules.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const Q = require('../public/js/playback-quality');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mq-play-'));
process.env.CONFIG_DIR = path.join(tmp, 'config'); process.env.TRANSCODE_DIR = path.join(tmp, 'transcode');
const ff = (...a) => spawnSync('ffmpeg', ['-y', '-v', 'error', ...a], { encoding: 'utf8', timeout: 60000 });
const available = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const film = (codec, extra = {}) => ({ probe: JSON.stringify({ video_codec: codec, pix_fmt: 'yuv420p', format_name: 'matroska,webm', height: 1080, width: 1920, bitrate: 4e6, audio: [{ codec: 'ac3', channels: 6 }], ...extra }) });

test('H.265 passes through only when the device can stream it', () => {
  const s = require('../server/stream');
  const d = (item, caps, burn = null) => s.decide(item, '1080', { h264: true, ...caps }, 0, burn);
  assert.equal(d(film('hevc'), { hevcHls: true }).copyVideo, true);
  assert.equal(d(film('hevc'), { hevc: true }).copyVideo, false, 'older apps keep converting');
  assert.equal(d(film('hevc', { pix_fmt: 'yuv420p10le' }), { hevcHls: true }).copyVideo, false);
  assert.equal(d(film('hevc', { pix_fmt: 'yuv420p10le' }), { hevcHls: true, hevc10: true }).copyVideo, true);
  assert.equal(d(film('hevc', { hdr: true, color_transfer: 'smpte2084' }), { hevcHls: true, hevc10: true }).copyVideo, false);
  assert.equal(d(film('hevc', { height: 2160, width: 3840 }), { hevcHls: true }).copyVideo, false);
  assert.equal(d(film('hevc'), { hevcHls: true }, 0).copyVideo, false, 'picture subtitles have to be drawn on');
});

test('surround is kept only for surround devices', () => {
  assert.ok(Q.audioArgs(film('h264'), { surround: true }).includes('6'));
  assert.match(Q.audioArgs(film('h264')).join(' '), /pan=stereo/);
  assert.doesNotMatch(Q.audioArgs(film('h264', { audio: [{ codec: 'dts', channels: 2 }] }), { surround: true }).join(' '), /pan|-ac 6/);
  assert.match(Q.audioArgs(film('h264'), { surround: true, night: true }).join(' '), /acompressor/);
});

test('a passed-through stream reports where it really starts', { skip: !available }, async () => {
  const f = path.join(tmp, 'gop.mkv');
  assert.equal(ff('-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=40', '-c:v', 'libx264', '-g', '240', '-keyint_min', '240', '-sc_threshold', '0', f).status, 0);
  const s = require('../server/stream');
  assert.ok(Math.abs(await s.keyframeBefore({ path: f }, 27) - 20) < 0.1);
  assert.equal(await s.keyframeBefore({ path: f }, 0), 0);
  assert.equal(await s.keyframeBefore({ path: '/nope.mkv' }, 9), 9);
});

test('voices stand out more over effects, and loud scenes do not distort, for every surround layout', { skip: !available }, () => {
  const run = (layout, exprs, args) => {
    const src = path.join(tmp, 'v.wav'), out = path.join(tmp, 'o.m4a');
    assert.equal(ff('-f', 'lavfi', '-i', `aevalsrc=${exprs.join('|')}:c=${layout}:s=48000:d=3`, src).status, 0);
    const r = ff('-i', src, ...args, out); assert.equal(r.status, 0, r.stderr);
    const e = spawnSync('ffmpeg', ['-i', out, '-af', 'astats=measure_perchannel=none', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    return { rms: +/RMS level dB: (-?[\d.]+)/.exec(e)[1], peak: +/Peak level dB: (-?[\d.]+)/.exec(e)[1] };
  };
  const plain = ['-c:a', 'aac', '-ac', '2'];
  for (const [layout, n] of [['5.1', 6], ['5.1(side)', 6], ['7.1', 8]]) {
    const mine = Q.audioArgs(film('h264', { audio: [{ channels: n }] }));
    const only = pick => Array.from({ length: n }, (_, i) => (pick(i) ? '0.1*sin(2*PI*1000*t)' : '0'));
    const voice = only(i => i === 2), effects = only(i => i !== 2 && i !== 3);
    const gain = args => run(layout, voice, args).rms - run(layout, effects, args).rms;
    assert.ok(gain(mine) - gain(plain) > 4, `${layout}: voices over effects ${gain(plain)} → ${gain(mine)} dB`);
    const loud = Array.from({ length: n }, () => '0.8*sin(2*PI*300*t)');
    assert.ok(run(layout, loud, plain).peak > 1, 'the plain fold-down does overshoot');
    assert.ok(run(layout, loud, mine).peak < 0.5, `${layout} distorts`);
    console.log(`# ${layout}: voices ${(gain(mine) - gain(plain)).toFixed(1)} dB clearer over effects`);
  }
});

test('only visitors from the internet count as outside', () => {
  const { isOutside } = require('../server/common');
  const r = (ip, host) => isOutside({ ip, headers: { host } });
  for (const x of [['192.168.80.20', '192.168.80.45:8420'], ['::ffff:172.17.0.1', '192.168.80.45:8420'], ['100.101.1.2', 'fygo.tail1.ts.net'], ['192.168.80.5', 'fygo:8420'], ['127.0.0.1', 'localhost:8420']]) assert.equal(r(...x), false, x.join(' '));
  for (const x of [['203.0.113.9', '192.168.80.45:8420'], ['172.17.0.1', 'movies.ghostai.jp.net'], ['2001:db8::1', 'movies.ghostai.jp.net']]) assert.equal(r(...x), true, x.join(' '));
});
