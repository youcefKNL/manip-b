// Transforme les données ouvertes brutes (OpenStreetMap, IGN) en src/monde.json et src/relief.gz
import fs from 'fs'
import zlib from 'zlib'
import { NOTICE, OUVRAGES } from './notice.mjs'
const B = 'donnees-brutes/', lire = f => JSON.parse(fs.readFileSync(B + f + '.json'))
const LON0 = 2.297, LAT0 = 48.783, KX = 73450, KY = 111210
const BB = { o: 2.276, e: 2.318, s: 48.775, n: 48.791 }, GW = 1540, GH = 890
const xy = p => [(p.lon - LON0) * KX, -(p.lat - LAT0) * KY]
const XMIN = (BB.o - LON0) * KX, XMAX = (BB.e - LON0) * KX, ZMIN = -(BB.n - LAT0) * KY, ZMAX = -(BB.s - LAT0) * KY
const raster = f => { const b = fs.readFileSync(B + f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const mnt = raster('lmnt.bil'), mnh = raster('lmnh.bil')
function lireGrille(g, x, z) {
  const u = Math.min(GW - 1.001, Math.max(0, (x - XMIN) / (XMAX - XMIN) * GW - .5)), v = Math.min(GH - 1.001, Math.max(0, (z - ZMIN) / (ZMAX - ZMIN) * GH - .5))
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GW + i
  return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + GW] * (1 - a) + g[k + GW + 1] * a) * b
}
const sol = (x, z) => lireGrille(mnt, x, z)
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100

// ---------- voies
const rail = lire('rail').elements
const voies = rail.filter(e => e.type === 'way' && e.tags.railway === 'rail' && !/Montparnasse/.test(e.tags.name || ''))
const parId = new Map(voies.map(w => [w.id, w])), adj = new Map(), pos = new Map()
for (const w of voies) w.nodes.forEach((n, i) => {
  pos.set(n, xy(w.geometry[i]))
  if (!i) return
  const a = w.nodes[i - 1], p = xy(w.geometry[i - 1]), q = pos.get(n), d = Math.hypot(p[0] - q[0], p[1] - q[1])
  for (const [s, t] of [[a, n], [n, a]]) adj.set(s, [...(adj.get(s) || []), [t, d, w.id]])
})
function chemin(s, t) {
  const D = new Map([[s, 0]]), P = new Map(), Q = new Set([s])
  while (Q.size) {
    let u, m = Infinity
    for (const k of Q) if (D.get(k) < m) m = D.get(u = k)
    Q.delete(u); if (u === t) break
    for (const [v, d, w] of adj.get(u) || []) if (m + d < (D.get(v) ?? Infinity)) { D.set(v, m + d); P.set(v, [u, w]); Q.add(v) }
  }
  const n = [t], w = []
  while (n[0] !== s) { const [u, id] = P.get(n[0]); n.unshift(u); w.unshift(id) }
  return { n, w }
}
function reechant(pts, pas) {
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const L = S.at(-1), n = Math.max(1, Math.round(L / pas)), out = []; let j = 1
  for (let k = 0; k <= n; k++) {
    const s = L * k / n; while (j < S.length - 1 && S[j] < s) j++
    const t = (s - S[j - 1]) / (S[j] - S[j - 1] || 1)
    out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t])
  }
  return out
}
function gauss(a, sigma) {
  const R = Math.ceil(sigma * 3)
  return a.map((_, i) => { const r = Math.min(R, i, a.length - 1 - i); let s = 0, w = 0; for (let k = -r; k <= r; k++) { const g = Math.exp(-k * k / (2 * sigma * sigma)); s += a[i + k] * g; w += g } return s / w })
}
const lisser = (pts, m) => { const q = reechant(pts, 2), X = gauss(q.map(p => p[0]), m / 2), Z = gauss(q.map(p => p[1]), m / 2); return X.map((x, i) => [x, Z[i]]) }
function proche(tr, x, z) { let b = 1e9, k = 0; for (let i = 0; i < tr.length; i++) { const d = (tr[i][0] - x) ** 2 + (tr[i][1] - z) ** 2; if (d < b) b = d, k = i } return [Math.sqrt(b), k] }

