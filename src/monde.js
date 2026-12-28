// Décor : construit la branche à partir de monde.json (OpenStreetMap, IGN) et du relief LiDAR.
import * as T from 'three'
import * as X from './textures.js'
import { alea } from './logique.js'
import { gares, sousMarquise, bordJaune, largeur } from './gares.js'
const lerp = (a, b, t) => a + (b - a) * t, borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = t => t * t * (3 - 2 * t)

export class Trace { // un itinéraire : position et direction en fonction de l'abscisse
  constructor(c) { this.p = c.p; this.pas = c.pas; this.n = c.p.length / 3; this.c = c }
  pos(s, o = new T.Vector3()) { const f = s / this.pas, i = borne(Math.floor(f), 0, this.n - 2), t = f - i, k = i * 3, p = this.p; return o.set(lerp(p[k], p[k + 3], t), lerp(p[k + 1], p[k + 4], t), lerp(p[k + 2], p[k + 5], t)) }
  dir(s) { const a = this.pos(s - 3), b = this.pos(s + 3); return b.sub(a).normalize() }
  // décalage latéral : positif à droite du sens de marche
  lat(s, d, h = 0) { const q = this.pos(s), v = this.dir(s), n = Math.hypot(v.x, v.z); q.x += -v.z / n * d; q.z += v.x / n * d; q.y += h; return q }
  cap(s) { const v = this.dir(s); return Math.atan2(-v.x, -v.z) }
}
// Surveillance du service voyageurs en tête de quai : 8 ou 4 écrans à visière, 'retro' (miroir) ou 0.
// Relevé sur photos : Sceaux et Fontenay, 2 colonnes de 4 sur les deux quais (Wikimedia Commons, 2025 et 2026) ; Bourg-la-Reine, armoire haute côté Robinson
// (Panoramax, 09/2026) ; Robinson côté Paris, 2 rangées (Google Street View, 10/2025), rien de visible côté heurtoir. Bourg-la-Reine côté Paris : supposé.
export const SURVEILLANCE = {
  aller: { 'Bourg-la-Reine': 8, Sceaux: 8, 'Fontenay-aux-Roses': 8, Robinson: 0 },
  retour: { Robinson: 4, 'Fontenay-aux-Roses': 8, Sceaux: 8, 'Bourg-la-Reine': 8 }
}
const VOITURE = 26.2, PORTES = [-9.2, -3.05, 3.05, 9.2]

class Lots { // regroupe les faces par secteur de 280 m : peu d'appels de dessin, et tri par le champ de vision
  constructor(scene, mat, { ombre = false, recoit = true, taille = 280 } = {}) { Object.assign(this, { scene, mat, ombre, recoit, taille }); this.m = new Map() }
  lot(p) { const k = `${Math.floor(p.x / this.taille)},${Math.floor(p.z / this.taille)}`; let l = this.m.get(k); if (!l) this.m.set(k, l = { p: [], u: [], c: [] }); return l }
  tri(a, b, c, ua, ub, uc, col, l = this.lot(a)) { l.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); l.u.push(...ua, ...ub, ...uc); for (let i = 0; i < 3; i++) l.c.push(col.r, col.g, col.b) }
  quad(a, b, c, d, u0, v0, u1, v1, col) { const l = this.lot(a); this.tri(a, b, c, [u0, v0], [u1, v0], [u1, v1], col, l); this.tri(a, c, d, [u0, v0], [u1, v1], [u0, v1], col, l) }
  fin() { for (const l of this.m.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(l.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(l.c, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, this.mat); m.castShadow = this.ombre; m.receiveShadow = this.recoit; m.matrixAutoUpdate = false; this.scene.add(m) } this.m.clear() }
}
const V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h), BLANC = C('#ffffff')

