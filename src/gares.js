// Les quatre gares, redessinées d'après photos (Wikimedia Commons, Google Street View) ; positions mesurées dans le relevé laser de l'IGN.
import * as T from 'three'
import * as X from './textures.js'
const V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h), HQ = .92
const BETON = C('#c9c6bb'), DESSUS = C('#8d9087'), SOUS = ['#8f8e87', '#a3a29a', '#b5b4ab', '#c4c3ba'].map(C), ACIER = C('#9ba1a4'), CREME = C('#f3e6c0'), BLANC = C('#ffffff')

// Marquises : [début, fin, modèle] en mètres le long de chaque voie. béton = coque en béton, verre = marquise métallique devant le bâtiment.
export const MARQUISES = {
  aller: { 'Bourg-la-Reine': [[225, 287, 'beton', 10.6], [287, 311, 'beton', 8.4]], Sceaux: [[1334, 1377, 'beton'], [1401, 1431, 'beton'], [1432, 1466, 'verre']], 'Fontenay-aux-Roses': [[2209, 2226, 'beton'], [2246, 2303, 'beton'], [2322, 2343, 'verre']], Robinson: [[3422, 3512, 'beton'], [3528, 3582, 'verre']] },
  retour: { 'Bourg-la-Reine': [[3336, 3403, 'beton']], Sceaux: [[2226, 2283, 'beton'], [2306, 2326, 'beton']], 'Fontenay-aux-Roses': [[1324, 1341, 'beton'], [1366, 1420, 'beton'], [1437, 1453, 'beton']], Robinson: [[97, 132, 'beton'], [147, 197, 'beton']] }
}
// haut : bord et creux de la coque au-dessus du rail ; carreaux : piliers carrelés, mur : quais avec mur carrelé au fond
const STYLE = {
  'Bourg-la-Reine': { haut: [4.7, 4.25], pilier: '#d8b98a', metal: '#5d6468', treillis: true },
  Sceaux: { haut: [4.1, 3.85], carreaux: '#ffffff', mur: ['aller'], bande: '#e8e6df', metal: '#2f6b70', jaune: 'aller' },
  'Fontenay-aux-Roses': { haut: [4.55, 4.35], carreaux: '#ffffff', mur: ['aller', 'retour'], bande: '#3f6fae', metal: '#2d4f94' },
  Robinson: { haut: [4.65, 4.3], pilier: '#dcc79a', metal: '#2d4f94' }
}
// Largeur réelle des quais plus larges que 5,9 m, relevé laser : [abscisse, largeur depuis l'axe de la voie]
const LARGEUR = { aller: { 'Bourg-la-Reine': [[168, 10.9], [288, 10.9], [312, 8.4], [336, 5.9]] }, retour: { Robinson: [[0, 8.2], [80, 8.2], [97, 5.9]] } }
export const largeur = (sens, gare, s) => { const l = LARGEUR[sens][gare]; if (!l) return 5.9; const i = l.findIndex(p => p[0] > s); if (i < 0) return l.at(-1)[1]; if (!i) return l[0][1]; const [a, u] = l[i - 1], [b, v] = l[i]; return u + (v - u) * (s - a) / (b - a) }
export const sousMarquise = (sens, gare, s, m = 0) => MARQUISES[sens][gare].some(([a, b]) => s > a - m && s < b + m)
export const bordJaune = (sens, gare) => STYLE[gare].jaune === sens