const PAS = 4
function itineraire(dep, arr) {
  const { n, w } = chemin(dep, arr)
  const tr = reechant(lisser(n.map(k => pos.get(k)), 7), PAS)
  const long = tr.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - tr[i][0], p[1] - tr[i][1]), 0), pas = long / (tr.length - 1)
  const S = k => { const [, i] = proche(tr, ...pos.get(k)); return i * pas }
  // limites de vitesse et ponts, tronçon par tronçon
  const vit = [], ponts = []
  w.forEach((id, i) => {
    const t = parId.get(id).tags, a = S(n[i]), b = S(n[i + 1]), v = +t.maxspeed
    if (!vit.length || vit.at(-1).v !== v) vit.push({ s: r1(a), v })
    if (t.bridge) { if (ponts.length && a - ponts.at(-1)[1] < 1) ponts.at(-1)[1] = r1(b); else ponts.push([r1(a), r1(b)]) }
  })
  if (vit[0]) vit[0].s = 0
  // profil : relief LiDAR, interpolé sur les ponts, puis lissé
  let y = tr.map(p => sol(...p)); const surPont = i => ponts.some(([a, b]) => i * pas > a - 10 && i * pas < b + 10)
  for (let i = 0; i < y.length; i++) if (surPont(i)) { let j = i; while (j < y.length && surPont(j)) j++; const a = y[i - 1] ?? y[j], b = y[j] ?? a; for (let k = i; k < j; k++) y[k] = a + (b - a) * (k - i + 1) / (j - i + 1); i = j }
  y = gauss(y, 45 / PAS).map(v => v + .25)
  y[0] = 2 * y[1] - y[2]; y[y.length - 1] = 2 * y.at(-2) - y.at(-3) // le lissage n'agit pas sur les bouts
  // signaux et panneaux dans le sens de marche
  const nd = new Map(rail.filter(e => e.type === 'node').map(e => [e.id, e])), sig = [], pan = []
  n.forEach((k, i) => {
    const e = nd.get(k); if (!e || e.tags.railway !== 'signal') return
    const T = c => e.tags['railway:signal:' + c], way = parId.get(w[Math.min(i, w.length - 1)]), alt = parId.get(w[Math.max(0, i - 1)])
    const wy = way.nodes.includes(k) ? way : alt, vois = i < n.length - 1 && wy.nodes.includes(n[i + 1]) ? [k, n[i + 1]] : [n[i - 1], k]
    const avant = wy.nodes.indexOf(vois[1]) > wy.nodes.indexOf(vois[0])
    if ((T('direction') === 'forward') !== avant) return
    const etats = (T('main:states') || T('distant:states') || '').replaceAll('FR:', '').split(';').filter(Boolean)
    if (T('main') === 'FR:CV') return
    if (etats.length) sig.push({ s: r1(S(k)), ref: e.tags.ref || '', type: T('main') === 'FR:CARRE' ? 'carre' : T('main') ? 'semaphore' : 'avertissement', etats })
    if (T('speed_limit') === 'FR:Z') pan.push({ s: r1(S(k)), t: 'Z' })
    if (T('speed_limit_distant:speed')) pan.push({ s: r1(S(k)), t: T('speed_limit_distant:speed') })
  })
  return { tr, y, pas, long, vit, ponts, sig, pan, ids: w, S }
}
const aller = itineraire(1321442240, 1472376567), retour = itineraire(166004509, 1321469045)
const chemins = { aller, retour }

