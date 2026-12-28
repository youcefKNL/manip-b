// Conducteur automatique : sert aux tests et à la démonstration (jeu.html#auto)
import { NEUTRE } from './logique.js'
export function pilote(x) {
  if (x.aQuai && !x.servi) { x.regler(2); if (x.portes === 'fermees') x.ouvrir(x.quai.cote); else if (x.portes === 'ouvertes' && x.t > x.horaires[x.prochain].dep - 4) x.fermer(); return }
  const sg = x.signaux.findIndex((q, i) => q.s > x.s && x.etat(i) === 'S'), dS = sg < 0 ? 1e9 : x.signaux[sg].s - x.s - 25
  const but = x.aQuai ? x.arrets[x.prochain + 1] : x.arret, d = Math.min(but.s - x.s, dS), besoin = d > 0 ? x.v * x.v / 2 / d : 9, e = Math.min(x.limite - 2, x.conseil()) / 3.6 - x.v
  if (dS < 6 && x.v < .3) return x.regler(3)
  if (besoin > .5 && d < 400) return x.regler(besoin > .85 ? 1 : besoin > .66 ? 2 : besoin > .55 ? 3 : 4)
  if (d < 40 && x.v > 1.5) return x.regler(NEUTRE)
  x.regler(e > 1.5 ? 10 : e > .6 ? 8 : e > .1 ? 7 : e > -.2 ? NEUTRE : e > -.6 ? 4 : 2)
}
