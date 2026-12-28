// Vérifie la logique : un conducteur automatique fait chaque sens, puis on provoque les fautes.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { Mission, TRAIN, NEUTRE } from '../src/logique.js'
import { NOTICE } from './notice.mjs'
import { pilote } from '../src/pilote.js'
import { MARQUISES } from '../src/gares.js'
const m = JSON.parse(fs.readFileSync(new URL('../src/monde.json', import.meta.url))), DT = 1 / 60
for (const sens of ['aller', 'retour']) {
  const c = m[sens]
  assert.equal(c.arrets.length, 4); assert.equal(c.quais.length, 4, sens + ' : un quai par gare')
  c.quais.forEach(q => assert.ok(q.b - q.a >= TRAIN.long, `${sens} : quai trop court ${q.b - q.a}`))
  for (let i = 4; i < c.p.length; i += 3) assert.ok(Math.abs(c.p[i] - c.p[i - 3]) / c.pas < .035, 'pente aberrante')
  for (let g = 1; g <= 12; g++) {
    const x = new Mission(c, { graine: g }); let n = 0
    while (!x.fini && n++ < 60 * 1500) { pilote(x); x.avancer(DT) }
    const b = x.bilan(), graves = x.journal.filter(j => j.gravite === 'grave')
    assert.equal(x.fini?.raison, 'arrive', `${sens}/${g} bloqué à ${x.s.toFixed(0)} m : ${JSON.stringify(x.journal.slice(-3))}`)
    assert.equal(graves.length, 0, JSON.stringify(graves)); assert.ok(x.ferme === null, 'le signal fermé doit avoir été rencontré')
    if (g === 1) console.log(sens, `${(x.t / 60).toFixed(1)} min, max ${(x.max * 3.6).toFixed(0)} km/h`, b, 'horaires', x.horaires.map(h => Math.round(h.arr)).join('/'), x.journal.map(j => j.texte).join(' | '))
  }
  // conformité à la notice B-531
  assert.deepEqual(c.sig.map(x => x.ref), NOTICE[sens].sig.map(x => x.ref)); c.sig.forEach(x => assert.ok(Math.abs(c.cale[0] + x.s * c.cale[1] - x.pk) < .001, 'PK du signal ' + x.ref))
  assert.deepEqual(c.sig.map(x => x.s), c.sig.map(x => x.s).sort((a, b) => a - b))
  // rien sur les voies ni sur les quais
  { const n = c.p.length / 3, dans = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k }, bas = m.bat.filter(b => !b[1]).map(b => { const P = []; for (let i = 3; i < b.length; i += 2) P.push([b[i], b[i + 1]]); return P })
    for (let i = 1; i < n - 1; i++) { const x = c.p[i * 3], z = c.p[i * 3 + 2], dx = c.p[i * 3 + 3] - c.p[i * 3 - 3], dz = c.p[i * 3 + 5] - c.p[i * 3 - 1], l = Math.hypot(dx, dz), q = c.quais.find(q => i * c.pas > q.a && i * c.pas < q.b), sg = q?.cote === 'G' ? -1 : 1
      for (const d of [-1.8, 0, 1.8, ...(q ? [3, 4.5, 5.7].map(v => v * sg) : [])]) { const X = x - dz / l * d, Z = z + dx / l * d; assert.ok(!bas.some(P => dans(P, X, Z)), `${sens} : bâtiment sur ${Math.abs(d) > 2 ? 'le quai' : 'la voie'} à ${(i * c.pas).toFixed(0)} m`) } } }
  // fautes
  let x = new Mission(c, { graine: 3 }); x.servi = true
  for (let i = 0; i < 60 * 400 && !x.fini; i++) { x.regler(10); x.avancer(DT) }
  assert.ok(x.journal.some(j => /Contrôle de vitesse/.test(j.texte)), 'la survitesse doit déclencher le freinage')
  x = new Mission(c, { graine: 3 }); x.servi = true
  for (let i = 0; i < 60 * 900 && !x.fini; i++) { x.regler(x.v * 3.6 < 45 ? 8 : 4); x.avancer(DT) }
  assert.equal(x.fini?.raison, 'echec'); assert.ok(x.journal.some(j => /fermé franchi/.test(j.texte)), 'le signal fermé doit être sanctionné'); assert.equal(x.bilan().total, 0)
  x = new Mission(c); const mauvais = x.quai.cote === 'G' ? 'D' : 'G'; x.ouvrir(mauvais); assert.equal(x.portes, 'fermees'); assert.ok(x.points.signaux < 100)
  x.ouvrir(x.quai.cote); assert.equal(x.portes, 'ouvertes'); x.regler(10); for (let i = 0; i < 300; i++) x.avancer(DT); assert.equal(x.v, 0, 'pas de traction portes ouvertes')
}
for (const s in MARQUISES) for (const g in MARQUISES[s]) { const a = m[s].arrets.find(x => x.nom === g), q = m[s].quais.find(q => a.s > q.a - 6 && a.s < q.b + 6); for (const [d, f] of MARQUISES[s][g]) assert.ok(d < f && d >= q.a && f <= q.b, `${s} ${g} : marquise ${d}-${f} hors du quai`) }
console.log('Tous les contrôles passent.')