// ---------- notice B-531 : elle l'emporte sur OpenStreetMap pour les signaux, panneaux, limites et pentes
for (const [k, c] of Object.entries(chemins)) {
  const n = NOTICE[k], [[p0, s0], [p1, f]] = n.cale, s1 = f === 'fin' ? c.long : f, S = pk => s0 + (pk - p0) * (s1 - s0) / (p1 - p0)
  const k1 = (p1 - p0) / (s1 - s0); c.cale = [p0 - s0 * k1, k1]
  for (const o of c.sig) { const m = n.sig.reduce((a, b) => Math.abs(S(b.pk) - o.s) < Math.abs(S(a.pk) - o.s) ? b : a), d = S(m.pk) - o.s; console.log(`  OSM ${k} ${o.ref || '(sans n°)'} -> notice ${Math.abs(d) < 25 ? m.ref + (m.ref === o.ref ? '' : ' NUMÉRO CORRIGÉ') + `, écart ${d.toFixed(0)} m` : 'ABSENT de la notice en sens normal'}`) }
  for (const m of n.sig) if (!c.sig.some(o => Math.abs(o.s - S(m.pk)) < 25)) console.log(`  notice ${k} ${m.ref} : manquait dans OSM`)
  c.sig = n.sig.map(x => ({ s: r1(S(x.pk)), pk: x.pk, ref: x.ref, type: x.type || 'semaphore', etats: x.etats.split(' '), ...(x.vr && { vr: 1 }) }))
  c.pan = n.pan.map(([pk, t]) => ({ s: r1(S(pk)), pk, t }))
  // La notice ne donne pas de limite pour les voies à quai de Robinson : le 50 km/h d'OpenStreetMap est gardé là
  const zones = n.vit.map(([pk, v]) => ({ s: r1(S(pk)), v })); c.vit = k === 'aller' ? [{ s: 0, v: 60 }, ...zones, c.vit.find(z => z.v === 50)] : [{ s: 0, v: 50 }, ...zones]
  // altitude calculée avec les déclivités de la notice, pour la physique
  const [d0, ...seg] = n.pentes, alt = pk => { let y = 0, a = d0; for (const [b, p] of seg) { if (pk <= a) break; y += (Math.min(pk, b) - a) * p; a = b } return y }
  c.alt = c.tr.map((_, i) => alt(c.cale[0] + i * c.pas * c.cale[1]))
  const e = c.alt.map((v, i) => c.y[i] - v), m = e.reduce((a, b) => a + b) / e.length; console.log(`  profil ${k} : écart notice/LiDAR moyen ${(e.reduce((a, b) => a + Math.abs(b - m), 0) / e.length).toFixed(2)} m, max ${Math.max(...e.map(v => Math.abs(v - m))).toFixed(2)} m`)
  for (const [nom, pk, t] of OUVRAGES) if (t === 'PI') { const s = S(pk); if (s > 5 && s < c.long - 5 && !c.ponts.some(([a, b]) => s > a - 25 && s < b + 25)) { c.ponts.push([r1(s - 8), r1(s + 8)]); console.log(`  pont ajouté ${k} : ${nom}`) } }
  c.ponts.sort((a, b) => a[0] - b[0])
}

// ---------- quais
const quais = rail.filter(e => e.tags?.railway === 'platform').map(e => ({ nom: e.tags.name, pts: (e.geometry || e.members.find(m => m.role === 'outer')?.geometry || []).map(xy) })).filter(q => q.pts.length > 3)
for (const c of Object.values(chemins)) {
  const morceaux = quais.map(q => {
    const pr = reechant(q.pts, 2).map(p => [proche(c.tr, ...p), p]).filter(([[d]]) => d < 3.4)
    if (pr.length < 12) return null
    const ss = pr.map(([[, i]]) => i * c.pas), i = pr[pr.length >> 1][0][1], p = pr[pr.length >> 1][1], a = c.tr[Math.max(0, i - 1)], b = c.tr[Math.min(c.tr.length - 1, i + 1)]
    const dr = (b[0] - a[0]) * (p[1] - c.tr[i][1]) - (b[1] - a[1]) * (p[0] - c.tr[i][0]) // x est, z sud : positif = droite
    return { a: r1(Math.min(...ss)), b: r1(Math.max(...ss)), cote: dr > 0 ? 'D' : 'G', q }
  }).filter(q => q && q.b - q.a > 25).sort((a, b) => a.a - b.a)
  // OSM découpe certains quais : on recolle les morceaux qui se touchent
  c.quais = []
  for (const { q, ...m } of morceaux) { q.pris = true; const d = c.quais.at(-1); if (d && m.a - d.b < 15 && m.cote === d.cote) d.b = Math.max(d.b, m.b); else c.quais.push(m) }
}
const arrets = { aller: [[166004562, 'Bourg-la-Reine'], [1472451990, 'Sceaux'], [1472377310, 'Fontenay-aux-Roses'], [5836856822, 'Robinson']], retour: [[5836856820, 'Robinson'], [166004535, 'Fontenay-aux-Roses'], [1490073953, 'Sceaux'], [1321472702, 'Bourg-la-Reine']] }
for (const [k, l] of Object.entries(arrets)) chemins[k].arrets = l.map(([id, nom]) => ({ nom, s: r1(chemins[k].S(id)) }))
// À Robinson, le point OSM est au milieu du quai : on place l'arrêt près des heurtoirs, et le départ en bout de quai
aller.arrets[3].s = r1(aller.long - 14); retour.arrets[0].s = r1(retour.quais[0].b - 5)

