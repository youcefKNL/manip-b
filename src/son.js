// Sons synthétisés : roulement, moteurs, freins, avertisseur, portes.
export class Son {
  constructor() { this.actif = true }
  demarrer() {
    if (this.x) return this.x.resume()
    const x = this.x = new (window.AudioContext || window.webkitAudioContext)(), n = x.sampleRate * 2, b = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0)
    let q = 0; for (let i = 0; i < n; i++) { q = q * .96 + (Math.random() * 2 - 1) * .2; d[i] = q }
    this.sortie = x.createGain(); this.sortie.gain.value = .7; this.sortie.connect(x.destination)
    const bruit = (type, f, Q = 1) => { const s = x.createBufferSource(); s.buffer = b; s.loop = true; const t = x.createBiquadFilter(); t.type = type; t.frequency.value = f; t.Q.value = Q; const g = x.createGain(); g.gain.value = 0; s.connect(t).connect(g).connect(this.sortie); s.start(); return { t, g } }
    this.roule = bruit('lowpass', 200); this.air = bruit('bandpass', 1500, .6); this.frein = bruit('bandpass', 2600, 5); this.eau = bruit('highpass', 1400)
    this.mot = [1, 2.02].map((k, i) => { const o = x.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = x.createGain(); g.gain.value = 0; o.connect(f).connect(g).connect(this.sortie); o.start(); return { o, g, k } })
  }
  maj(v, effort) {
    if (!this.x) return; const t = this.x.currentTime, r = (p, a) => p.setTargetAtTime(a, t, .08), k = Math.min(1, v / 20)
    r(this.roule.g.gain, k * .9); r(this.roule.t.frequency, 120 + v * 24); r(this.air.g.gain, k * k * .16); r(this.frein.g.gain, effort < -.3 && v > .4 && v < 7 ? .16 * -effort * (1 - v / 7) : 0)
    for (const m of this.mot) { r(m.o.frequency, 45 + v * 21 * m.k); r(m.g.gain, v > .1 ? Math.abs(effort) * .035 * Math.min(1, v / 3) : 0) }
  }
  note(f, d, vol = .12, type = 'square', quand = 0) { if (!this.x) return; const t = this.x.currentTime + quand, o = this.x.createOscillator(), g = this.x.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + d - .03); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(this.sortie); o.start(t); o.stop(t + d) }
  pluie(o) { this.eau.g.gain.value = o ? .55 : 0 }
  cran() { this.note(190, .035, .05) }
  avertisseur() { for (const f of [370, 466]) this.note(f, .7, .13, 'sawtooth') }
  fermeture() { for (let i = 0; i < 8; i++) this.note(880, .22, .07, 'square', i * .4) }
  alerte() { for (let i = 0; i < 3; i++) this.note(1250, .12, .1, 'square', i * .2) }
  refus() { this.note(150, .16, .09) }
  couper(o) { this.actif = !o; if (this.sortie) this.sortie.gain.value = o ? 0 : .7 }
  pause(o) { this.x?.[o ? 'suspend' : 'resume']() }
}