export function gares({ scene, Lots, std, A, R, ruban, boite, lBeton, lUni, portiques, plaque }) {
  const lCar = new Lots(scene, std({ map: X.carreaux() }), { ombre: true }), lFac = new Lots(scene, std({ map: X.facadeGare() }), { ombre: true }), lToit = new Lots(scene, std({ map: X.tuiles() }), { ombre: true }), lVit = new Lots(scene, std({ map: X.vitres() }), { ombre: true })
  const lTre = new Lots(scene, std({ map: X.treillis(), alphaTest: .4, side: T.DoubleSide }), { ombre: true }), lLam = new Lots(scene, std({ map: X.lambrequin(), alphaTest: .4, side: T.DoubleSide }), {}), lLum = new Lots(scene, new T.MeshBasicMaterial({ vertexColors: true }), { recoit: false })
  const uvC = (w, h) => [w / 1.2, h / 1.2], uvF = w => [Math.max(1, Math.round(w / 3.2)) / 3, 1], uvV = w => [Math.max(1, Math.round(w / 4)), 1]
  const poutre = (a, b, l, h, col) => { // barre entre deux points
    const d = b.clone().sub(a).normalize(), c = Math.abs(d.y) > .99 ? V(1, 0, 0) : V(-d.z, 0, d.x).normalize(), u = c.clone().cross(d).normalize(), q = [[-l, -h], [l, -h], [l, h], [-l, h]].map(([x, y]) => c.clone().multiplyScalar(x / 2).addScaledVector(u, y / 2))
    q.forEach((o, i) => { const n = q[(i + 1) % 4], v = [a.clone().add(o), a.clone().add(n), b.clone().add(n), b.clone().add(o)]; if (v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).dot(o.clone().add(n)) < 0) v.reverse(); lUni.quad(...v, 0, 0, 1, 1, col) })
  }
  const long = (t, a, b, profil, sg, f) => { // profil [écart à la voie, hauteur] tiré le long du quai
    const p = []; for (let s = a; s < b; s += 4) { const v = t.pos(s); p.push(v.x, v.y, v.z) } { const v = t.pos(b); p.push(v.x, v.y, v.z) }
    const pr = profil.map(([d, h]) => [d * sg, h]); if (sg < 0) pr.reverse()
    ruban(p, pr, (a1, b1, c1, d1, s0, s1, j) => f(a1, b1, c1, d1, s0, s1, sg < 0 ? pr.length - j : j))
  }
  const voisin = (t, p) => { let b = 1e9, k = 0; for (let i = 0; i < t.n; i++) { const e = (t.p[i * 3] - p.x) ** 2 + (t.p[i * 3 + 2] - p.z) ** 2; if (e < b) b = e, k = i } return k * t.pas }

  // ---- marquises
  for (const [sens, t] of [['aller', A], ['retour', R]]) for (const nom in MARQUISES[sens]) for (const [a, b, modele, w = 6.1] of MARQUISES[sens][nom]) {
    const st = STYLE[nom], sg = -1, m = C(st.metal), [hb, hc] = st.haut, bo = (s, d, y, l, h, pr, col, lot, uv) => boite(t.lat(s, sg * d, y), l, h, pr, t.cap(s), col, lot, uv)
    if (modele === 'beton') {
      const pr = [[w, hb - .12], [4.7, hc - .1], [3.4, hc + .02], [2.4, hb - .28], [1.72, hb - .16], [1.72, hb + .04], [2.4, hb - .06], [3.4, hc + .22], [4.7, hc + .14], [w, hb + .06], [w, hb - .12]] // coque : creuse au milieu, relevée vers la voie
      long(t, a, b, pr, sg, (a1, b1, c1, d1, s0, s1, j) => j < 5 ? lLum.quad(a1, b1, c1, d1, 0, 0, 1, 1, SOUS[j - 1]) : lBeton.quad(a1, b1, c1, d1, 0, s0 / 3, .4, s1 / 3, j > 5 && j < 10 ? DESSUS : BETON))
      for (const s of [a + .06, b - .06]) for (const [d, l, y, h] of [[2.2, 1, hb - .24, .26], [3.4, 1.5, hc - .02, .24], [5.1, 2, hc - .06, .24]]) bo(s, d, y, l, h, .12, BETON)
      for (let s = a + 2.5; s < b - 1; s += 5) { bo(s, 3.9, hc + .12, 4.3, .2, .2, DESSUS); const c = C(st.carreaux || st.pilier); bo(s, 4.75, HQ, .42, hc - HQ - .06, .42, c, st.carreaux ? lCar : lBeton, st.carreaux ? uvC : undefined); bo(s, 4.75, HQ, .46, .16, .46, C('#55585a')); if (st.bande && s % 10 < 5) bo(s, 4.75, hc - .62, .44, .14, .44, C(st.bande)) }
      for (let s = a + 1.6; s < b - 1.4; s += 1.9) lLum.quad(...[[.6, 3.5], [.6, 3.28], [-.6, 3.28], [-.6, 3.5]].map(([e, d]) => t.lat(s + e, sg * d, hc - .05)), 0, 0, 1, 1, C('#fff3d6'))
      if (st.mur?.includes(sens)) for (let s = a + 1; s < b - 1; s += 4) { bo(s + 2, 5.92, HQ, .16, hc - HQ, 4.06, BLANC, lCar, uvC); if (st.bande !== '#e8e6df') bo(s + 2, 5.9, HQ + 2.25, .16, .15, 4.06, C(st.bande)); if (Math.round(s) % 3 === 0) { bo(s + 2, 5.83, HQ + .75, .06, 1.35, 1.9, C('#2f8f6b')); bo(s + 2, 5.8, HQ + .83, .06, 1.19, 1.74, C(['#cfd8de', '#d9c7a4', '#b9c9b4'][(s | 0) % 3])) } }
    } else { // marquise métallique, bord festonné
      const y0 = nom === 'Fontenay-aux-Roses' ? 4.75 : 4.2
      long(t, a, b, [[6.3, y0 + .37], [1.9, y0 - .08], [1.9, y0], [6.3, y0 + .45]], sg, (a1, b1, c1, d1, s0, s1, j) => lUni.quad(a1, b1, c1, d1, 0, 0, 1, 1, j === 1 ? C('#cdd3d2') : C('#8b9296')))
      for (let s = a; s < b - .1; s += 2) { const e = Math.min(b, s + 2); lLam.quad(t.lat(s, sg * 1.88, y0 - .36), t.lat(e, sg * 1.88, y0 - .36), t.lat(e, sg * 1.88, y0 + .06), t.lat(s, sg * 1.88, y0 + .06), 0, 0, (e - s) / .5, 1, BLANC) }
      for (let s = a + 1; s < b; s += 4.6) { bo(s, 4.2, HQ, .13, y0 - HQ + .15, .13, m); for (const e of [-1, 1]) poutre(t.lat(s, sg * 4.2, y0 - .65), t.lat(s, sg * (4.2 + e * .9), y0 + .1 + e * .08), .06, .06, m); bo(s, 4.1, y0 - .02, 4.2, .1, .08, m) }
    }
  }

  // ---- mobilier : abris vitrés, écrans d'information, bornes
  const lVer = new Lots(scene, std({ transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide }), {}), ecran = new T.MeshBasicMaterial({ map: X.ecranInfo() }), borne = new T.MeshLambertMaterial({ map: X.borne() })
  for (const [sens, t] of [['aller', A], ['retour', R]]) for (const { nom, s: sa } of t.c.arrets) {
    const q = t.c.quais.find(q => sa > q.a - 6 && sa < q.b + 6), sg = -1, bo = (s, d, y, l, h, pr, col, lot) => boite(t.lat(s, sg * d, y), l, h, pr, t.cap(s), col, lot), libre = s => !sousMarquise(sens, nom, s, 4) && s > q.a + 8 && s < q.b - 12
    let n = 0; for (let s = q.a + 14; s < q.b - 12 && n < 2; s += 6) if (libre(s) && (n === 0 || s > (q.a + q.b) / 2)) { n++ // abri de 4 m
      for (const e of [-2, 0, 2]) for (const d of [4.75, 5.75]) bo(s + e, d, HQ, .07, 2.4, .07, ACIER)
      bo(s, 5.25, HQ + 2.4, 1.3, .1, 4.4, C('#c6ccce')); bo(s, 5.76, HQ + .15, .03, 2.15, 4, C('#bcd4da'), lVer); for (const e of [-2, 2]) bo(s + e, 5.25, HQ + .15, 1, 2.15, .03, C('#bcd4da'), lVer)
      for (const e of [-1.2, -.4, .4, 1.2]) { bo(s + e, 5.4, HQ + .42, .42, .06, .5, C('#2f62ad')); bo(s + e, 5.62, HQ + .46, .06, .42, .5, C('#2f62ad')) }
    }
    const infos = [...MARQUISES[sens][nom].filter(m => m[1] - m[0] > 25).map(m => [(m[0] + m[1]) / 2 + 1.3, true]), [q.b - 34, false]]
    for (const [s, haut] of infos) { if (!haut && !libre(s)) continue; const y = HQ + 2.35, c = t.cap(s); bo(s, 3.9, y, 1.15, .68, .14, C('#1c2024')); for (const e of [-1, 1]) plaque(ecran, 1.06, .6, t.lat(s + e * .08, sg * 3.9, y + .34), c + (e > 0 ? Math.PI : 0)); if (haut) bo(s, 3.9, y + .68, .06, .5, .06, ACIER); else bo(s, 4.6, HQ, .1, 3.1, .1, ACIER) }
    { const s = Math.min(q.b - 40, q.a + 66); bo(s, 5.45, HQ, .5, 1.75, .42, C('#20407c')); plaque(borne, .4, 1.6, t.lat(s, sg * 5.19, HQ + .88), t.cap(s) + Math.PI / 2 * -sg) }
  }

  // ---- portiques de caténaire : un poteau derrière chaque quai, une poutre au-dessus des deux voies
  for (const { s, nom } of portiques) {
    const p = A.lat(s, -6.35), r = voisin(R, A.pos(s)), q = R.lat(r, -6.35), y = A.pos(s).y, L = Math.hypot(q.x - p.x, q.z - p.z); if (L > 24) continue
    const at = (f, h) => V(p.x + (q.x - p.x) * f, y + h, p.z + (q.z - p.z) * f), tr = STYLE[nom].treillis, col = tr ? C('#7d7468') : ACIER, e = 1.5 / L
    for (const f of [0, 1]) poutre(at(f, -.6), at(f, tr ? 8.1 : 6.7), .24, .24, col)
    if (tr) { for (const h of [7.4, 8]) poutre(at(-.02, h), at(1.02, h), .12, .1, col); const n = Math.round(L / .9); for (let i = 0; i < n; i++) poutre(at(i / n, i % 2 ? 7.4 : 8), at((i + 1) / n, i % 2 ? 8 : 7.4), .06, .06, col) }
    else { poutre(at(0, 6.6), at(e, 7.45), .24, .24, col); poutre(at(e, 7.45), at(1 - e, 7.45), .24, .26, col); poutre(at(1 - e, 7.45), at(1, 6.6), .24, .24, col) }
    for (const c of [A.pos(s), R.pos(r)]) { boite(V(c.x, y + 5.95, c.z), .07, 1.45, .07, 0, col); boite(V(c.x, y + 6.55, c.z), .15, .35, .15, 0, C('#6b4436')) }
  }

  // ---- bâtiments des voyageurs : maison crème, toit d'ardoise à quatre pans, cheminée-horloge
  const horloge = new T.MeshLambertMaterial({ map: X.horloge() }), maisons = []
  const maison = (s, d0, l, p, h, col, ailes = [], heure = true) => { // l le long de la voie, p en profondeur ; ailes : [s, longueur, profondeur, hauteur]
    const cap = A.cap(s), o = A.lat(s, -(d0 + p / 2)), sn = Math.sin(cap), cs = Math.cos(cap), q = (x, y, z) => V(o.x + x * cs + z * sn, o.y + y, o.z - x * sn + z * cs); o.r = heure ? 9 : 16; maisons.push(o)
    const pan = (...v) => { for (let i = 2; i < v.length; i++) { const f = [v[0], v[i - 1], v[i]]; if (f[1].clone().sub(f[0]).cross(f[2].clone().sub(f[0])).y < 0) f.reverse(); lToit.tri(...f, ...f.map(w => [w.x / 3, w.z / 3]), C('#76808a')) } }
    const quatre = (x0, x1, z0, z1, y, f) => { const e = .45, k = [[x0 - e, z0 - e], [x1 + e, z0 - e], [x1 + e, z1 + e], [x0 - e, z1 + e]].map(([x, z]) => q(x, y, z)), w = (x1 - x0) / 2, lg = z1 - z0 > x1 - x0, m = lg ? [q((x0 + x1) / 2, y + f, z0 + w), q((x0 + x1) / 2, y + f, z1 - w)] : [q((x0 + x1) / 2, y + f, (z0 + z1) / 2), q((x0 + x1) / 2, y + f, (z0 + z1) / 2)]; pan(k[0], k[1], m[0]); pan(k[1], k[2], m[1], m[0]); pan(k[2], k[3], m[1]); pan(k[3], k[0], m[0], m[1]) }
    boite(q(0, -1.2, 0), p, HQ + 1.2, l, cap, C('#b9ad97')); boite(q(0, HQ, 0), p, h, l, cap, col, lFac, uvF); boite(q(0, HQ + h - .16, 0), p + .3, .16, l + .3, cap, C('#f3efe2')); boite(q(0, HQ + h * .5 - .06, 0), p + .12, .12, l + .12, cap, C('#f3efe2'))
    quatre(-p / 2, p / 2, -l / 2, l / 2, HQ + h, 2.7)
    { const x = p / 2 + .02, w = Math.min(2.3, l / 4), y = HQ + h - .1, a = q(x, y, w), b = q(x, y, -w), c = q(x, y + 1.2, 0), i = q(0, y + 1.2, 0); lUni.tri(a, b, c, [0, 0], [1, 0], [.5, 1], col); lUni.tri(b, a, c, [1, 0], [0, 0], [.5, 1], col); pan(q(x + .3, y - .1, w + .35), q(x + .3, y + 1.3, 0), i, q(0, y - .1, w + .35)); pan(q(x + .3, y - .1, -w - .35), q(x + .3, y + 1.3, 0), i, q(0, y - .1, -w - .35)) }
    boite(q(0, HQ + h + 1.4, 0), .9, 3, 2, cap, C('#cfc0a2')); boite(q(0, HQ + h + 4.4, 0), 1.1, .18, 2.2, cap, C('#e6dcc6')); for (const z of [-.6, 0, .6]) boite(q(0, HQ + h + 4.58, z), .3, .5, .3, cap, C('#b06a4a')); if (heure) plaque(horloge, 1.25, 1.25, q(.47, HQ + h + 3.55, 0), cap + Math.PI / 2)
    for (const [z, la, pa, ha] of ailes) { boite(q((p - pa) / 2, -1.2, -z), pa, HQ + 1.2, la, cap, C('#b9ad97')); boite(q((p - pa) / 2, HQ, -z), pa, ha, la, cap, col); const n = Math.max(1, Math.round(la / 5)); for (let i = 0; i < n; i++) { const w = -z - la / 2 + (i + .5) * la / n; boite(q(p / 2, HQ + .1, w), .08, 2.2, 1.15, cap, C('#f3efe2')); boite(q(p / 2 + .02, HQ + .1, w), .1, 2.1, .95, cap, C('#3b5aa0')) } quatre((p - pa) / 2 - pa / 2, (p - pa) / 2 + pa / 2, -z - la / 2, -z + la / 2, HQ + ha, 1.2) }
  }
  maison(1450, 6.5, 13, 7.6, 6.6, C('#efe7cf'), [[-10, 6.5, 5, 3.1]])
  maison(2333, 6.5, 12.5, 7.4, 6.4, CREME, [[11, 9, 5, 3.1], [22, 8, 5, 3]])
  maison(3557, 6.7, 15, 8, 6.4, CREME, [[29, 41, 6, 2.9]])

  maison(256, 28.5, 30, 10, 6.6, C('#ece2cb'), [], false) // Bourg-la-Reine : bâtiment de l'autre côté des voies de la grande ligne
  { // Robinson : bâtiment récent, bardage gris et verre, mur peint (dessin original)
    const s = 3646, cap = A.cap(s), b = (d, y, l, h, pr, col, lot, uv) => boite(A.lat(s, d, y), l, h, pr, cap, col, lot, uv), o = A.lat(s, 26); o.r = 9; maisons.push(o)
    b(26.5, -.5, 13, 8, 23, C('#5d6266')); b(26, 7.5, 15, .35, 25, C('#3c4043')); b(19.9, 1.2, .3, 5.4, 15, BLANC, lVit, w => [Math.max(1, Math.round(w / 3)), 1]); for (let e = -11; e <= 11; e += 1.1) if (Math.abs(e) > 7.6) boite(A.lat(s + e, 19.85, 1), .16, 6.4, .3, cap, C('#7b8185'))
    const f = new T.MeshLambertMaterial({ map: X.fresque() }); plaque(f, 26, 3.4, A.lat(3619, 18.6, 1.9), A.cap(3619) - Math.PI / 2); boite(A.lat(3619, 18.8, -.6), .3, 4.4, 26.2, A.cap(3619), C('#a9a8a2'))
  }

  // ---- passerelles
  const passerelle = (s, bas, haut, genre, larg = 3.2) => { // droite, d'un quai à l'autre
    const p = A.lat(s, -7.6), r = voisin(R, A.pos(s)), q = R.lat(r, -7.6), y = A.pos(s).y, L = Math.hypot(q.x - p.x, q.z - p.z), ry = Math.atan2(-(q.z - p.z), q.x - p.x), m = V((p.x + q.x) / 2, y + bas, (p.z + q.z) / 2), at = (o, h) => V(m.x, y + h, m.z), nx = Math.sin(ry), nz = Math.cos(ry), H = haut - bas
    if (genre === 'treillis') {
      const teal = C('#5f8f92'); boite(m, L, .22, larg, ry, C('#a9b3b3')); boite(at(0, haut), L + 1, .12, larg + .8, ry, C('#8b9296'))
      for (const z of [-larg / 2, larg / 2]) { const f = (e, h) => V(m.x + Math.cos(ry) * e * L / 2 + nx * z, y + h, m.z - Math.sin(ry) * e * L / 2 + nz * z); lTre.quad(f(-1, bas), f(1, bas), f(1, bas + 1.35), f(-1, bas + 1.35), 0, 0, Math.round(L / 1.35), 1, teal); poutre(f(-1, bas + 1.35), f(1, bas + 1.35), .1, .1, teal); for (let e = -1; e <= 1.01; e += .25) poutre(f(e, bas), f(e, haut), .09, .09, teal) }
    } else { boite(m, L, H, larg, ry, genre === 'gris' ? C('#c3c8ca') : BLANC, lVit, uvV); boite(at(0, haut), L + .3, .18, larg + .4, ry, C(genre === 'gris' ? '#8f979b' : '#7c8078')) }
    for (const o of genre === 'treillis' ? [q] : [p, q]) { const g = genre === 'gris'; boite(V(o.x, y - 1, o.z), g ? 3 : 2.9, haut + (g ? 1.2 : 2), larg + .5, ry, g ? C('#aab1b4') : C('#eceae2'), g ? lUni : lVit, g ? undefined : () => [1, 3]); boite(V(o.x, y + haut + (g ? .2 : 1), o.z), 3.3, .2, larg + .9, ry, C('#8f979b')) }
  }
  passerelle(1447, 5.35, 8.1, 'treillis'); passerelle(2306.5, 5.3, 8.2, 'creme'); passerelle(3518, 5.35, 8.2, 'gris', 4.6)

  // piles de l'avenue Raymond-Poincaré, dans l'entrevoie
  for (let s = 1381; s < 1400; s += 4.5) { const p = A.pos(s), q = R.pos(voisin(R, p)); if (Math.hypot(p.x - q.x, p.z - q.z) < 3.75) continue; const m = p.clone().lerp(q, .5); boite(V(m.x, p.y - .5, m.z), .42, 6, .55, A.cap(s), C('#e2e0d8')) }
  for (const l of [lCar, lFac, lToit, lVit, lTre, lLam, lLum, lVer]) l.fin()
  return maisons // à la place des bâtiments de la carte
}