// ---------- voies voisines
const dist = (x, z) => Math.min(proche(aller.tr, x, z)[0], proche(retour.tr, x, z)[0])
const utilises = new Set([...aller.ids, ...retour.ids])
const autres = voies.filter(w => !utilises.has(w.id) && !w.tags.tunnel).map(w => {
  let tr = lisser(w.geometry.map(xy), 5).filter((_, i, a) => i % 2 === 0 || i === a.length - 1)
  tr = tr.filter(p => p[0] > XMIN + 5 && p[0] < XMAX - 5 && p[1] > ZMIN + 5 && p[1] < ZMAX - 5)
  if (tr.length < 3 || Math.min(...tr.map(p => dist(...p))) > 90) return null
  let y = gauss(tr.map(p => sol(...p)), 10).map(v => v + .25)
  y = y.map((v, i) => { for (const c of [aller, retour]) { const [d, k] = proche(c.tr, ...tr[i]); if (d < 9) { const t = Math.max(0, (d - 5) / 4); return c.y[k] * (1 - t) + v * t } } return v })
  return { tr, y, pont: !!w.tags.bridge }
}).filter(Boolean)

// ---------- bâtiments (BD TOPO)
const toutes = [aller.tr, retour.tr, ...autres.map(a => a.tr)]
function dansPoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c }
function simplifier(P, tol) { // retire les points presque alignés
  let q = P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > .3), ok = true
  while (ok && q.length > 4) { ok = false; for (let i = 0; i < q.length; i++) { const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (Math.abs((b[0] - a[0]) * (q[i][1] - a[1]) - (b[1] - a[1]) * (q[i][0] - a[0])) / L < tol) { q.splice(i, 1); ok = true; break } } }
  return q
}
const vus = new Set(), bat = [], emprise = new Uint8Array(GW * GH)
for (const f of [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000]) for (const { geometry: g, properties: p } of lire('bat' + f).features) {
  if (vus.has(p.cleabs)) continue; vus.add(p.cleabs)
  for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    let P = poly[0].slice(0, -1).map(([lon, lat]) => xy({ lon, lat }))
    if (P.some(q => q[0] < XMIN || q[0] > XMAX || q[1] < ZMIN || q[1] > ZMAX)) continue
    const cx = P.reduce((s, q) => s + q[0], 0) / P.length, cz = P.reduce((s, q) => s + q[1], 0) / P.length, d = dist(cx, cz)
    const x0 = Math.min(...P.map(q => q[0])), x1 = Math.max(...P.map(q => q[0])), z0 = Math.min(...P.map(q => q[1])), z1 = Math.max(...P.map(q => q[1]))
    for (let z = z0; z <= z1; z += 1.5) for (let x = x0; x <= x1; x += 1.5) if (dansPoly(P, x, z)) emprise[Math.min(GH - 1, ((z - ZMIN) / (ZMAX - ZMIN) * GH) | 0) * GW + Math.min(GW - 1, ((x - XMIN) / (XMAX - XMIN) * GW) | 0)] = 1
    const h = p.hauteur || (p.nombre_d_etages ? p.nombre_d_etages * 3 : p.construction_legere ? 3 : 5)
    if (!(d < 230 || (d < 700 && h > 13))) continue
    P = simplifier(P, .35); if (P.length < 3) continue
    let aire = 0; P.forEach((q, i) => { const r = P[(i + 1) % P.length]; aire += q[0] * r[1] - r[0] * q[1] }); if (Math.abs(aire / 2) < 12) continue
    if (aire < 0) P.reverse()
    const surVoie = toutes.some(t => t.some(q => q[0] > x0 - 2 && q[0] < x1 + 2 && q[1] > z0 - 2 && q[1] < z1 + 2 && (dansPoly(P, ...q) || P.some(k => Math.hypot(k[0] - q[0], k[1] - q[1]) < 1.7))))
    bat.push([r1(h), surVoie ? 1 : 0, r1(Math.min(...P.map(q => sol(...q)))), ...P.flat().map(r1)])
  }
}

