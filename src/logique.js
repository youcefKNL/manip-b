// Règles du jeu, sans affichage : physique du train, signaux, vitesse, portes, horaires, notes.
// Valeurs de matériel et tolérances : ordres de grandeur, à faire valider par un formateur.
export const TRAIN = { long: 208, vmaxKmh: 140, accel: .85, vPuissance: 12, freinService: .95, freinUrgence: 1.25, retardTraction: 1.0, retardFrein: .7 }
export const CRANS = ['FU', 'F5', 'F4', 'F3', 'F2', 'F1', 'N', 'T1', 'T2', 'T3', 'T4'] // index 6 = neutre
export const NEUTRE = 6
const TOL_ARRET = 12, TOL_ALERTE = 3, TOL_FU = 10, ARRET_MIN = 22

export function alea(graine) { let a = graine >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

export class Mission {
  constructor(chemin, { graine = 1, incident = true } = {}) {
    this.c = chemin; this.t = 0; this.v = 0; this.a = 0; this.cran = 1; this.effort = -TRAIN.freinService
    this.arrets = chemin.arrets; this.s = this.arrets[0].s; this.prochain = 0
    this.portes = 'fermees'; this.tPortes = 0; this.aQuai = true; this.servi = false; this.fini = null; this.urgence = null
    this.evts = []; this.journal = []; this.points = { arret: [], vitesse: 100, signaux: 100, confort: 100, horaire: 100 }
    this.exces = 0; this.dernierA = 0; this.max = 0
    const r = alea(graine)
    this.signaux = chemin.sig.map(x => ({ ...x, base: x.etats.includes('VL') ? 'VL' : 'A' }))
    // Incident : un signal fermé en pleine voie, précédé de son avertissement. Il s'ouvre après un temps d'attente.
    const cand = this.signaux.map((x, i) => i).filter(i => i > 0 && this.signaux[i].s < this.arrets.at(-1).s && this.signaux[i].s > this.s + 700 && this.signaux[i].etats.includes('S') && this.signaux[i - 1].etats.includes('A') && this.signaux[i - 1].s > this.s)
    this.ferme = incident && cand.length ? { i: cand[Math.floor(r() * cand.length)], attente: 8 + r() * 14, vu: 0 } : null
    this.horaires = this.calculerHoraires()
  }
  emettre(type, x = {}) { this.evts.push({ type, ...x }) }
  noter(gravite, texte) { this.journal.push({ t: this.t, s: this.s, gravite, texte }); this.emettre('note', { gravite, texte }) }
  // Déclivité moyenne sous toute la longueur du train, d'après la notice
  altitude(s) { const { alt, pas } = this.c, f = Math.max(0, Math.min(alt.length - 1.001, s / pas)), i = Math.floor(f); return alt[i] + (alt[i + 1] - alt[i]) * (f - i) }
  get pente() { const q = Math.max(0, this.s - TRAIN.long); return (this.altitude(this.s) - this.altitude(q)) / (this.s - q) }
  get pk() { return this.c.cale[0] + this.s * this.c.cale[1] }
  // La limite s'applique tant que la queue du train n'a pas quitté la zone
  limiteEntre(a, b) { let m = Infinity; this.c.vit.forEach((z, i) => { const fin = this.c.vit[i + 1]?.s ?? Infinity; if (z.s < b && fin > a) m = Math.min(m, z.v) }); return m }
  get limite() { return this.limiteEntre(this.s - TRAIN.long, this.s + .01) }
  etat(i) { const f = this.ferme; if (f) { if (i === f.i) return 'S'; if (i === f.i - 1) return 'A' } return this.signaux[i].base }
  get signalSuivant() { const i = this.signaux.findIndex(x => x.s > this.s); return i < 0 ? null : { ...this.signaux[i], i, etat: this.etat(i), d: this.signaux[i].s - this.s } }
  get arret() { return this.arrets[this.prochain] }
  get quai() { const a = this.arret; return a && this.c.quais.find(q => a.s >= q.a - 5 && a.s <= q.b + 5) }
  calculerHoraires() { // marche-type : accélération et freinage modérés, 6 % de marge, 30 s d'arrêt
    let t = 0; const h = [{ arr: 0, dep: 30 }]; t = 30
    for (let k = 1; k < this.arrets.length; k++) {
      const a = this.arrets[k - 1].s, b = this.arrets[k].s, n = Math.ceil((b - a) / 5), V = []
      for (let i = 0; i <= n; i++) V[i] = (this.limiteEntre(a + i * 5 - TRAIN.long, a + i * 5) - 3) / 3.6
      V[0] = V[n] = .5
      for (let i = 1; i <= n; i++) V[i] = Math.min(V[i], Math.sqrt(V[i - 1] ** 2 + 2 * .55 * 5))
      for (let i = n - 1; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * .55 * 5))
      let d = 0; for (let i = 1; i <= n; i++) d += 5 / ((V[i] + V[i - 1]) / 2)
      t += d * 1.06; h.push({ arr: t, dep: k < this.arrets.length - 1 ? t + 30 : t }); t += 30
    }
    return h
  }
  get retard() { const h = this.horaires[this.prochain]; return this.aQuai ? this.t - h.dep : this.t - h.arr }

  regler(cran) { cran = Math.max(0, Math.min(CRANS.length - 1, cran)); if (cran === this.cran) return; if (cran === 0 && this.v > 0) this.noter('info', "Freinage d'urgence commandé"); this.cran = cran; this.emettre('cran') }
  ouvrir(cote) {
    if (this.portes !== 'fermees' || this.fini) return
    const q = this.quai, d = this.s - (this.arret?.s ?? 0)
    if (this.v > .05) return this.refuser('Portes bloquées : le train roule')
    if (this.servi || !this.aQuai && !this.essayerArret()) return this.refuser(!q || Math.abs(d) > 60 ? 'Pas de quai ici' : d < 0 ? `Avance encore de ${Math.round(-d)} m` : `Arrêt dépassé de ${Math.round(d)} m`)
    if (cote !== q.cote) { this.points.signaux -= 25; return this.noter('grave', 'Portes commandées du mauvais côté') }
    this.portes = 'ouvertes'; this.tPortes = 0; this.emettre('ouverture')
  }
  fermer() { if (this.portes !== 'ouvertes') return; if (this.tPortes < ARRET_MIN) return this.refuser('Montée et descente en cours'); this.portes = 'fermeture'; this.tPortes = 0; this.emettre('fermeture') }
  refuser(texte) { this.emettre('refus', { texte }) }
  essayerArret() {
    const a = this.arret, q = this.quai; if (!a || !q) return false
    const d = this.s - a.s, train = this.s <= q.b + 1 && this.s - TRAIN.long >= q.a - 3
    if (Math.abs(d) > TOL_ARRET && !train) return false
    this.aQuai = true; this.points.arret.push(Math.max(0, Math.round(100 - Math.max(0, Math.abs(d) - 1) * 6)))
    this.noter(Math.abs(d) <= 3 ? 'bien' : 'info', `${a.nom} : arrêt à ${Math.abs(d).toFixed(1).replace('.', ',')} m du repère${d > .05 ? ' (après)' : d < -.05 ? ' (avant)' : ''}`)
    const ret = this.t - this.horaires[this.prochain].arr; if (ret > 20) this.points.horaire -= Math.min(20, (ret - 20) / 4)
    if (this.prochain === this.arrets.length - 1) this.finir('arrive')
    return true
  }
  finir(raison, texte) { if (this.fini) return; this.fini = { raison, texte }; this.emettre('fin') }
  bilan() {
    const p = this.points, b = x => Math.max(0, Math.min(100, Math.round(x)))
    const arret = this.arrets.length - 1 ? b(p.arret.reduce((x, y) => x + y, 0) / (this.arrets.length - 1)) : 0
    const r = { arret, vitesse: b(p.vitesse), signaux: b(p.signaux), confort: b(p.confort), horaire: b(p.horaire) }
    r.total = this.fini?.raison === 'arrive' ? b(r.arret * .25 + r.vitesse * .25 + r.signaux * .25 + r.confort * .15 + r.horaire * .1) : 0
    return r
  }

  avancer(dt) {
    if (this.fini) return
    this.t += dt; this.tPortes += dt
    if (this.portes === 'fermeture' && this.tPortes > 4) { this.portes = 'fermees'; this.servi = true; this.emettre('verrouillees') }
    // effort demandé
    const T = TRAIN, roule = this.v > .02, tractionOk = this.portes === 'fermees' && !this.urgence
    let cible = this.cran > NEUTRE ? (tractionOk ? T.accel * (this.cran - NEUTRE) / 4 : 0) : -T.freinService * (NEUTRE - this.cran) / 5
    if (this.cran > NEUTRE && !tractionOk && !this.avertiTraction) { this.avertiTraction = true; this.refuser(this.urgence ? "Attends l'arrêt, puis reviens en freinage" : 'Pas de traction : portes ouvertes') }
    if (this.cran <= NEUTRE) this.avertiTraction = false
    if (this.cran === 0 || this.urgence) cible = -T.freinUrgence
    this.effort += (cible - this.effort) * Math.min(1, dt / (cible < this.effort ? T.retardFrein : T.retardTraction))
    let a = this.effort
    if (a > 0) a *= Math.min(1, T.vPuissance / Math.max(this.v, .1))
    const g = -9.81 * this.pente
    const res = roule ? .012 + .0004 * this.v + .00007 * this.v * this.v : 0
    let acc = a + g - res
    if (!roule && this.effort <= 0) { // à l'arrêt, le frein (ou le frottement) retient le train
      if (this.effort < -.1 || Math.abs(g) < .02) acc = 0
      acc = Math.max(0, acc)
    }
    const v0 = this.v; this.v = Math.max(0, this.v + acc * dt); if (v0 > 0 && this.v < .025 && this.effort < -.1) this.v = 0
    const reel = (this.v - v0) / dt
    const a0 = this.a; this.a += (reel - a0) * Math.min(1, dt * 4)
    if (roule && this.v > .3) { if (Math.abs(this.a - a0) / dt > .9) this.points.confort -= dt * 12; if (reel < -1.02) this.points.confort -= dt * 4 } // à-coups et freinages trop forts
    if (v0 > .3 && this.v === 0) this.emettre('arret', { sec: this.effort < -.45 }), this.effort < -.45 && (this.points.confort -= 6)
    const s0 = this.s; this.s += (v0 + this.v) / 2 * dt; this.max = Math.max(this.max, this.v)
    // départ
    if (this.aQuai && this.s - s0 > 0 && Math.abs(this.s - this.arret.s) > 3 && this.v > .5) {
      const h = this.horaires[this.prochain]
      if (!this.servi) { this.points.signaux -= 15; this.noter('grave', `Départ de ${this.arret.nom} sans avoir ouvert les portes`) }
      else if (this.t < h.dep - 8) { this.points.horaire -= 10; this.noter('attention', `Départ en avance de ${Math.round(h.dep - this.t)} s`) }
      this.aQuai = false; this.servi = false; this.prochain++; this.emettre('depart')
    }
    // gare brûlée
    const ar = this.arret, q = this.quai
    if (!this.aQuai && ar && q && this.s > q.b + 30 && this.prochain < this.arrets.length - 1) { this.points.arret.push(0); this.noter('grave', `${ar.nom} : gare non desservie`); this.prochain++ }
    if (this.s > this.c.long - 4) { this.v = 0; this.points.signaux = 0; this.noter('grave', 'Heurtoir touché'); this.finir('echec', 'Le train a touché le heurtoir.') }
    if (!this.aQuai && this.v === 0 && ar && q && Math.abs(this.s - ar.s) <= 4 && !this.fini) this.essayerArret()
    // signaux
    const f = this.ferme
    if (f && this.signaux[f.i].s - this.s < 260 && this.v < 4) { f.vu += dt; if (f.vu > f.attente) { this.ferme = null; this.emettre('ouvertureSignal'); this.noter('info', `Signal ${this.signaux[f.i].ref} ouvert`) } }
    this.signaux.forEach((x, i) => {
      if (!(x.s > s0 && x.s <= this.s)) return
      const e = this.etat(i); this.emettre('signal', { etat: e, ref: x.ref })
      if (e === 'S') { this.points.signaux = 0; this.urgence = 'signal'; this.v0Signal = this.v; this.noter('grave', `Signal ${x.ref} fermé franchi`); this.echec = 'Un signal fermé a été franchi.' }
      else if (e === 'A') this.dernierA = this.t
    })
    // vitesse
    const kmh = this.v * 3.6, ex = kmh - this.limite
    if (ex > TOL_ALERTE) { this.points.vitesse -= dt * (ex > 6 ? 4 : 1.5); if (!this.exces) { this.exces = 1; this.noter('attention', `Survitesse : ${Math.round(kmh)} pour ${this.limite} km/h`); this.emettre('survitesse') } } else if (ex < 1) this.exces = 0
    if (ex > TOL_FU && !this.urgence) { this.urgence = 'vitesse'; this.points.vitesse -= 30; this.noter('grave', "Contrôle de vitesse : freinage d'urgence") }
    if (this.urgence && this.v === 0) { if (this.urgence === 'signal') this.finir('echec', this.echec); else if (this.cran < NEUTRE) { this.urgence = null; this.emettre('rearme') } }
  }

  // Prochains points à annoncer (mode apprentissage)
  reperes() {
    const r = [], lim = this.limiteEntre(this.s, this.s + .01)
    const z = this.c.vit.find(z => z.s > this.s + 1); if (z && z.v !== lim) r.push({ k: 'vitesse', v: z.v, d: z.s - this.s, baisse: z.v < lim })
    const g = this.signalSuivant; if (g) r.push({ k: 'signal', etat: g.etat, ref: g.ref, vr: g.vr, d: g.d })
    const p = this.c.pan.find(p => p.t[0] === 'P' && p.s > this.s); if (p && p.s - this.s < 700) r.push({ k: 'panto', t: p.t, d: p.s - this.s })
    if (this.arret && !this.aQuai) r.push({ k: 'arret', nom: this.arret.nom, d: this.arret.s - this.s })
    return r.sort((a, b) => a.d - b.d)
  }
  // Vitesse conseillée : courbe de freinage à 0,55 m/s² vers le point le plus contraignant
  conseil() {
    let v = this.limite; const vers = (d, cible) => Math.sqrt((cible / 3.6) ** 2 + 2 * .55 * Math.max(0, d)) * 3.6
    for (const z of this.c.vit) if (z.s > this.s) v = Math.min(v, vers(z.s - this.s - 8, z.v))
    if (this.arret && !this.aQuai) v = Math.min(v, vers(this.arret.s - this.s, 0))
    this.signaux.forEach((x, i) => { if (x.s > this.s && this.etat(i) === 'S') v = Math.min(v, vers(x.s - this.s - 25, 0)) })
    return v
  }
}