export async function creerMonde(D, reliefGz, orthoUrl, etape = () => {}) {
  const scene = new T.Scene(), [X0, Z0, X1, Z1] = D.bb, rnd = alea(77)
  scene.fog = new T.Fog('#cbd8df', 220, 1080)
  scene.background = new T.Color('#cbd8df')
  const dome = new T.Mesh(new T.SphereGeometry(1100, 32, 16), new T.MeshBasicMaterial({ map: X.ciel(), side: T.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -1; scene.add(dome)
  const ciel = new T.HemisphereLight('#cfe2f5', '#6d6a55', 1.5); scene.add(ciel)
  const soleil = new T.DirectionalLight('#fff0d8', 3.1); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); Object.assign(soleil.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 }); soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .12; scene.add(soleil, soleil.target)

  // ---- relief
  await etape('Relief')
  const rel = new Uint16Array(await new Response(new Blob([reliefGz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), W = 770, H = 445
  const terrain = (x, z) => { const u = borne((x - X0) / (X1 - X0) * W - .5, 0, W - 1.001), v = borne((z - Z0) / (Z1 - Z0) * H - .5, 0, H - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return lerp(lerp(rel[k], rel[k + 1], a), lerp(rel[k + W], rel[k + W + 1], a), b) / 100 }
  const A = new Trace(D.aller), R = new Trace(D.retour), tracesPrin = [A, R]
  const surPont = (c, s, m = 0) => c.ponts.some(([a, b]) => s > a - m && s < b + m), aQuai = (c, s, m = 0) => c.quais.find(q => s > q.a - m && s < q.b + m)
  const voies = [...tracesPrin.map(t => ({ p: t.p, prin: t, etat: Array.from({ length: t.n }, (_, i) => ({ pont: surPont(t.c, i * t.pas), quai: !!aQuai(t.c, i * t.pas, 6) })) })), ...D.autres.map(a => ({ p: a.p, etat: Array.from({ length: a.p.length / 3 }, () => ({ pont: a.pont, quai: false })) }))]
  const CEL = 12, idx = new Map()
  voies.forEach((v, n) => { for (let i = 0; i < v.p.length / 3 - 1; i++) { const k = `${Math.floor(v.p[i * 3] / CEL)},${Math.floor(v.p[i * 3 + 2] / CEL)}`; (idx.get(k) || idx.set(k, []).get(k)).push([n, i]) } })
  function voieProche(x, z, r = 1) {
    let b = { d: 99, y: 0 }; const ci = Math.floor(x / CEL), cj = Math.floor(z / CEL)
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const [n, k] of idx.get(`${i},${j}`) || []) {
      const p = voies[n].p, o = k * 3, dx = p[o + 3] - p[o], dz = p[o + 5] - p[o + 2], t = borne(((x - p[o]) * dx + (z - p[o + 2]) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(p[o] + dx * t - x, p[o + 2] + dz * t - z)
      if (d < b.d) b = { d, y: lerp(p[o + 1], p[o + 4], t), n, k, ...voies[n].etat[k] }
    }
    return b
  }
  function sol(x, z) {
    const t = terrain(x, z), n = voieProche(x, z); if (n.d > 12) return t
    if (n.pont) return n.d < 7 ? Math.min(t, n.y - 1.7) : t
    const plat = n.quai ? 7 : 3.4, fin = n.quai ? 11.5 : 8
    return n.d < plat ? n.y - .95 : n.d < fin ? lerp(n.y - .95, t, doux((n.d - plat) / (fin - plat))) : t
  }
  const ortho = await new T.TextureLoader().loadAsync(orthoUrl); ortho.colorSpace = T.SRGBColorSpace; ortho.anisotropy = 8
  const bruit = X.bruit()
  const matSol = new T.MeshLambertMaterial({ map: ortho })
  matSol.onBeforeCompile = s => { s.uniforms.uB = { value: bruit }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uB;').replace('#include <map_fragment>', `#include <map_fragment>
    { // la photo sert de carte : vert ou ombre de feuillage = herbe redessinée, le reste = sol minéral aux couleurs calmées
      vec2 m = vMapUv * vec2(${(X1 - X0).toFixed(1)}, ${(Z1 - Z0).toFixed(1)}); vec3 c = diffuseColor.rgb; float g = dot(c, vec3(.3, .59, .11));
      float fin = texture2D(uB, m / 2.3).r, gros = texture2D(uB, m / 23.).r, herbe = clamp(smoothstep(.0, .035, c.g - max(c.r, c.b)) + smoothstep(.09, .035, g), 0., 1.);
      vec3 pre = mix(vec3(.105, .135, .05), vec3(.21, .225, .1), clamp(gros * 1.5 - .55 + g * .8, 0., 1.)); vec3 sec = mix(vec3(g), c, .55) * vec3(1.06, 1.02, .92) + .015;
      diffuseColor.rgb = mix(sec, pre, herbe) * (.5 + .85 * fin); }`) }
  const uvSol = (x, z) => [(x - X0) / (X1 - X0), 1 - (z - Z0) / (Z1 - Z0)]
  const TU = 128
  for (let tz = Z0; tz < Z1; tz += TU) for (let tx = X0; tx < X1; tx += TU) {
    let d = 1e9; for (const t of tracesPrin) for (let i = 0; i < t.n; i += 6) d = Math.min(d, Math.hypot(t.p[i * 3] - tx - TU / 2, t.p[i * 3 + 2] - tz - TU / 2))
    if (d > 800) continue
    const n = d < 125 ? 42 : d < 330 ? 16 : 8, L = Math.min(TU, X1 - tx), M = Math.min(TU, Z1 - tz), P = [], U = [], N = [], I = [], w = n + 3
    for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) { // le tour descend : cache les joints entre dalles
      const x = tx + borne(i, 0, n) / n * L, z = tz + borne(j, 0, n) / n * M, jupe = i < 0 || j < 0 || i > n || j > n, e = Math.max(1.5, TU / n / 2)
      P.push(x, sol(x, z) - (jupe ? 4 : 0), z); U.push(...uvSol(x, z)); const v = V(sol(x - e, z) - sol(x + e, z), 2 * e, sol(x, z - e) - sol(x, z + e)).normalize(); N.push(v.x, v.y, v.z)
    }
    for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const k = j * w + i; I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I)
    const m = new T.Mesh(g, matSol); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m)
  }

  // ---- voies
  await etape('Voies')
  const std = (o = {}) => new T.MeshLambertMaterial({ vertexColors: true, ...o })
  const lBallast = new Lots(scene, std({ map: X.ballast() })), lRail = new Lots(scene, new T.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .42 })), lBeton = new Lots(scene, std({ map: X.beton() }), { ombre: true }), lUni = new Lots(scene, std({ side: T.DoubleSide }), { ombre: true })
  const HAUT = C('#c3c6c9'), FLANC = C('#6b4a36'), BETON = C('#b7b2a6'), METAL = C('#5f6b66')
  function ruban(p, profil, f) { // profil : [décalage, hauteur] le long de la voie
    const n = p.length / 3, sec = []; let s = 0
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dx = p[b] - p[a], dz = p[b + 2] - p[a + 2], l = Math.hypot(dx, dz) || 1, k = i * 3; if (i) s += Math.hypot(p[k] - p[k - 3], p[k + 2] - p[k - 1]); sec.push({ s, q: profil.map(([d, h]) => V(p[k] - dz / l * d, p[k + 1] + h, p[k + 2] + dx / l * d)) }) }
    for (let i = 1; i < n; i++) for (let j = 1; j < profil.length; j++) f(sec[i - 1].q[j - 1], sec[i - 1].q[j], sec[i].q[j], sec[i].q[j - 1], sec[i - 1].s, sec[i].s, j, i)
  }
  voies.forEach((v, n) => {
    const e = (n % 7) * .004, pr = [[-3.3, -.95], [-1.95, -.19 - e], [1.95, -.19 - e], [3.3, -.95]], u = pr.map(q => (q[0] + 3.3) / 6.6), teinte = n < 2 ? BLANC : C('#c9beb2')
    ruban(v.p, pr, (a, b, c, d, s0, s1, j) => lBallast.quad(a, b, c, d, u[j - 1], s0 / 2.4, u[j], s1 / 2.4, teinte))
    for (const o of [-.7525, .7525]) ruban(v.p, [[o - .036, -.17], [o - .036, 0], [o + .036, 0], [o + .036, -.17]], (a, b, c, d, s0, s1, j) => lRail.quad(a, b, c, d, 0, 0, 1, 1, j === 2 ? HAUT : FLANC))
  })
  // ponts sous les voies : tablier et garde-corps
  for (const t of tracesPrin) for (const [a, b] of t.c.ponts) { const p = []; for (let s = a - 3; s <= b + 7; s += 4) { const q = t.pos(Math.min(s, b + 3)); p.push(q.x, q.y, q.z) } ruban(p, [[-3.1, .75], [-3.1, -1.5], [3.1, -1.5], [3.1, .75]], (A1, B1, C1, D1, s0, s1, j) => { if (j !== 2) { const q = t.lat(a - 3 + s0, j === 1 ? -4 : 4); if (voieProche(q.x, q.z).d < 2) return } lUni.quad(B1, A1, D1, C1, 0, 0, 1, 1, METAL) }) }

  // ---- caténaire
  const gareDe = (c, q) => c.arrets.reduce((a, b) => Math.abs(b.s - q.b) < Math.abs(a.s - q.b) ? b : a).nom
  const poteau = d => { const g = [], add = (l, h, p, x, y, rz = 0) => { const b = new T.BoxGeometry(l, h, p); b.rotateZ(rz); b.translate(x, y, 0); g.push(b) }; add(.2, 8, .24, d, 3.1); add(d, .07, .07, d / 2, 6.35); add(d * .98, .05, .05, d / 2, 5.95, .18); return fusion(g) }
  function fusion(gs) { const P = [], N = []; for (const g of gs) { const h = g.index ? g.toNonIndexed() : g; P.push(...h.attributes.position.array); N.push(...h.attributes.normal.array) } const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return r }
  const mPot = new T.MeshLambertMaterial({ color: '#7d8a86' }), placer = (geo, mat, L, ombre = true) => { // instances rangées par secteur
    const S = new Map(); for (const o of L) { const k = `${Math.floor(o.m.elements[12] / 240)},${Math.floor(o.m.elements[14] / 240)}`; (S.get(k) || S.set(k, []).get(k)).push(o) }
    for (const l of S.values()) { const im = new T.InstancedMesh(geo, mat, l.length); l.forEach((o, i) => { im.setMatrixAt(i, o.m); if (o.c) im.setColorAt(i, o.c) }); im.castShadow = ombre; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im) }
  }
  const mat4 = (p, ry = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(p, new T.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(sx, sy, sz))
  const pres = [], loin = [], fil = [], portiques = []
  for (const t of tracesPrin) {
    let av = null
    for (let s = 14; s < t.n * t.pas; s += 45) {
      const q = t.pos(s), g = t.lat(s, -4), o = t === A ? R : A; let best = 1e9, k = 0; for (let i = 0; i < o.n; i++) { const d = (o.p[i * 3] - q.x) ** 2 + (o.p[i * 3 + 2] - q.z) ** 2; if (d < best) best = d, k = i }
      const cote = best < 200 && Math.hypot(o.p[k * 3] - g.x, o.p[k * 3 + 2] - g.z) < Math.sqrt(best) ? 1 : -1, quai = aQuai(t.c, s, 2), d = quai && (quai.cote === 'G' ? -1 : 1) === cote ? 6.2 : 3.1
      if (quai) { if (t === A) portiques.push({ s, nom: gareDe(t.c, quai) }) }
      const pied = t.lat(s, cote * d), v = voieProche(pied.x, pied.z), pos = V(q.x, q.y, q.z)
      if (!quai && v.d > 2 && !surPont(t.c, s, 3)) (d > 4 ? loin : pres).push({ m: mat4(pos, t.cap(s) + (cote < 0 ? Math.PI : 0)) })
      const c = V(q.x, q.y + 5.75, q.z), h = V(q.x, q.y + 6.9, q.z)
      if (av) { fil.push(av.c, c); let p0 = av.h; for (let i = 1; i <= 6; i++) { const f = i / 6, p1 = av.h.clone().lerp(h, f); p1.y -= Math.sin(Math.PI * f) * .75; fil.push(p0, p1); if (i < 6) fil.push(p1, av.c.clone().lerp(c, f)); p0 = p1 } }
      av = { c, h }
    }
  }
  placer(poteau(3.1), mPot, pres); placer(poteau(6.2), mPot, loin)
  scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(fil), new T.LineBasicMaterial({ color: '#3c4245' })))

  // ---- quais et gares
  await etape('Gares')
  const petits = [], tex = new Map(), pan = (k, o) => tex.get(k) || tex.set(k, new T.MeshLambertMaterial({ map: X.panneau(k, o), transparent: true, alphaTest: .4, side: T.DoubleSide })).get(k)
  const plaque = (mat, l, h, p, ry) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), mat); m.position.copy(p); m.rotation.y = ry; scene.add(m); petits.push([m, 260]); return m }
  const boite = (p, l, h, pr, ry, col, lot = lUni, uv = () => [1, 1]) => { // boîte orientée posée sur p
    const c = Math.cos(ry), s = Math.sin(ry), q = (x, y, z) => V(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c), a = l / 2, b = pr / 2
    const f = [[[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]], [[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]], [[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]], [[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]], [[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]], [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]]]
    f.forEach((k, i) => lot.quad(...k.map(v => q(...v)), 0, 0, ...uv(i === 2 || i === 3 ? pr : l, i > 3 ? pr : h), col))
  }
  const voyageurs = [], HQ = .92, GENS = '#cfcac2', mGens = new T.MeshBasicMaterial({ color: GENS, map: X.gens(), alphaTest: .5, side: T.DoubleSide })
  const gQuai = [C('#d8d4ca'), C('#8b8882'), C('#f0eee6'), C('#a19d95'), C('#928e87')]
  for (const t of tracesPrin) for (const q of t.c.quais) {
    const sg = q.cote === 'G' ? -1 : 1, nom = gareDe(t.c, q), sens = t === A ? 'aller' : 'retour', p = [], a = Math.max(1, q.a), b = Math.min(t.n * t.pas - 1, q.b)
    for (let s = a; s < b; s += 4) { const v = t.pos(s); p.push(v.x, v.y, v.z) } { const v = t.pos(b); p.push(v.x, v.y, v.z) }
    const pr = [[1.62, -.95], [1.62, HQ], [1.95, HQ], [2.45, HQ], [2.6, HQ], [4.4, HQ], [5.9, HQ], [5.9, -1.4]].map(([d, h]) => [d * sg, h]); if (sg < 0) pr.reverse()
    ruban(p, pr, (a1, b1, c1, d1, s0, s1, j) => { const k = sg < 0 ? pr.length - j : j, col = gQuai[borne(k - 2, 0, 4)], u = Math.abs(pr[j][0] - pr[j - 1][0]) + Math.abs(pr[j][1] - pr[j - 1][1]); lBeton.quad(a1, b1, c1, d1, 0, s0 / 3, u / 3, s1 / 3, k === 1 || k === 7 ? BETON : k === 2 && bordJaune(sens, nom) ? C('#e0b03a') : col) })
    const bout = (s, inv) => { const e = [t.lat(s, sg * 1.62, -.95), t.lat(s, sg * 5.9, -.95), t.lat(s, sg * 5.9, HQ), t.lat(s, sg * 1.62, HQ)]; if (inv) e.reverse(); lBeton.quad(...e, 0, 0, 1.4, .6, BETON) }; bout(a, sg < 0); bout(b, sg > 0)
    for (let s = a; s < b; s += 4) { const e = Math.min(b, s + 4), w0 = largeur(sens, nom, s), w1 = largeur(sens, nom, e); if (w0 <= 5.9 && w1 <= 5.9) continue; const x = [t.lat(s, sg * 5.9, HQ), t.lat(s, sg * w0, HQ), t.lat(e, sg * w1, HQ), t.lat(e, sg * 5.9, HQ)], bas = [t.lat(e, sg * w1, -1.4), t.lat(s, sg * w0, -1.4)] // partie large du quai
      const f = [x, [x[1], bas[1], bas[0], x[2]]]; if (s === a) f.push([x[0], t.lat(s, sg * 5.9, -1.4), bas[1], x[1]]); for (const v of f) { if (sg > 0) v.reverse(); lBeton.quad(...v, 0, 0, 1.4, 1.4, v === x ? gQuai[4] : BETON) } }
    const bleu = pan(nom, { l: 1024, h: 160, fond: '#17386e', encre: '#fff', bord: '#17386e', taille: 96 })
    for (let s = a + 3; s < b - 3; s += 3) if (!sousMarquise(sens, nom, s + 1.5, 1)) { const w = largeur(sens, nom, s + 1.5) - .05; boite(t.lat(s, sg * w, HQ), .06, 1.25, .06, t.cap(s), METAL); boite(t.lat(s + 1.5, sg * w, HQ + 1.18), .05, .06, 3, t.cap(s + 1.5), METAL); boite(t.lat(s + 1.5, sg * w, HQ + .55), .04, .05, 3, t.cap(s + 1.5), METAL) }
    for (let s = a + 12; s < b - 6; s += 26) { if (!sousMarquise(sens, nom, s, 1)) { const l = t.lat(s, sg * 5.3, HQ); boite(l, .11, 4.3, .11, t.cap(s), C('#4b5557')); boite(t.lat(s, sg * 4.7, HQ + 4.25), 1.5, .1, .28, t.cap(s), C('#e9e6da')) } }
    for (let s = a + 22; s < b - 10; s += 44) { const cap = t.cap(s); plaque(bleu, 3.4, .53, t.lat(s, sg * 5.62, HQ + 2.35), cap + (sg < 0 ? Math.PI / 2 : -Math.PI / 2)); boite(t.lat(s - 1.5, sg * 5.72, HQ), .07, 2.6, .07, cap, METAL); boite(t.lat(s + 1.5, sg * 5.72, HQ), .07, 2.6, .07, cap, METAL); boite(t.lat(s + 7, sg * 5.35, HQ + .42), .45, .07, 2.2, cap, C('#355f86')); boite(t.lat(s + 7, sg * 5.35, HQ), .1, .42, 1.6, cap, METAL) }
    for (let i = 0; i < 26; i++) { const s = a + 14 + rnd() * (b - a - 24), h = 1.6 + rnd() * .22; voyageurs.push({ t, q, sg, s, d: 3.1 + rnd() * 1.9, h, ry: (rnd() - .5) * .9, att: rnd() * 5, v: rnd() * 4 | 0 }) }
  }
  const maisons = gares({ scene, Lots, std, A, R, ruban, boite, lBeton, lUni, portiques, plaque })
  const foules = new Map(); for (const t of tracesPrin) for (const q of t.c.quais) foules.set(q, [0, 1, 2, 3].map(v => {
    const g = new T.PlaneGeometry(1, 1), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, (v + u.getX(i)) / 4)
    const l = voyageurs.filter(o => o.q === q && o.v === v), im = new T.InstancedMesh(g, mGens, l.length); im.castShadow = true; scene.add(im); return { im, l }
  }))
  const debout = (o, s, d) => mat4(o.t.lat(s, o.sg * d, HQ + o.h / 2), o.t.cap(s) + o.ry, o.h * .5, o.h, 1), NUL = new T.Matrix4().makeScale(0, 0, 0)
  function attendre() { for (const f of foules.values()) for (const { im, l } of f) { l.forEach((o, i) => im.setMatrixAt(i, debout(o, o.s, o.d))); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere() } }
  attendre()
  function monter(q, sTete, temps) { // chacun va à la porte la plus proche, puis disparaît dans le train
    for (const { im, l } of foules.get(q)) { l.forEach((o, i) => {
      let p = 1e9; for (let v = 0; v < 8; v++) for (const z of PORTES) { const s = sTete - 13 - v * VOITURE + z; if (Math.abs(s - o.s) < Math.abs(p - o.s)) p = s }
      const L = Math.hypot(p - o.s, o.d - 1.55), f = borne((temps - o.att) * 1.35 / L); im.setMatrixAt(i, f >= 1 ? NUL : debout(o, lerp(o.s, p, f), lerp(o.d, 1.55, f)))
    }); im.instanceMatrix.needsUpdate = true }
  }
  for (const q of D.quais) { const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]); const n = voieProche(P[0][0], P[0][1], 2); if (n.d < 25) extruder(P, n.y - 1, n.y + HQ, lBeton, C('#a19d95'), BETON) }
  function extruder(P, y0, y1, lot, dessus, cote) {
    let a = 0; P.forEach((p, i) => { const n = P[(i + 1) % P.length]; a += p[0] * n[1] - n[0] * p[1] }); if (a < 0) P = [...P].reverse()
    P.forEach((p, i) => { const n = P[(i + 1) % P.length], L = Math.hypot(n[0] - p[0], n[1] - p[1]); lot.quad(V(n[0], y0, n[1]), V(p[0], y0, p[1]), V(p[0], y1, p[1]), V(n[0], y1, n[1]), 0, 0, L / 3, (y1 - y0) / 3, cote) })
    const v2 = P.map(p => new T.Vector2(...p)); for (const [i, j, k] of T.ShapeUtils.triangulateShape(v2, [])) lot.tri(V(P[k][0], y1, P[k][1]), V(P[j][0], y1, P[j][1]), V(P[i][0], y1, P[i][1]), P[k].map(c => c / 3), P[j].map(c => c / 3), P[i].map(c => c / 3), dessus)
  }
  { const q = A.pos(A.n * A.pas - 2.5), c = A.cap(A.n * A.pas - 5); boite(q, 2.6, 1.3, .5, c, C('#b3352c')); boite(V(q.x, q.y + .5, q.z), 2.62, .3, .52, c, C('#f1efe8')) }

  // ---- surveillance du service voyageurs : l'image est un vrai rendu de la scène
  const cible = new T.WebGLRenderTarget(640, 960, { type: T.HalfFloatType, samples: 2 }), vCam = new T.PerspectiveCamera(46, 4 / 3, .2, 130); vCam.layers.enable(1); cible.scissorTest = true
  const mImage = new T.MeshBasicMaterial({ map: cible.texture, fog: false }), postes = { aller: [], retour: [] }, NOIR = C('#22272b'), GRIS = C('#59636a')
  const vue = (l, h, u0, v0, u1, v1) => { const g = new T.PlaneGeometry(l, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, lerp(u0, u1, u.getX(i)), lerp(v0, v1, u.getY(i))); return g }
  for (const [k, t] of [['aller', A], ['retour', R]]) for (const a of t.c.arrets) {
    const q = aQuai(t.c, a.s, 6), sg = q.cote === 'G' ? -1 : 1, type = SURVEILLANCE[k][a.nom], s = Math.min(a.s + 5.5, q.b - .5), d = 2.95, ry = t.cap(s) - sg * Math.atan(d / (s - a.s + .8)), c = t.lat(s, sg * d, HQ + (type === 'retro' ? 1.95 : 1.4)), g = new T.Group()
    if (!type) { postes[k].push(null); continue }
    const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o }
    g.position.copy(c); g.rotation.y = ry; scene.add(g); petits.push([g, 260]); const mCadre = new T.MeshLambertMaterial({ color: type === 'retro' ? '#d9a21b' : '#1b1e21' }), mAcier = new T.MeshLambertMaterial({ color: '#a9aba6' })
    if (type === 'retro') { mesh(new T.BoxGeometry(1.12, .86, .05), mCadre, 0, 0, -.04); mesh(vue(1.02, .765, 1, 0, 0, 1), mImage, 0, 0, 0) }
    else { const n = type / 2, H = n * .4 // armoire en acier, écrans par paires, une visière par rangée
      mesh(new T.BoxGeometry(1.06, H + .12, .42), mAcier, 0, 0, -.26); mesh(new T.BoxGeometry(1.02, H + .06, .06), mCadre, 0, 0, -.035)
      for (let i = 0; i < type; i++) { const x = i % 2, r = i >> 1, y = H / 2 - (r + .5) * .4; mesh(vue(.45, .3375, x / 2, (n - 1 - r) / 4, (x + 1) / 2, (n - r) / 4), mImage, (x - .5) * .49, y, 0); if (!x) mesh(new T.BoxGeometry(1.02, .012, .2), mCadre, 0, y + .19, .09).rotation.x = .3 }
    }
    if (type === 'retro') boite(t.lat(s + .12, sg * d, HQ), .12, 2.5, .12, t.cap(s), GRIS); else boite(t.lat(s + .28, sg * d, HQ), .3, 1.4 - type * .1, .3, t.cap(s), GRIS)
    if (type !== 'retro') for (let j = 0; j < type; j++) { const e = a.s - 1 - j * 208 / type; if (e < q.a) continue; boite(t.lat(e + .1, sg * 4.9, HQ), .1, 3.05, .1, t.cap(e), GRIS); boite(t.lat(e + .1, sg * 4.05, HQ + 2.98), 1.75, .06, .06, t.cap(e), GRIS); boite(t.lat(e, sg * 3.3, HQ + 2.76), .15, .16, .36, t.cap(e), NOIR) }
    postes[k].push({ t, a, q, sg, type, c, s, n: 0 })
  }
  function filmer(rendu, k, i, sTete) { // une seule image recalculée par appel, pour rester léger sur téléphone
    const o = postes[k][i]; if (!o) return; const { t, sg } = o, j = o.type === 'retro' ? 0 : o.n++ % o.type, v = V(0, 0, 0)
    if (o.type === 'retro') { vCam.fov = 30; vCam.position.copy(t.lat(o.s - .3, sg * 2.75, HQ + 1.95)); v.copy(t.lat(sTete - 42, sg * 2.1, 1.9)); cible.viewport.set(0, 0, 640, 960) }
    else { const e = o.a.s - 1 - j * 208 / o.type; vCam.fov = 46; vCam.position.copy(t.lat(e - .25, sg * 3.3, HQ + 2.8)); v.copy(t.lat(e - 20, sg * 2.2, HQ + .7)); cible.viewport.set(j % 2 * 320, (o.type / 2 - 1 - (j >> 1)) * 240, 320, 240) }
    cible.scissor.copy(cible.viewport); vCam.lookAt(v); vCam.updateProjectionMatrix()
    const ombres = rendu.shadowMap.autoUpdate; rendu.shadowMap.autoUpdate = false; rendu.setRenderTarget(cible); rendu.render(scene, vCam); rendu.setRenderTarget(null); rendu.shadowMap.autoUpdate = ombres
  }

  // ---- signaux et panneaux
  const feux = { aller: [], retour: [] }, mNoir = new T.MeshLambertMaterial({ color: '#14161a' }), mBlanc = new T.MeshLambertMaterial({ color: '#e9e7e0' }), mMat = new T.MeshLambertMaterial({ color: '#8b9391' }), COUL = { v: '#22ff8a', r: '#ff2a1c', j: '#ffb514' }
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 2, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,.9)'); d.addColorStop(.25, 'rgba(255,255,255,.35)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c) })()
  for (const [k, t] of [['aller', A], ['retour', R]]) {
    for (const s of t.c.sig) {
      const g = new T.Group(), pied = t.lat(s.s, -2.35), box = (l, h, p, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(l, h, p), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b }
      box(.14, 5.2, .14, 0, 1.6, -.12, mMat); box(.66, 1.62, .1, 0, 4.1, -.02, mBlanc); box(.58, 1.54, .12, 0, 4.1, 0, mNoir)
      const l = {}; for (const [n, y, c] of [['v', 4.62, 'v'], ['r', 4.28, 'r'], ['j', 3.94, 'j'], ['r2', 3.6, 'r']]) { const m = new T.Mesh(new T.CircleGeometry(.115, 20), new T.MeshBasicMaterial({ color: '#23262b' })); m.position.set(0, y, .075); const h = new T.Sprite(new T.SpriteMaterial({ map: halo, color: COUL[c], blending: T.AdditiveBlending, depthWrite: false, fog: false })); h.position.set(0, y, .16); h.scale.setScalar(1.15); h.visible = false; g.add(m, h); l[n] = { m, h, c: COUL[c] } }
      if (s.ref) { const m = new T.Mesh(new T.PlaneGeometry(.62, .24), pan(s.ref, { l: 256, h: 100, taille: 74 })); m.position.set(0, 2.75, .02); g.add(m) }
      const m = new T.Mesh(new T.PlaneGeometry(.34, .22), pan(s.type === 'carre' ? 'Nf' : s.type === 'semaphore' ? 'F' : 'A', { l: 160, h: 104, taille: 74 })); m.position.set(0, 2.42, .02); g.add(m)
      g.position.copy(pied); g.rotation.y = t.cap(s.s); scene.add(g); petits.push([g, 620]); feux[k].push({ l, etat: null })
    }
    for (const p of t.c.pan) { // Z seul ou sous le chiffre ; TIV carré, comme sur la notice
      const z = p.t === 'Z', pt = p.t[0] === 'P', q = t.lat(p.s, t.c.sig.some(x => Math.abs(x.s - p.s) < 4) ? -3.3 : -2.5), c = t.cap(p.s), l = z ? .62 : pt ? 1.15 : .8
      const m = pt ? tex.get(p.t) || tex.set(p.t, new T.MeshLambertMaterial({ map: X.panto(p.t), alphaTest: .4, side: T.DoubleSide })).get(p.t) : pan(p.t, { taille: z ? 170 : 130 })
      plaque(m, l, l, V(q.x, q.y + (z ? 1.35 : 2.2), q.z), c); boite(t.lat(p.s + .06, t.c.sig.some(x => Math.abs(x.s - p.s) < 4) ? -3.3 : -2.5, -.9), .06, z ? 2 : 2.8, .06, c, METAL)
    }
    for (const a of t.c.arrets) { const q = aQuai(t.c, a.s, 6), sg = q?.cote === 'D' ? 1 : -1, p = t.lat(a.s + 2.2, sg * 2.05, HQ + .95); plaque(pan('8 V', { fond: '#17386e', encre: '#fff', bord: '#fff', taille: 110 }), .42, .42, p, t.cap(a.s)); boite(t.lat(a.s + 2.25, sg * 2.05, HQ), .05, .9, .05, t.cap(a.s), METAL) }
  }
  function regler(k, i, e) { const f = feux[k][i]; if (!f || f.etat === e) return; f.etat = e; const on = { VL: ['v'], A: ['j'], S: ['r'], C: ['r', 'r2'] }[e] || []; for (const n in f.l) { const o = on.includes(n), { m, h, c } = f.l[n]; m.material.color.set(o ? c : '#23262b'); h.visible = o } }

  // ---- ponts routiers au-dessus
  for (const r of D.routes) { if (r.l === 3 && !r.n && [1447, 2306.5].some(s => { const p = A.pos(s), m = r.p.at(-1), n = r.p[0]; return Math.hypot((m[0] + n[0]) / 2 - p.x, (m[1] + n[1]) / 2 - p.z) < 7 })) continue; let S = [0]; for (let i = 1; i < r.p.length; i++) S.push(S[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1])); const p = r.p.flatMap((q, i) => [q[0], lerp(r.y[0], r.y[1], S[i] / S.at(-1)), q[1]]), w = r.l / 2; ruban(p, [[-w, 1.1], [-w, -.95], [w, -.95], [w, 1.1], [w - .25, 1.1], [w - .25, 0], [-w + .25, 0], [-w + .25, 1.1], [-w, 1.1]], (a, b, c, d, s0, s1, j) => lBeton.quad(b, a, d, c, 0, s0 / 3, 1, s1 / 3, j === 6 ? C('#6a6a6c') : BETON)); for (const [q, o] of [[r.p[0], 0], [r.p.at(-1), 1]]) { const n = voieProche(q[0], q[1], 1); if (n.d > (n.quai ? 7.5 : 3.5)) { const e = r.p[o ? r.p.length - 2 : 1], y = r.y[o]; boite(V(q[0], y - 7.5, q[1]), 1, 6.7, r.l, Math.atan2(-(e[1] - q[1]), e[0] - q[0]), BETON) } } }
  for (const m of D.murs) { const p = [], h = { wall: 1.9, fence: 1.5, retaining_wall: 1.2, hedge: 1.5 }[m.t]; for (let i = 0; i < m.p.length; i += 2) p.push(m.p[i], sol(m.p[i], m.p[i + 1]), m.p[i + 1]); ruban(p, [[0, -.6], [0, h]], (a, b, c, d, s0, s1) => lUni.quad(a, b, c, d, 0, 0, 1, 1, m.t === 'hedge' ? C('#4d6137') : m.t === 'fence' ? C('#7f8a80') : C('#b9ae99'))) }

  // ---- bâtiments
  await etape('Bâtiments')
  const lMaison = new Lots(scene, std({ map: X.murMaison() }), { ombre: true }), lImm = new Lots(scene, std({ map: X.murImmeuble() }), { ombre: true }), lTuile = new Lots(scene, std({ map: X.tuiles() }), { ombre: true }), lPlat = new Lots(scene, std({ map: ortho }), { ombre: true })
  const tMais = ['#efe3c8', '#e8d8bc', '#d9c3a0', '#f2ece0', '#cdb694', '#e3cfc0', '#c9a486'].map(C), tImm = ['#f1ede4', '#e5dfd2', '#d8d2c6', '#ecdcc6', '#d6c0a6', '#cfd3d3', '#c79f86'].map(C), tToit = ['#a4684f', '#95604b', '#ad7558', '#86584a', '#71605a', '#666b70', '#9b6a55'].map(C)
  for (const b of D.bat) {
    { let x = 0, z = 0; const n = (b.length - 3) / 2; for (let i = 3; i < b.length; i += 2) { x += b[i] / n; z += b[i + 1] / n } if (maisons.some(m => Math.hypot(m.x - x, m.z - z) < (b[0] < 5 ? 26 : m.r) && b[0] < 9)) continue }
    const [h, surVoie, base] = b, P = []; for (let i = 3; i < b.length; i += 2) P.push([b[i], b[i + 1]])
    if (surVoie) { if (h > 6) { const n = voieProche(P[0][0], P[0][1], 3); extruder(P, n.d < 40 ? n.y + 6.3 : base + h - 1, Math.max(base + h, n.y + 7.2), lBeton, C('#a9a59c'), BETON) } continue }
    let aire = 0, bo = { a: 1e9 }; P.forEach((p, i) => { const n = P[(i + 1) % P.length]; aire += (p[0] * n[1] - n[0] * p[1]) / 2; const L = Math.hypot(n[0] - p[0], n[1] - p[1]); if (L < 1) return; const u = [(n[0] - p[0]) / L, (n[1] - p[1]) / L]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const q of P) { const s = q[0] * u[0] + q[1] * u[1], t = -q[0] * u[1] + q[1] * u[0]; a0 = Math.min(a0, s); a1 = Math.max(a1, s); b0 = Math.min(b0, t); b1 = Math.max(b1, t) } const A2 = (a1 - a0) * (b1 - b0); if (A2 < bo.a) bo = { a: A2, u, a0, a1, b0, b1 } })
    const g = alea(Math.round(P[0][0] * 31 + P[0][1] * 17)), maison = h < 10.5 && aire < 280, lot = maison ? lMaison : lImm, col = (maison ? tMais : tImm)[g() * 7 | 0], y0 = base - 1.5, y1 = base + h, et = Math.max(1, Math.round(h / 2.9)), dec = g() * 2 | 0
    P.forEach((p, i) => { const n = P[(i + 1) % P.length], L = Math.hypot(n[0] - p[0], n[1] - p[1]), tr = L < 2.2 || h < 2.6 ? 0 : Math.max(1, Math.round(L / 3.1)); const k = tr ? [dec / 2, (dec + tr) / 2] : [0, .02]; lot.quad(V(n[0], y0, n[1]), V(p[0], y0, p[1]), V(p[0], y1, p[1]), V(n[0], y1, n[1]), k[0], -1.5 / 5.8, k[1], et / 2, col) })
    if (maison && h > 2.6 && aire / bo.a > .72) { // toit à deux ou quatre pans, sur le rectangle englobant
      const { u, a0, a1, b0, b1 } = bo, e = .4, lng = a1 - a0 > b1 - b0, q = (s, t, y) => V(s * u[0] - t * u[1], y, s * u[1] + t * u[0]), S0 = a0 - e, S1 = a1 + e, T0 = b0 - e, T1 = b1 + e, larg = lng ? T1 - T0 : S1 - S0, F = y1 + Math.min(3.6, larg * .36), cr = g() > .5 ? larg * .42 : 0, c = tToit[g() * 7 | 0], tm = (T0 + T1) / 2, sm = (S0 + S1) / 2, yb = y1 - .15
      const co = [q(S0, T0, yb), q(S1, T0, yb), q(S1, T1, yb), q(S0, T1, yb)], f = lng ? [q(S0 + cr, tm, F), q(S1 - cr, tm, F)] : [q(sm, T0 + cr, F), q(sm, T1 - cr, F)], lo = (lng ? S1 - S0 : T1 - T0) / 3, la = larg / 5
      const face = (...v) => { for (let i = 2; i < v.length; i++) { const t = [v[0], v[i - 1], v[i]], n = V().subVectors(t[1], t[0]).cross(V().subVectors(t[2], t[0])); const w = v.length === 4 ? [[0, 0], [lo, 0], [lo, la], [0, la]] : [[0, 0], [la * 1.6, 0], [la * .8, la]], uv = [w[0], w[i - 1], w[i]]; if (n.y < 0) { t.reverse(); uv.reverse() } lTuile.tri(...t, ...uv, c) } }
      if (lng) { face(co[0], co[1], f[1], f[0]); face(co[2], co[3], f[0], f[1]); face(co[3], co[0], f[0]); face(co[1], co[2], f[1]) } else { face(co[1], co[2], f[1], f[0]); face(co[3], co[0], f[0], f[1]); face(co[0], co[1], f[0]); face(co[2], co[3], f[1]) }
      if (g() > .45) { const k = f[0].clone().lerp(f[1], .25); boite(V(k.x, k.y - .9, k.z), .6, 1.9, .45, g() * 3, C('#a9634a')) }
    } else for (const [i, j, k] of T.ShapeUtils.triangulateShape(P.map(p => new T.Vector2(...p)), [])) lPlat.tri(...[k, j, i].map(n => V(P[n][0], y1, P[n][1])), ...[k, j, i].map(n => uvSol(...P[n])), BLANC)
  }
  for (const l of [lBallast, lRail, lBeton, lUni, lMaison, lImm, lTuile, lPlat]) l.fin()

  // ---- végétation
  await etape('Arbres')
  const gFeu = (() => { const P = [], N = [], U = [], r = alea(3); for (let i = 0; i < 34; i++) { const a = i * 2.39996, y = 1 - 2 * (i + .5) / 34, k = Math.sqrt(1 - y * y), d = V(Math.cos(a) * k, y, Math.sin(a) * k), e = .75 + r() * .4, c = V(d.x * .23 * e, .58 + d.y * .3 * e, d.z * .23 * e), n = d.clone().add(V(r() - .5, r() - .5, r() - .5).multiplyScalar(1.3)).normalize(), t = V(0, 1, 0).cross(n).normalize(), b = n.clone().cross(t), s = .125 + r() * .06, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => c.clone().addScaledVector(t, u * s).addScaledVector(b, v * s)); for (const j of [0, 1, 2, 0, 2, 3]) { P.push(q[j].x, q[j].y, q[j].z); const m = q[j].clone().sub(V(0, .5, 0)).normalize().add(V(0, .35, 0)).normalize(); N.push(m.x, m.y, m.z); U.push(j === 1 || j === 2 ? 1 : 0, j > 1 ? 1 : 0) } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return g })()
  const mFeu = new T.MeshLambertMaterial({ map: X.feuillage(), alphaTest: .42, side: T.DoubleSide }); mFeu.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;') }
  const gTronc = new T.CylinderGeometry(.013, .024, .6, 6).translate(0, .28, 0), mTronc = new T.MeshLambertMaterial({ color: '#5b4a3a' })
  const feu = [], tronc = []
  for (let i = 0; i < D.arbres.length; i += 3) { const x = D.arbres[i], z = D.arbres[i + 1], h = D.arbres[i + 2], y = sol(x, z), l = h * (.8 + rnd() * .5) * (h > 16 ? .8 : 1), k = .7 + rnd() * .42; feu.push({ m: mat4(V(x, y, z), rnd() * 6.28, l, h, l), c: new T.Color(k * (.85 + rnd() * .3), k, k * (.7 + rnd() * .25)) }); if (h > 6) tronc.push({ m: mat4(V(x, y - .3, z), 0, h) }) }
  { // buissons des talus, là où la photo aérienne est verte
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1184; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(ortho.image, 0, 0, 2048, 1184); const px = g.getImageData(0, 0, 2048, 1184).data
    for (const t of tracesPrin) for (let s = 4; s < t.n * t.pas; s += 1.6) for (const sg of [-1, 1]) { const o = 5 + rnd() * 10, q = t.lat(s, sg * o), n = voieProche(q.x, q.z); if (n.d < 4.3 || n.pont || (n.quai && n.d < 9)) continue; const [u, v] = uvSol(q.x, q.z), k = (((1 - v) * 1184 | 0) * 2048 + (u * 2048 | 0)) * 4; if (!(px[k + 1] > px[k] * 1.0 && px[k + 1] > px[k + 2] * 1.04 && px[k + 1] < 125)) continue; const h = .9 + rnd() * 1.7, e = .7 + rnd() * .45; feu.push({ m: mat4(V(q.x, sol(q.x, q.z) - h * .42, q.z), rnd() * 6, h * 2, h * 1.5, h * 2), c: new T.Color(e * .95, e, e * .7) }) }
  }
  placer(gFeu, mFeu, feu); placer(gTronc, mTronc, tronc)

  // ---- trains croisés
  // Caisse posée sur deux bogies, comme en vrai : chaque bogie suit le rail, la caisse suit ses deux bogies (courbes et pentes)
  const LC = 25.4, PIVOT = 8.9, PROFIL = [[1.33, .98], [1.42, 1.3], [1.42, 2.95], [1.31, 3.5]], TOIT = [[1.31, 3.5], [1, 3.86], [.5, 4.03], [0, 4.07], [-.5, 4.03], [-1, 3.86], [-1.31, 3.5]]
  const geo = (P, U, groupes) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); groupes?.forEach(x => g.addGroup(...x)); return g }
  const gFlanc = (() => { const P = [], U = []; for (const c of [1, -1]) for (let i = 1; i < PROFIL.length; i++) { const [x0, y0] = PROFIL[i - 1], [x1, y1] = PROFIL[i], v0 = (y0 - .98) / 2.52, v1 = (y1 - .98) / 2.52, z = c * LC / 2, q = [[c * x0, y0, z, 0, v0], [c * x0, y0, -z, 1, v0], [c * x1, y1, -z, 1, v1], [c * x1, y1, z, 0, v1]]; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k].slice(0, 3)); U.push(...q[k].slice(3)) } } return geo(P, U, [[0, 18, 0], [18, 18, 1]]) })()
  const gToit = (() => { const P = []; for (let i = 1; i < TOIT.length; i++) { const [a, y0] = TOIT[i - 1], [b, y1] = TOIT[i], z = LC / 2; P.push(a, y0, z, a, y0, -z, b, y1, -z, a, y0, z, b, y1, -z, b, y1, z) } const g = geo(P); return fusion([g, ...[-7.5, 0, 7.5].map(z => new T.BoxGeometry(1.5, .22, 3.2).translate(0, 4.08, z))]) })()
  const gBout = (() => { const s = new T.Shape([...PROFIL, ...TOIT.slice(1, -1), ...PROFIL.map(([x, y]) => [-x, y]).reverse()].map(p => new T.Vector2(...p))), g = new T.ShapeGeometry(s), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, (p.getX(i) + 1.42) / 2.84, (p.getY(i) - .98) / 3.1); return g })()
  const gDessous = fusion([new T.BoxGeometry(2.5, .16, LC - .1).translate(0, .95, 0), ...[[-3.9, 2.4], [-.9, 2.8], [2.6, 3.2]].map(([z, l]) => new T.BoxGeometry(2.45, .52, l).translate(0, .64, z)), ...[1, -1].map(c => new T.BoxGeometry(2.3, .28, .5).translate(0, .78, c * (LC / 2 - .3)))])
  const gSoufflet = new T.BoxGeometry(1.5, 2.3, .9).translate(0, 2.2, LC / 2 + .4), gNez = fusion([new T.BoxGeometry(2.5, .5, .3).translate(0, .72, -LC / 2 - .05), new T.BoxGeometry(.34, .3, .6).translate(0, .86, -LC / 2 - .3)])
  const gBogie = (() => { const l = []; for (const z of [-1.2, 1.2]) { for (const x of [-.7525, .7525]) l.push(new T.CylinderGeometry(.46, .46, .13, 20).rotateZ(Math.PI / 2).translate(x, .46, z), new T.CylinderGeometry(.5, .5, .03, 20).rotateZ(Math.PI / 2).translate(x * .91, .46, z)); l.push(new T.CylinderGeometry(.08, .08, 2.1, 8).rotateZ(Math.PI / 2).translate(0, .46, z), ...[-1.02, 1.02].map(x => new T.BoxGeometry(.24, .28, .34).translate(x, .48, z))) } for (const x of [-1, 1]) l.push(new T.BoxGeometry(.16, .2, 3.1).translate(x, .66, 0), new T.CylinderGeometry(.17, .17, .34, 10).translate(x, .84, 0)); l.push(new T.BoxGeometry(2, .24, .55).translate(0, .64, 0)); return fusion(l) })()
  const gPanto = (() => { const l = [], b = (y0, z0, y1, z1) => { const L = Math.hypot(y1 - y0, z1 - z0); for (const x of [-.35, .35]) l.push(new T.BoxGeometry(.05, L, .05).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(x, (y0 + y1) / 2, (z0 + z1) / 2)) }; b(4.15, .9, 4.95, -.7); b(4.95, -.7, 5.72, .35); l.push(new T.BoxGeometry(1.6, .05, .3).translate(0, 5.72, .35), new T.BoxGeometry(1.1, .12, 1.9).translate(0, 4.14, .3)); return fusion(l) })()
  const mF = new T.MeshLambertMaterial({ map: X.flancTrain() }), mFO = new T.MeshLambertMaterial({ map: X.flancTrain(true) }), mGris = new T.MeshLambertMaterial({ color: '#8a9297' }), mFace = new T.MeshLambertMaterial({ map: X.faceTrain() }), mSombre = new T.MeshLambertMaterial({ color: '#666c71' }), mBog = new T.MeshLambertMaterial({ color: '#948b82' })
  const phares = [], mPhare = new T.SpriteMaterial({ map: halo, color: '#fff3d2', blending: T.AdditiveBlending, depthWrite: false })
  const rame = (n, couche = 0) => {
    const g = new T.Group(), voitures = [], flancs = [], bogies = new T.InstancedMesh(gBogie, mBog, n * 2), E = new T.Euler(0, 0, 0, 'YXZ'), O = new T.Quaternion(), UN = V(1, 1, 1), M = new T.Matrix4(); bogies.castShadow = true; g.add(bogies)
    for (let i = 0; i < n; i++) {
      const v = new T.Group(), a = (geo, m) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; v.add(o); return o }, r = i % 4, av = r === 0, ar = r === 3 || i === n - 1 // deux éléments de quatre voitures, une cabine à chaque bout
      flancs.push(a(gFlanc, [mF, mF])); a(gToit, mGris); a(gDessous, mSombre); a(gBout, av ? mFace : mSombre).position.z = -LC / 2; { const o = a(gBout, ar ? mFace : mSombre); o.position.z = LC / 2 } v.children.at(-2).rotation.y = Math.PI; if (av) a(gNez, mSombre); if (!i) for (const x of [-.89, .89]) { const p = new T.Sprite(mPhare); p.position.set(x, 1.83, -LC / 2 - .15); p.scale.setScalar(1.5); p.visible = false; v.add(p); phares.push(p) } if (ar) a(gNez, mSombre).rotation.y = Math.PI; else a(gSoufflet, mSombre); if (r === 1) a(gPanto, mSombre); g.add(v); voitures.push(v)
    }
    if (couche) g.traverse(o => o.layers.set(couche)); scene.add(g)
    const cote = (t, s) => { const v = t.dir(s); E.set(Math.asin(borne(v.y, -1, 1)), Math.atan2(-v.x, -v.z), 0); return O.setFromEuler(E) }
    return { g, portes(c) { for (const f of flancs) f.material = [c === 'D' ? mFO : mF, c === 'G' ? mFO : mF] }, poser(t, s) {
      const fin = (t.n - 1) * t.pas
      voitures.forEach((v, i) => { const k = s - 13 - i * VOITURE; v.visible = k > -5 && k < fin; const a = t.pos(k + PIVOT), b = t.pos(k - PIVOT), d = V().subVectors(a, b); if (d.lengthSq() < 1) d.copy(t.dir(k)); d.normalize(); v.position.copy(k + PIVOT > fin || k - PIVOT < 0 ? t.pos(k) : a.add(b).multiplyScalar(.5)); v.rotation.set(Math.asin(borne(d.y, -1, 1)), Math.atan2(-d.x, -d.z), 0, 'YXZ')
        for (const [j, e] of [[0, PIVOT], [1, -PIVOT]]) bogies.setMatrixAt(i * 2 + j, v.visible && k + e > 0 && k + e < fin ? M.compose(t.pos(k + e), cote(t, k + e), UN) : NUL) })
      bogies.instanceMatrix.needsUpdate = true; bogies.computeBoundingSphere()
    } }
  }
  const garage = D.autres.map(a => ({ a, l: a.p.length })).filter(o => o.a.p[0] < -900).sort((x, y) => y.l - x.l)[0]?.a
  if (garage) { const t = new Trace({ p: garage.p, pas: (() => { let s = 0; for (let i = 3; i < garage.p.length; i += 3) s += Math.hypot(garage.p[i] - garage.p[i - 3], garage.p[i + 2] - garage.p[i - 1]); return s / (garage.p.length / 3 - 1) })() }); const n = Math.min(8, Math.floor((t.n - 1) * t.pas / 26.5)); if (n > 1) rame(n).poser(t, n * 26.2 + 4) }

  // ---- temps qu'il fait : jour, nuit ou pluie
  const lampes = [], points = [0, 1, 2, 3].map(() => { const l = new T.PointLight('#ffe3b0', 9, 30, 1); l.visible = false; scene.add(l); return l }), phare = new T.SpotLight('#fff1d0', 70, 190, .42, .7, 1); phare.visible = false; scene.add(phare, phare.target)
  for (const t of tracesPrin) for (const q of t.c.quais) for (let s = Math.max(4, q.a + 8); s < q.b; s += 17) lampes.push(t.lat(s, (q.cote === 'G' ? -1 : 1) * 3.6, HQ + 3))
  const mNuit = [[lMaison.mat, X.fenetresNuit(true)], [lImm.mat, X.fenetresNuit(false)], [mF, X.trainNuit()], ...D.aller.arrets.map(a => [tex.get(a.nom), tex.get(a.nom).map])]; for (const [m, e] of mNuit) { m.emissiveMap = e; m.emissive.set('#000') }
  const NP = 900, r0 = Float32Array.from({ length: NP * 3 }, () => rnd()), gPluie = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(NP * 6), 3)), gouttes = new T.LineSegments(gPluie, new T.LineBasicMaterial({ color: '#dfe8ee', transparent: true, opacity: .34, fog: false })); gouttes.frustumCulled = false; gouttes.visible = false; scene.add(gouttes)
  const AMB = { // brume [couleur, début, fin], teinte du ciel, lumière du ciel, soleil ou lune
    jour: { brume: ['#cbd8df', 220, 1080], dome: '#ffffff', ciel: ['#cfe2f5', '#6d6a55', 1.5], soleil: ['#fff0d8', 3.1], gens: GENS },
    pluie: { brume: ['#98a4aa', 60, 620], dome: '#8b979d', ciel: ['#c3ced4', '#66675c', 1.75], soleil: ['#dfe6ea', .55], gens: '#a9a8a4' },
    nuit: { brume: ['#0b111b', 60, 760], dome: '#101a2c', ciel: ['#5f7aa8', '#20222a', .42], soleil: ['#9db7e6', .3], gens: '#77706a' }
  }
  function ambiance(k) {
    const a = AMB[k], n = k === 'nuit'; scene.fog.color.set(a.brume[0]); scene.background.set(a.brume[0]); scene.fog.near = a.brume[1]; scene.fog.far = a.brume[2]; dome.material.color.set(a.dome); ciel.color.set(a.ciel[0]); ciel.groundColor.set(a.ciel[1]); ciel.intensity = a.ciel[2]; soleil.color.set(a.soleil[0]); soleil.intensity = a.soleil[1]; mGens.color.set(a.gens)
    gouttes.visible = k === 'pluie'; phare.visible = n; for (const o of [...points, ...phares]) o.visible = n; for (const [m] of mNuit) m.emissive.set(n ? '#ffffff' : '#000000')
  }
  function pleuvoir(cam, t, s, v) { // gouttes dans le repère de la cabine : elles viennent vers le conducteur avec la vitesse
    if (!gouttes.visible) return; const p = gPluie.attributes.position, m = (x, n) => ((x % n) + n) % n
    for (let i = 0; i < NP; i++) { const x = (r0[i * 3] - .5) * 22, y = m(r0[i * 3 + 1] * 11 - t * 9, 11) - 5, z = m(r0[i * 3 + 2] * 34 + s, 34) - 35.5; p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x, y + .3, z - .02 - v * .03) } p.needsUpdate = true
    gouttes.position.copy(cam.position); const d = cam.getWorldDirection(V()); gouttes.rotation.y = Math.atan2(-d.x, -d.z)
  }
  function eclairer(p) { if (!phare.visible) return; const l = lampes.map(o => [o.distanceToSquared(p), o]).sort((a, b) => a[0] - b[0]); points.forEach((o, i) => o.position.copy(l[i][1])) }
  return { scene, soleil, dome, phare, ambiance, pleuvoir, A, R, regler, postes, filmer, attendre, monter, croiseur: rame(8), moi: rame(8, 1), trier(p) { eclairer(p); for (const [o, d] of petits) o.visible = o.position.distanceToSquared(p) < d * d } }
}
