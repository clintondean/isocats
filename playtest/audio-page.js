// injected into the page: renders the real ClanAudioManager through OfflineAudioContext
window.AudioLab = (() => {
  const SR = 44100
  const seeded = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const db = (x) => x > 0 ? +(20 * Math.log10(x)).toFixed(1) : -999
  function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]];[im[i], im[j]] = [im[j], im[i]] } } for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const wr = Math.cos(a * k), wi = Math.sin(a * k), p = i + k, q = p + len / 2; const xr = re[q] * wr - im[q] * wi, xi = re[q] * wi + im[q] * wr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi } } }
  const A = (f) => { const f2 = f * f; return (148693636 * f2 * f2) / ((f2 + 424.36) * Math.sqrt((f2 + 11599.29) * (f2 + 544496.41)) * (f2 + 148693636)) * 1.2589 }
  const EDGES = [0, 125, 250, 500, 1000, 2000, 4000, 8000, 22050]
  function analyse(buf, from = 0) {
    const chans = [0, 1].map((c) => buf.getChannelData(Math.min(c, buf.numberOfChannels - 1))); let sum = 0, peak = 0, n = 0
    for (const d of chans) for (let i = Math.floor(from * SR); i < d.length; i++) { const v = d[i]; sum += v * v; n++; if (Math.abs(v) > peak) peak = Math.abs(v) }
    const N = 4096, bands = new Array(8).fill(0); let aw = 0, tot = 0; const L = chans[0], R = chans[1]; let blocks = 0
    for (let s = Math.floor(from * SR); s + N < L.length; s += N * 4) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (L[s + i] + R[s + i]) / 2 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); fft(re, im); for (let k = 1; k < N / 2; k++) { const p = re[k] ** 2 + im[k] ** 2, f = k * SR / N; tot += p; aw += p * A(f) ** 2; bands[EDGES.findIndex((e, i) => f >= e && f < EDGES[i + 1])] += p } blocks++ }
    // loudest and quietest second
    let lo = 1e9, hi = 0; for (let s = Math.floor(from * SR); s + SR <= L.length; s += SR) { let q = 0; for (let i = s; i < s + SR; i++) q += L[i] ** 2 + R[i] ** 2; q = Math.sqrt(q / SR / 2); lo = Math.min(lo, q); hi = Math.max(hi, q) }
    const rms = Math.sqrt(sum / n)
    return { rms: db(rms), dBA: db(rms * Math.sqrt(aw / tot)), peak: db(peak), secLo: db(lo), secHi: db(hi), bands: bands.map((b) => +(b / tot).toFixed(3)) }
  }
  async function render({ clan, seconds, time, season, storm = false, pos = null, zoom = 0.58, seed = 1, only = null, alert = null, alertAt = 5, keep = false, settings = {} }) {
    const real = window.AudioContext, rnd = Math.random; Math.random = seeded(seed)
    const { ClanAudioManager } = await import('/isocats/src/render/sound.ts'); const { createAmbientEmitters } = await import('/isocats/src/render/soundLibrary.ts')
    const { createClanAmbience } = await import('/isocats/src/render/ambience.ts')
    const w = Object.values(await import(`/isocats/src/world/${clan}ClanWorld.ts`)).find((v) => v && v.layout && v.terrain)
    let amb = createClanAmbience(w), em = createAmbientEmitters(w); if (only === 'beds') amb = { ...amb, calls: [] }; if (only === 'alert') { amb = null; em = [] } if (only === 'synth') em = []; if (only === 'synthbeds') { amb = { ...amb, calls: [] }; em = [] } if (typeof only === 'object' && only) { amb = { ...amb, beds: amb.beds.filter((b) => b.id === only.bed), calls: [] }; em = [] }
    const off = new OfflineAudioContext(2, SR * seconds, SR); window.AudioContext = function () { return off }
    localStorage.clear(); const el = document.createElement('div'); const m = new ClanAudioManager(el, em, amb); m.updateSettings({ masterVolume: 0.8, ambientVolume: 0.6, lifeVolume: 0.6, alertsVolume: 0.8, muted: false, ...settings }); el.dispatchEvent(new Event('pointerdown')); await new Promise((r) => setTimeout(r, 20)); window.AudioContext = real
    const f = pos ?? w.camera.initialCameraPose.focus; const snap = { timeOfDay: time, currentSeason: season, activeWorldEvents: storm ? [{ kind: 'thunderstorm', elapsedMs: 1e9, durationMs: 1e5 }] : [] }
    m.updateListener({ x: f.x, y: 1, z: f.z }, { zoom, minZoom: 0.17, maxZoom: 2.4, aspect: 1.6 })
    let alerted = false; const step = () => { m.updateAmbient(snap); if (alert && !alerted && off.currentTime >= alertAt) { alerted = true; m.playAlert(alert) } }
    for (let t = 0; t < seconds; t += 0.25) off.suspend(t).then(async () => { step(); if (m.pendingAmbient.size) for (let i = 0; i < 400 && m.pendingAmbient.size; i++) await new Promise((r) => setTimeout(r, 25)); if (alerted === true) { alerted = 2; await new Promise((r) => setTimeout(r, 300)) } off.resume() })
    const t0 = performance.now(); const buf = await off.startRendering(); const ms = performance.now() - t0
    const dbg = m.getDebugSnapshot(); m.dispose(); Math.random = rnd; const played = dbg.territory?.played ?? []; const out = { ...analyse(buf, alert ? 0 : 10), ms: Math.round(ms), calls: played.length, perMin: +(played.length / seconds * 60).toFixed(1), minGap: +Math.min(...played.slice(1).map((p, i) => p.at - played[i].at)).toFixed(1), kinds: played.reduce((a, p) => (a[p.kind] = (a[p.kind] ?? 0) + 1, a), {}), levels: dbg.territory?.beds, water: dbg.ambient }
    if (keep) out.buf = buf; return out
  }
  // Loudest `win`-second stretch of a buffer between two times: its RMS (both channels) and where it starts.
  function loudest(buf, from, to, win = 0.4) {
    const L = buf.getChannelData(0), R = buf.getChannelData(Math.min(1, buf.numberOfChannels - 1)), hop = Math.floor(SR * 0.05), n = Math.floor(SR * win); let best = 0, at = from
    for (let s = Math.floor(from * SR); s + n <= Math.min(L.length, Math.floor(to * SR)); s += hop) { let q = 0; for (let i = s; i < s + n; i++) q += L[i] ** 2 + R[i] ** 2; if (q > best) { best = q; at = s / SR } }
    return { rms: Math.sqrt(best / n / 2), at }
  }
  const stingCache = {}
  /**
   * How far each alert stands above the loudest background moment it could land on.
   * 1. Renders the scene with no alert and finds its loudest 0.4 s.
   * 2. Renders each sting alone and takes its loudest 0.4 s.
   * 3. Renders the scene again with the sting fired on that loudest moment but the Alerts slider at 0,
   *    so what is left is exactly the background the player hears under the sting (ducked, limited).
   * headroom = 2 minus 3, in dB. `open` is 2 minus 1: the sting against the background with no ducking at all.
   */
  async function headroom({ clan, scene = 'storm', zoom = 0.58, seed = 7, seconds = 60, kinds, settings = {} }) {
    const base = { clan, seed, zoom, settings, time: scene === 'night' ? 0 : 12, season: 'greenleaf', storm: scene === 'storm' }
    const bg = await render({ ...base, seconds, keep: true }); const pk = loudest(bg.buf, 8, seconds - 2.5)
    const out = { clan, scene, zoom, bgRms: bg.rms, bgLoudest: db(pk.rms), bgLoudestAt: +pk.at.toFixed(2), bgSamplePeak: bg.peak, alerts: {} }
    for (const kind of kinds) {
      const key = kind + JSON.stringify(settings)
      if (!stingCache[key]) { const a = await render({ clan, seconds: 4, time: 12, season: 'greenleaf', only: 'alert', alert: kind, alertAt: 1, keep: true, settings }); stingCache[key] = { lvl: loudest(a.buf, 0.9, 4).rms, peak: a.peak } }
      const alertAt = Math.max(1, Math.floor((pk.at - 0.1) * 4) / 4)
      const d = await render({ ...base, seconds: Math.ceil(alertAt + 3), alert: kind, alertAt, keep: true, settings: { ...settings, alertsVolume: 0 } })
      const under = loudest(d.buf, alertAt, alertAt + 1.5)
      out.alerts[kind] = { sting: db(stingCache[key].lvl), under: db(under.rms), headroom: +(db(stingCache[key].lvl) - db(under.rms)).toFixed(1), open: +(db(stingCache[key].lvl) - db(pk.rms)).toFixed(1) }
    }
    return out
  }
  return { render, analyse, headroom, loudest, SR, db, seeded }
})()
