// Matières dessinées à la volée : rien à télécharger, rien à créditer.
import * as T from 'three'
import { alea } from './logique.js'
const toile = (l, h, f, { repete = true, srgb = true } = {}) => {
  const c = document.createElement('canvas'); c.width = l; c.height = h; const g = c.getContext('2d'); f(g, l, h)
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace
  if (repete) t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8; return t
}
const grain = (g, l, h, n, teintes, tmin, tmax, r) => { for (let i = 0; i < n; i++) { g.fillStyle = teintes[r() * teintes.length | 0]; const s = tmin + r() * (tmax - tmin); g.save(); g.translate(r() * l, r() * h); g.rotate(r() * 3); g.fillRect(-s / 2, -s / 3, s, s * .7); g.restore() } }

export const ballast = () => toile(512, 256, (g, l, h) => { // 6,6 m de large, 2,4 m de long, 4 traverses
  const r = alea(4); g.fillStyle = '#77706a'; g.fillRect(0, 0, l, h)
  grain(g, l, h, 9000, ['#8d857d', '#6b645e', '#9a9188', '#57514c', '#7f766c', '#a39a90', '#665a50'], 3, 8, r)
  const w = 2.45 / 6.6 * l, x = (l - w) / 2
  for (let i = 0; i < 4; i++) { const y = i * h / 4 + 18; g.fillStyle = '#3b3632'; g.fillRect(x - 3, y - 3, w + 6, 33); g.fillStyle = '#a7a095'; g.fillRect(x, y, w, 26); g.fillStyle = '#bab3a8'; g.fillRect(x, y, w, 5); g.fillStyle = '#5d4a3c'; for (const o of [-.7525, .7525]) g.fillRect(l / 2 + o / 6.6 * l - 13, y + 1, 26, 24) }
  g.globalAlpha = .28; g.fillStyle = '#5a3d28'; for (const o of [-.7525, .7525]) g.fillRect(l / 2 + o / 6.6 * l - 22, 0, 44, h); g.globalAlpha = 1
  grain(g, l, h, 700, ['#8d857d', '#6b645e', '#9a9188'], 3, 6, r)
})
export const bruit = () => toile(256, 256, (g, l, h) => { const r = alea(9); g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, l, h); grain(g, l, h, 9000, ['#ffffff', '#8f8f8f', '#d8d8d8', '#a5a5a5', '#ececec'], 1.5, 5, r) }, { srgb: false })
export const beton = () => toile(256, 256, (g, l, h) => { const r = alea(12); g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, l, h); grain(g, l, h, 7000, ['#dcdcdc', '#c4c4c4', '#d6d6d6', '#cacaca'], 1, 3, r); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 0, l, 2) })
export const feuillage = () => toile(256, 256, (g, l) => { // une touffe : beaucoup de petites feuilles, bord irrégulier
  const r = alea(21), c = l / 2
  for (let i = 0; i < 2600; i++) { const a = r() * 6.283, bord = .62 + .3 * Math.sin(a * 5 + 1) * Math.sin(a * 3) + r() * .16, d = Math.sqrt(r()) * c * bord, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, k = .5 + .5 * r(), s = 2.5 + r() * 4.5; g.fillStyle = `rgb(${142 * k | 0},${158 * k | 0},${90 * k | 0})`; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.beginPath(); g.ellipse(0, 0, s, s * .5, 0, 0, 6.29); g.fill(); g.restore() }
}, { repete: false })
function facade(g, l, h, maison) { // 2 travées x 2 étages, murs clairs teintés ensuite par bâtiment
  const r = alea(maison ? 5 : 6); g.fillStyle = '#e9e6df'; g.fillRect(0, 0, l, h); grain(g, l, h, 5000, ['#f3f0ea', '#ddd9d0', '#e4e0d8', '#d3cec4'], 1, maison ? 7 : 3, r)
  const L = l / 2, H = h / 2
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const w = maison ? L * .34 : L * .5, hh = H * (maison ? .5 : .52), x = i * L + (L - w) / 2, y = j * H + H * .2
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x - 5, y - 3, w + 10, hh + 11); g.fillStyle = '#f6f4ef'; g.fillRect(x - 4, y - 4, w + 8, hh + 8)
    const d = g.createLinearGradient(0, y, 0, y + hh); d.addColorStop(0, '#8598a6'); d.addColorStop(.5, '#3f4b55'); d.addColorStop(1, '#2a3239'); g.fillStyle = d; g.fillRect(x, y, w, hh)
    if ((i + j) % 2) { g.fillStyle = 'rgba(232,226,212,.75)'; g.fillRect(x, y, w * .32, hh) } else if (!maison) { g.fillStyle = '#d5d2ca'; g.fillRect(x, y, w, hh * .38) }
    g.fillStyle = '#f6f4ef'; g.fillRect(x + w / 2 - 1.5, y, 3, hh)
    if (maison) { g.fillStyle = '#b9bdb6'; for (const k of [x - w * .56 - 4, x + w + 4]) { g.fillRect(k, y - 1, w * .54, hh + 2); g.fillStyle = 'rgba(0,0,0,.1)'; for (let q = 4; q < hh; q += 6) g.fillRect(k, y + q, w * .54, 1.5); g.fillStyle = '#b9bdb6' } } else { g.fillStyle = '#9a9c9c'; g.fillRect(x - 10, y + hh * .72, w + 20, hh * .4); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 10, y + hh * .72, w + 20, 3) }
  }
  if (!maison) { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(0, 0, l, 3); g.fillRect(0, H, l, 3) }
}
export const murMaison = () => toile(512, 512, (g, l, h) => facade(g, l, h, true))
export const murImmeuble = () => toile(512, 512, (g, l, h) => facade(g, l, h, false))
export const tuiles = () => toile(256, 256, (g, l, h) => { const r = alea(8); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const k = 190 + r() * 60 | 0; g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(x * 16 + (y % 2) * 8 - 8, y * 16, 16, 16); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x * 16 + (y % 2) * 8 - 8, y * 16 + 13, 16, 3) } })
export const ciel = () => toile(1024, 512, (g, l, h) => {
  const d = g.createLinearGradient(0, 0, 0, h / 2); d.addColorStop(0, '#3f78b8'); d.addColorStop(.55, '#83aed6'); d.addColorStop(1, '#d3dfe6'); g.fillStyle = d; g.fillRect(0, 0, l, h); g.fillStyle = '#c9d5da'; g.fillRect(0, h / 2, l, h / 2)
  const r = alea(33); for (let i = 0; i < 46; i++) { const x = r() * l, y = 95 + r() * 130, w = 30 + r() * 90; for (let k = 0; k < 16; k++) { const px = x + (r() - .5) * w * 1.6, py = y + (r() - .6) * w * .18, R = w * (.1 + r() * .2); for (const o of [-l, 0, l]) { const q = g.createRadialGradient(px + o, py, 0, px + o, py, R); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(px + o - R, py - R, 2 * R, 2 * R) } } }
})
export const gens = () => toile(512, 256, (g) => { // 4 silhouettes
  const r = alea(14), manteaux = ['#2f3b4d', '#7a3b34', '#59624f', '#b09a78'], bas = ['#1f232b', '#36404f', '#2b2826', '#3d4a63'], peaux = ['#c99a78', '#8a5a3c', '#e0b594', '#6b4630'], cheveux = ['#241a14', '#15110f', '#6a4a2e', '#1b1715']
  for (let i = 0; i < 4; i++) {
    const x = i * 128 + 64; g.fillStyle = bas[i]; g.fillRect(x - 17, 150, 14, 92); g.fillRect(x + 3, 150, 14, 92); g.fillStyle = '#15151a'; g.fillRect(x - 20, 240, 18, 10); g.fillRect(x + 2, 240, 18, 10)
    g.fillStyle = manteaux[i]; g.beginPath(); g.roundRect(x - 27, 62, 54, 100 + i * 6, 14); g.fill(); g.beginPath(); g.roundRect(x - 37, 68, 14, 82, 7); g.roundRect(x + 23, 68, 14, 82, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 1, 66, 2, 92)
    g.fillStyle = peaux[i]; g.beginPath(); g.ellipse(x, 38, 14, 17, 0, 0, 6.3); g.fill(); g.fillRect(x - 6, 50, 12, 14); g.fillStyle = cheveux[i]; g.beginPath(); g.ellipse(x, 30, 16, 13, 0, Math.PI, 0); g.fill(); if (i % 2) g.fillRect(x - 16, 28, 5, 28)
    if (r() > .4) { g.fillStyle = '#4b3a2c'; g.fillRect(x + 25, 128, 20, 28) }
  }
}, { repete: false })
export const flancTrain = (ouvert = false) => toile(1024, 160, (g, l, h) => { // une voiture de MI 79 rénovée, d'après photos : pavillon blanc, bandeau sombre, bas gris, vantaux magenta et turquoise
  g.fillStyle = '#eceded'; g.fillRect(0, 0, l, h); g.fillStyle = '#3d4046'; g.fillRect(0, 30, l, 64); g.fillStyle = '#8f9298'; g.fillRect(0, 94, l, 50); g.fillStyle = '#d9dbdc'; g.fillRect(0, 92, l, 3); g.fillStyle = '#44474c'; g.fillRect(0, 144, l, 16)
  const fen = (x, w) => { g.fillStyle = '#c4c7ca'; g.fillRect(x - 2, 36, w + 4, 50); g.fillStyle = '#161b20'; g.fillRect(x, 38, w, 46); g.fillStyle = '#c4c7ca'; g.fillRect(x, 54, w, 2) }
  for (const x of [30, 206, 270, 455, 519, 704, 768, 946]) fen(x, 48)
  for (const x of [109, 358, 607, 856]) { // porte de 62 px : deux vantaux
    const v = (a, c) => { g.fillStyle = c; g.fillRect(a, 6, 34, 138); g.fillStyle = '#1a1f25'; g.fillRect(a + 8, 36, 18, 52) }
    if (ouvert) { v(x - 38, '#b01f5b'); v(x + 66, '#17a398'); g.fillStyle = '#f4ecd2'; g.fillRect(x - 3, 20, 68, 124); g.fillStyle = '#8d97a0'; g.fillRect(x - 3, 130, 68, 14) } else { v(x - 3, '#b01f5b'); v(x + 31, '#17a398'); g.fillStyle = '#15181c'; g.fillRect(x + 30, 20, 2, 124) }
  }
}, { repete: false })
export const faceTrain = () => toile(256, 256, (g, l, h) => { // encadrement blanc, grand masque noir, girouette orange
  g.fillStyle = '#eceded'; g.fillRect(0, 0, l, h); g.fillStyle = '#17191c'; g.beginPath(); g.roundRect(24, 52, 208, 172, 14); g.fill()
  for (const x of [32, 131]) { const d = g.createLinearGradient(0, 60, 0, 150); d.addColorStop(0, '#5d7480'); d.addColorStop(1, '#27323a'); g.fillStyle = d; g.beginPath(); g.roundRect(x, 60, 93, 92, 8); g.fill() }
  g.fillStyle = '#ff9a2e'; g.font = '700 15px Arial'; g.textAlign = 'center'; g.fillText('RER B', 78, 78)
  for (const [x, c, r] of [[48, '#fff6dd', 12], [78, '#a3201c', 8], [178, '#a3201c', 8], [208, '#fff6dd', 12]]) { g.fillStyle = '#6f7478'; g.beginPath(); g.arc(x, 186, r + 3, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, 186, r, 0, 6.3); g.fill() }
  g.fillStyle = '#e9ebec'; g.beginPath(); g.arc(128, 186, 9, 0, 6.3); g.fill(); g.fillStyle = '#2c3035'; g.fillRect(0, 236, l, 20)
}, { repete: false })
export const panto = t => toile(256, 256, g => { // losange bleu, traits blancs : annonce, début, fin
  g.save(); g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-84, -84, 168, 168); g.fillStyle = '#1f5fbe'; g.fillRect(-76, -76, 152, 152); g.restore(); g.fillStyle = '#fff'
  if (t === 'PA') { g.fillRect(58, 98, 74, 22); g.fillRect(124, 136, 74, 22) } else if (t === 'PE') g.fillRect(62, 116, 132, 24); else g.fillRect(116, 62, 24, 132)
}, { repete: false })
export const panneau = (txt, { l = 256, h = 256, fond = '#fff', encre = '#111', bord = '#111', losange = false, taille = 130 } = {}) => toile(l, h, g => {
  g.clearRect(0, 0, l, h); g.save(); if (losange) { g.translate(l / 2, h / 2); g.rotate(Math.PI / 4); const s = l * .66; g.fillStyle = bord; g.fillRect(-s / 2, -s / 2, s, s); g.fillStyle = fond; g.fillRect(-s / 2 + 9, -s / 2 + 9, s - 18, s - 18) } else { g.fillStyle = bord; g.fillRect(0, 0, l, h); g.fillStyle = fond; g.fillRect(9, 9, l - 18, h - 18) } g.restore()
  g.fillStyle = encre; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${taille}px "Helvetica Neue",Arial,sans-serif`; g.fillText(txt, l / 2, h / 2 + taille * .05, l * .9)
}, { repete: false })

// ---- gares
export const carreaux = () => toile(128, 128, (g, l, h) => { g.fillStyle = '#b9b8b0'; g.fillRect(0, 0, l, h); const r = alea(4); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = 236 + r() * 16 | 0; g.fillStyle = `rgb(${k},${k},${k - 5})`; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14) } })
export const facadeGare = () => toile(768, 512, (g, l, h) => { // trois travées, deux niveaux
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, l, h); grain(g, l, h, 5000, ['#f4f4f4', '#ececec'], 2, 6, alea(6))
  for (let i = 0; i < 3; i++) { const x = i * 256 + 128
    g.fillStyle = '#fffaf0'; g.fillRect(x - 46, 62, 92, 150); g.fillStyle = '#39444e'; g.fillRect(x - 34, 74, 68, 128); g.fillStyle = '#f7f5ee'; g.fillRect(x - 2, 74, 4, 128); g.fillRect(x - 34, 118, 68, 4); g.fillStyle = '#4a6da8'; g.fillRect(x - 82, 70, 34, 136); g.fillRect(x + 48, 70, 34, 136)
    g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(x - 56, 292, 112, 220, [50, 50, 0, 0]); g.fill(); g.fillStyle = '#33404c'; g.beginPath(); g.roundRect(x - 42, 306, 84, 206, [40, 40, 0, 0]); g.fill(); g.fillStyle = '#4a6da8'; g.fillRect(x - 42, 420, 84, 92); g.fillRect(x - 3, 306, 6, 206); g.fillRect(x - 42, 356, 84, 5) }
})
export const vitres = () => toile(256, 256, (g, l, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, l, h); g.fillStyle = '#e8d9ae'; g.fillRect(0, 160, l, 80); g.fillStyle = '#6f8792'; g.fillRect(10, 40, 236, 108); g.fillStyle = '#9fb3ba'; g.fillRect(10, 40, 236, 34); g.fillStyle = '#e9ebe8'; for (const x of [84, 166]) g.fillRect(x, 40, 7, 108) })
export const treillis = () => toile(128, 128, (g, l, h) => { g.clearRect(0, 0, l, h); g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.beginPath(); for (const [a, b, c, d] of [[0, 0, 128, 128], [128, 0, 0, 128], [0, 4, 128, 4], [0, 124, 128, 124], [64, 0, 64, 128]]) { g.moveTo(a, b); g.lineTo(c, d) } g.stroke() })
export const lambrequin = () => toile(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#f4f4ef'; g.fillRect(0, 0, 64, 34); g.beginPath(); g.moveTo(0, 34); g.lineTo(32, 62); g.lineTo(64, 34); g.fill(); g.fillStyle = '#c9ccc8'; g.fillRect(0, 0, 64, 5) })
export const horloge = () => toile(256, 256, g => { g.fillStyle = '#d8c9a8'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#efe9da'; g.beginPath(); g.arc(128, 128, 112, 0, 6.3); g.fill(); g.strokeStyle = '#2b2d30'; g.lineWidth = 9; g.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86); g.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102); g.stroke() } g.lineWidth = 12; g.beginPath(); g.moveTo(90, 106); g.lineTo(128, 128); g.lineTo(160, 60); g.stroke() }, { repete: false })
export const ecranInfo = () => toile(256, 144, g => { g.fillStyle = '#0d1a33'; g.fillRect(0, 0, 256, 144); g.fillStyle = '#3f7fd0'; g.fillRect(0, 0, 256, 26); g.fillStyle = '#fff'; g.font = '700 17px Arial'; g.fillText('Prochains trains', 10, 19); ['Robinson', 'Saint-Rémy', 'Aéroport CDG'].forEach((n, i) => { g.fillStyle = '#fff'; g.font = '600 18px Arial'; g.fillText(n, 10, 56 + i * 34); g.fillStyle = '#ffd24a'; g.fillText([4, 9, 13][i] + ' min', 188, 56 + i * 34) }) }, { repete: false })
export const borne = () => toile(64, 256, g => { g.fillStyle = '#20407c'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#e9edf2'; g.fillRect(8, 20, 48, 40); g.fillStyle = '#f0b429'; g.beginPath(); g.arc(32, 108, 17, 0, 6.3); g.fill(); g.fillStyle = '#c8322b'; g.beginPath(); g.arc(32, 158, 11, 0, 6.3); g.fill() }, { repete: false })
export const fresque = () => toile(1024, 136, (g, l, h) => { const r = alea(21); g.fillStyle = '#2b3f86'; g.fillRect(0, 0, l, h); for (let i = 0; i < 60; i++) { g.fillStyle = ['#3f62c4', '#e8743b', '#f2b45a', '#7a4fb0', '#58b7c9', '#1c2a5c', '#e5e2ee'][r() * 7 | 0]; const x = r() * l, y = r() * h; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 60 + r() * 90, y - 90, x + 120, y + 100 * r(), x + 40 + r() * 170, y + 40); g.bezierCurveTo(x + 60, y + 70, x + 20, y + 40, x, y); g.fill() } }, { repete: false })

// ---- nuit : ce qui reste allumé (le reste est noir)
export const fenetresNuit = maison => toile(512, 512, (g, l) => { g.fillStyle = '#000'; g.fillRect(0, 0, l, l); const w = 256 * (maison ? .34 : .5), hh = 256 * (maison ? .5 : .52); for (const [i, j, c] of maison ? [[1, 0, '#ffc873']] : [[0, 0, '#ffcf86'], [1, 1, '#ffe2ae']]) { g.fillStyle = c; g.fillRect(i * 256 + (256 - w) / 2, j * 256 + 51, w, hh) } })
export const trainNuit = () => toile(1024, 160, (g, l, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, l, h); g.fillStyle = '#ffeec4'; for (const x of [30, 206, 270, 455, 519, 704, 768, 946]) { g.fillRect(x, 38, 48, 16); g.fillRect(x, 56, 48, 28) } for (const x of [109, 358, 607, 856]) { g.fillRect(x + 5, 36, 18, 52); g.fillRect(x + 39, 36, 18, 52) } }, { repete: false })