// ---------- arbres : sommets du modèle de hauteur LiDAR, hors bâtiments et voies
const arbres = []
for (let j = 4; j < GH - 4; j++) for (let i = 4; i < GW - 4; i++) {
  const h = mnh[j * GW + i]; if (h < 3.5 || h > 34 || emprise[j * GW + i]) continue
  const R = h > 14 ? 3 : h > 8 ? 2 : 1; let max = true, plein = 0
  for (let b = -R; b <= R && max; b++) for (let a = -R; a <= R; a++) { const k = (j + b) * GW + i + a, v = mnh[k]; if (v > h || (v === h && (b < 0 || (b === 0 && a < 0)))) { max = false; break } if (v > h * .35 && !emprise[k]) plein++ }
  if (!max || plein < 4) continue
  const x = XMIN + (i + .5) / GW * (XMAX - XMIN), z = ZMIN + (j + .5) / GH * (ZMAX - ZMIN), d = dist(x, z)
  if (d > 260 || (d > 110 && (i * 7 + j * 13) % 3)) continue
  if (toutes.some(t => proche(t, x, z)[0] < 3.6)) continue
  arbres.push(r1(x), r1(z), r1(h))
}

// ---------- ponts routiers au-dessus des voies
const larg = { primary: 12, secondary: 11, tertiary: 9, residential: 8, unclassified: 7, service: 5, pedestrian: 5, footway: 3, cycleway: 3 }
const routes = lire('roads').elements.filter(e => e.tags.bridge && e.tags.bridge !== 'no').map(e => ({ p: e.geometry.map(xy), l: larg[e.tags.highway] || 6, n: e.tags.name || '' }))
  .filter(r => [aller, retour].some(c => reechant(r.p, 1).some(q => proche(c.tr, ...q)[0] < 2.2)))
  .map(r => {
    const a = r.p[0], b = r.p.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]
    const ya = sol(a[0] - u[0] * 4, a[1] - u[1] * 4), yb = sol(b[0] + u[0] * 4, b[1] + u[1] * 4), rails = Math.max(...[aller, retour].flatMap(c => c.tr.map((q, i) => r.p.some(k => Math.hypot(k[0] - q[0], k[1] - q[1]) < 30) ? c.y[i] : -1)))
    return { l: r.l, n: r.n, p: r.p.map(q => q.map(r1)), y: [ya, yb].map(v => r1(Math.max(v, rails + 5.9))) }
  })
// ---------- murs et clôtures proches
const murs = lire('green').elements.filter(e => e.type === 'way' && /^(wall|fence|retaining_wall|hedge)$/.test(e.tags?.barrier || '')).map(e => ({ t: e.tags.barrier, p: e.geometry.map(xy) }))
  .filter(m => m.p.every(q => q[0] > XMIN && q[0] < XMAX && q[1] > ZMIN && q[1] < ZMAX) && Math.min(...m.p.map(q => dist(...q))) < 45 && !reechant(m.p, 2).some(q => toutes.some(t => proche(t, ...q)[0] < 2.4)))
  .map(m => ({ t: m.t, p: m.p.flat().map(r1) }))

