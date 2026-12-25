// One policy for browser, native-wrapper, casting and server playback requests.
(function (root, factory) {
  const policy = factory();
  if (typeof module === 'object' && module.exports) module.exports = policy;
  else root.PlaybackQuality = policy;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const QUALITY = '1080';
  function probe(item) { try { return typeof item?.probe === 'string' ? JSON.parse(item.probe) || {} : item?.probe || {}; } catch { return {}; } }
  function sourceHeight(item) { const h = Number(probe(item).height); return Number.isFinite(h) && h > 0 ? h : null; }
  function requiredHeight(item) { return Math.min(sourceHeight(item) || 1080, 1080); }
  function scaleFilter(item, maxHeight = 1080) {
    const p = probe(item), h = sourceHeight(item), w = Number(p.width);
    if (!h || !Number.isFinite(w) || w <= 0) return `scale=-2:'min(${maxHeight},trunc(ih/2)*2)'`;
    const outH = Math.max(2, Math.floor(Math.min(h, maxHeight) / 2) * 2);
    const outW = Math.max(2, Math.round(w * outH / h / 2) * 2);
    return `scale=${outW}:${outH}`;
  }
  // HDR → normal colours on the processor. Without this, converted HDR films look grey and washed out.
  const TONEMAP = 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv';
  function toneMap(item, hasZscale = true) { return probe(item).hdr && hasZscale ? TONEMAP + ',' : ''; }
  /**
   * How to convert a soundtrack.
   * - Device plays surround: keep 5.1.
   * - Otherwise fold surround into stereo with the voices (centre channel) kept forward. ffmpeg's own fold-down keeps
   *   music and effects at full strength over the voices, and loud scenes can go past the maximum and distort.
   */
  function audioArgs(item, { audioIndex = 0, surround = false, night = false } = {}) {
    const ch = Number((probe(item).audio || [])[audioIndex || 0]?.channels) || 2;
    if (night) {
      // Night mode: lift dialogue (centre channel) and squash loud bangs
      const af = [];
      if (ch >= 6) af.push('pan=stereo|FL=0.6*FC+0.4*FL+0.25*BL+0.25*SL|FR=0.6*FC+0.4*FR+0.25*BR+0.25*SR');
      af.push('acompressor=threshold=0.06:ratio=6:attack=5:release=250:makeup=3', 'equalizer=f=2500:t=q:w=1:g=4', 'alimiter=limit=0.9');
      return ['-af', af.join(','), '-c:a', 'aac', '-ac', '2', '-b:a', '192k'];
    }
    if (surround && ch >= 6) return ['-c:a', 'aac', '-ac', '6', '-b:a', '384k'];
    if (ch >= 6) {
      return ['-af', 'pan=stereo|FL=0.9*FC+0.65*FL+0.35*BL+0.35*SL|FR=0.9*FC+0.65*FR+0.35*BR+0.35*SR,alimiter=limit=0.85:level=0',
        '-c:a', 'aac', '-ac', '2', '-b:a', '192k'];
    }
    return ['-c:a', 'aac', '-ac', '2', '-b:a', '192k'];
  }
  function recovery(state) {
    if (state.mode === 'direct' && !state.forceHls) return { forceHls: true };
    if (!state.forceTranscode) return { forceTranscode: true };
    return null; // Stop with an explanation; never reduce resolution to mask a failure.
  }
  function label(info) {
    const h = Number(info.sourceHeight);
    const resolution = h > 0 && h < 1080 ? `Source ${h}p` : '1080p';
    return resolution + (info.prepared ? ' · Ready copy' : info.mode === 'direct' ? ' · Direct' : info.transcoding ? ' · Converting' : ' · Direct stream');
  }
  return Object.freeze({ QUALITY, probe, sourceHeight, requiredHeight, scaleFilter, toneMap, audioArgs, recovery, label });
});