// ---------- gabarit : ni bâtiment, ni arbre, ni mur sur les voies ou les quais que le jeu dessine
const axes = [aller, retour].map(c => reechant(c.tr, 1)), LQ = 6.3
function gene(x, z) { // null si le point est libre, sinon le point du bord de quai ou de voie le plus proche
  for (const [n, c] of [aller, retour].entries()) {
    const t = axes[n]; let d = 1e9, i = 0; for (let k = 0; k < t.length; k++) { const e = (t[k][0] - x) ** 2 + (t[k][1] - z) ** 2; if (e < d) d = e, i = k } if (d > 60) continue
    const a = t[Math.max(0, i - 1)], b = t[Math.min(t.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], lat = -(x - t[i][0]) * u[1] + (z - t[i][1]) * u[0], s = i * c.long / (t.length - 1)
    const q = c.quais.find(q => s > q.a - 3 && s < q.b + 3), sg = Math.sign(lat) || 1, lim = q && sg === (q.cote === 'G' ? -1 : 1) ? LQ : 2.6
    if (Math.abs(lat) < lim - .02 && Math.sqrt(d) < lim) { const e = q ? (q.cote === 'G' ? -LQ : LQ) : sg * 2.6; return { quai: !!q, p: [t[i][0] - u[1] * e, t[i][1] + u[0] * e] } }
  }
  return null
}
{ let otes = 0, tailles = 0; const garde = []
  for (const b of bat) {
    const P = []; for (let i = 3; i < b.length; i += 2) P.push([b[i], b[i + 1]])
    const F = reechant([...P, P[0]], 1.5).slice(0, -1), g = F.map(q => gene(...q)); if (!g.some(Boolean)) { garde.push(b); continue }
    if (b[1] && !g.some(q => q?.quai)) { garde.push(b); continue } // vrai passage au-dessus des voies, hors gare
    const xs = P.map(q => q[0]), zs = P.map(q => q[1]); let tot = 0, dans = 0; for (let x = Math.min(...xs); x < Math.max(...xs); x++) for (let z = Math.min(...zs); z < Math.max(...zs); z++) if (dansPoly(P, x, z)) { tot++; if (gene(x, z)) dans++ }
    const R = simplifier(F.map((q, i) => g[i]?.p || q), .12) // le bâtiment est rogné au bord du quai
    if (b[1] || dans / tot > .4 || R.length < 3 || reechant([...R, R[0]], 1).some(q => { const e = gene(...q); return e && Math.hypot(e.p[0] - q[0], e.p[1] - q[1]) > .6 })) { otes++; continue } // abri ou marquise : le jeu dessine les siens
    tailles++; garde.push([...b.slice(0, 3), ...R.flat().map(r1)])
  }
  bat.splice(0, bat.length, ...garde); const n = arbres.length
  for (let i = arbres.length - 3; i >= 0; i -= 3) if (gene(arbres[i], arbres[i + 1])) arbres.splice(i, 3)
  const nm = murs.length; for (let i = murs.length - 1; i >= 0; i--) { const p = []; for (let k = 0; k < murs[i].p.length; k += 2) p.push([murs[i].p[k], murs[i].p[k + 1]]); if (reechant(p, 1).some(q => gene(...q))) murs.splice(i, 1) }
  console.log(`  gabarit : ${otes} bâtiments ôtés, ${tailles} rognés, ${(n - arbres.length) / 3} arbres et ${nm - murs.length} murs ôtés`)
}

const sortie = c => ({ long: r1(c.long), pas: c.pas, cale: c.cale, alt: c.alt.map(r2), p: c.tr.flatMap((q, i) => [r2(q[0]), r2(c.y[i]), r2(q[1])]), vit: c.vit, ponts: c.ponts, sig: c.sig, pan: c.pan, quais: c.quais, arrets: c.arrets })
fs.writeFileSync('src/monde.json', JSON.stringify({
  bb: [XMIN, ZMIN, XMAX, ZMAX].map(r1), aller: sortie(aller), retour: sortie(retour),
  autres: autres.map(a => ({ pont: a.pont, p: a.tr.flatMap((q, i) => [r2(q[0]), r2(a.y[i]), r2(q[1])]) })),
  quais: quais.filter(q => !q.pris && Math.min(...q.pts.map(p => dist(...p))) < 60).map(q => q.pts.slice(0, -1).flat().map(r2)), bat, arbres, routes, murs
}))
// relief : 1 point sur 2 (environ 4 m), en centimètres
const W2 = GW / 2, H2 = GH / 2, rel = new Uint16Array(W2 * H2)
for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { const k = j * 2 * GW + i * 2; rel[j * W2 + i] = Math.round((mnt[k] + mnt[k + 1] + mnt[k + GW] + mnt[k + GW + 1]) * 25) }
fs.writeFileSync('src/relief.gz', zlib.gzipSync(Buffer.from(rel.buffer), { level: 9 }))

for (const [k, c] of Object.entries(chemins)) {
  console.log(`== ${k} ${c.long.toFixed(0)} m, alt ${c.y[0].toFixed(1)} -> ${c.y.at(-1).toFixed(1)}, pente max ${Math.max(...c.y.slice(1).map((v, i) => Math.abs(v - c.y[i]) / c.pas * 1000)).toFixed(0)} pour mille`)
  console.log(' vit', JSON.stringify(c.vit)); console.log(' ponts', JSON.stringify(c.ponts)); console.log(' quais', JSON.stringify(c.quais)); console.log(' arrets', JSON.stringify(c.arrets))
  c.sig.forEach(s => console.log('  sig', s.s, s.ref, s.type, s.etats.join(','))); console.log(' pan', c.pan.map(p => p.s + ':' + p.t).join(' '))
}
console.log({ bat: bat.length, surVoie: bat.filter(b => b[1]).length, arbres: arbres.length / 3, autres: autres.length, routes: routes.map(r => r.n + ' ' + r.y), murs: murs.length, ko: fs.statSync('src/monde.json').size >> 10, relief: fs.statSync('src/relief.gz').size >> 10 })
