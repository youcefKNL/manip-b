import * as T from 'three'
import D from './monde.json'
import relief from './relief.gz'
import ortho from './ortho.jpg'
import { Mission, CRANS, NEUTRE } from './logique.js'
import { creerMonde } from './monde.js'
import { Son } from './son.js'
import { pilote } from './pilote.js'

const $ = i => document.getElementById(i), jeu = $('jeu'), son = new Son(), PAS = 1 / 60, calme = matchMedia('(prefers-reduced-motion:reduce)').matches
let m = null, monde, sens = 'aller', mode = 'app', temps = 'jour', auto = location.hash.includes('auto'), graine = 1, qualite = 2, fov0 = 60, regard = 0, monteur = '', croise = null
const ecran = e => { jeu.dataset.ecran = e; $('vue').inert = $('pupitre').inert = e !== 'jeu' }
const rendu = new T.WebGLRenderer({ canvas: $('toile'), antialias: true, powerPreference: 'high-performance' })
rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.02; rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap
const cam = new T.PerspectiveCamera(60, 1, .3, 1200), DIR_SOLEIL = new T.Vector3(-.5, .72, .48).normalize()
function taille() { const r = $('vue').getBoundingClientRect(); rendu.setPixelRatio(Math.min(devicePixelRatio, [1, 1.4, 2][qualite])); rendu.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; fov0 = cam.fov = cam.aspect < 1 ? 70 : 52; cam.updateProjectionMatrix() }
new ResizeObserver(taille).observe($('vue'))

// ---- cadran et manipulateur
const VMAX = 100, ang = v => -130 + 260 * Math.min(v, VMAX) / VMAX, pt = (v, r) => { const a = (ang(v) - 90) * Math.PI / 180; return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r].map(x => x.toFixed(1)) }
{ let h = ''; for (let v = 0; v <= VMAX; v += 5) { const g = v % 10 === 0, [a, b] = pt(v, 86), [c, d] = pt(v, g ? 74 : 79); h += `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"${g ? ' class="gr"' : ''}/>`; if (v % 20 === 0) { const [x, y] = pt(v, 61); h += `<text x="${x}" y="${y}">${v}</text>` } } $('grad').innerHTML = h }
const yCran = c => 9 + (10 - c) * 8.2
$('rail').innerHTML = CRANS.map((n, i) => `<span style="top:${yCran(i)}%">${n}</span>`).join('')
function regler(c) { if (!m || jeu.dataset.ecran !== 'jeu') return; m.regler(c) }
{ const z = $('manip'); let pris = false; const lire = e => { const r = z.getBoundingClientRect(); regler(Math.round(10 - ((e.clientY - r.top) / r.height * 100 - 9) / 8.2)) }
  z.onpointerdown = e => { pris = true; z.setPointerCapture(e.pointerId); lire(e) }; z.onpointermove = e => pris && lire(e); z.onpointerup = z.onpointercancel = () => { pris = false } }
$('pg').onclick = () => m?.ouvrir('G'); $('pd').onclick = () => m?.ouvrir('D'); $('pf').onclick = () => m?.fermer(); $('klaxon').onclick = () => son.avertisseur()
addEventListener('keydown', e => {
  if (e.key === 'p' || e.key === 'Escape') { if (jeu.dataset.ecran === 'jeu') pause(); else if (jeu.dataset.ecran === 'pause') reprendre(); return }
  if (jeu.dataset.ecran !== 'jeu') return
  const f = { ArrowUp: () => regler(m.cran + 1), ArrowDown: () => regler(m.cran - 1), ' ': () => regler(0), g: () => m.ouvrir('G'), d: () => m.ouvrir('D'), f: () => m.fermer(), k: () => son.avertisseur() }[e.key.length === 1 ? e.key.toLowerCase() : e.key]
  if (f) { e.preventDefault(); f() }
})

// ---- messages et affichage
let tMsg; const dire = (t, g = 'info', d = 3200) => { const e = $('message'); e.textContent = t; e.className = 'vu ' + g; clearTimeout(tMsg); tMsg = setTimeout(() => { e.className = g }, d) }
const PANTO = { PA: 'Annonce : pantographes à abaisser', PE: 'Pantographes abaissés : début', PF: 'Pantographes abaissés : fin' }
const NOMS = { VL: 'Voie libre', A: 'Avertissement', S: 'Signal fermé' }, ms = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
const xs = s => { const a = m.arrets[0].s, b = m.arrets.at(-1).s; return Math.max(0, Math.min(1000, (s - a) / (b - a) * 1000)) }
function plan() {
  $('plan').innerHTML = `<line x1="0" x2="1000" y1="20" y2="20" stroke="#6b747d" stroke-width="4" vector-effect="non-scaling-stroke"/><line id="fait" x1="0" x2="0" y1="20" y2="20" stroke="#6aa6e0" stroke-width="4" vector-effect="non-scaling-stroke"/>` + m.arrets.map(a => `<line x1="${xs(a.s)}" x2="${xs(a.s) + .01}" y1="20" y2="20" stroke="#fff" stroke-width="11" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')
  const court = innerWidth < 520; $('gares').innerHTML = m.arrets.map(a => `<span style="left:${xs(a.s) / 10}%">${court ? { 'Bourg-la-Reine': 'Bg-la-Reine', 'Fontenay-aux-Roses': 'Fontenay' }[a.nom] || a.nom : a.nom}</span>`).join('')
}
const ecrire = (e, t) => { if (e.textContent !== t) e.textContent = t }
let dernierHud = 0
function hud(t) {
  const v = m.v * 3.6; $('aig').style.transform = `rotate(${ang(v)}deg)`
  $('poignee').style.top = yCran(m.cran) + '%'; ecrire($('cran'), CRANS[m.cran]); $('poignee').className = m.cran > NEUTRE ? 't' : m.cran === 0 ? 'u' : ''
  if (t - dernierHud < 90) return; dernierHud = t
  ecrire($('kmh'), String(Math.round(v))); const L = m.limite; if ($('limite').dataset.v !== String(L)) { $('limite').dataset.v = L; ecrire($('limite'), `Limite ${L}`); const [a, b] = pt(L, 90), [c, d] = pt(VMAX, 90); $('arcLim').setAttribute('d', `M${a} ${b}A90 90 0 0 1 ${c} ${d}`) }
  $('cadran').classList.toggle('exces', v > L + 1); const app = mode === 'app'; $('cons').style.display = app && !m.aQuai ? '' : 'none'; if (app) $('cons').style.transform = `rotate(${ang(m.conseil())}deg)`
  $('fait').setAttribute('x2', xs(m.s)); [...$('gares').children].forEach((e, i) => e.classList.toggle('suiv', i === m.prochain))
  const h = m.horaires[m.prochain], r = Math.round(m.retard), fin = m.prochain === m.arrets.length - 1
  ecrire($('prochaine'), m.aQuai ? `${m.arret.nom}${fin ? '' : ` · dép. ${ms(h.dep)}`}` : `${m.arret.nom} · ${ms(h.arr)}`)
  ecrire($('heure'), `${ms(m.t)}${!m.aQuai || r > 0 ? (r > 5 ? `  +${r} s` : '') : `  dans ${-r} s`}`)
  $('manip').setAttribute('aria-valuenow', m.cran); $('manip').setAttribute('aria-valuetext', CRANS[m.cran])
  const attente = m.aQuai && !m.servi && m.portes === 'fermees' && app; for (const [i, c] of [['pg', 'G'], ['pd', 'D']]) { $(i).classList.toggle('pret', attente && m.quai?.cote === c); $(i).classList.toggle('actif', m.portes !== 'fermees' && m.quai?.cote === c) }
  $('pf').classList.toggle('pret', m.portes === 'ouvertes' && m.t > h.dep - 6)
  $('reperes').innerHTML = !app || regard > .2 ? '' : `<li class="pk">PK ${m.pk.toFixed(2).replace('.', ',')}</li>` + m.reperes().slice(0, 4).map(x => `<li><i class="${x.k === 'signal' ? x.etat : x.k}"></i><b>${x.d < 100 ? Math.max(0, Math.round(x.d)) : Math.round(x.d / 10) * 10} m</b>${x.k === 'signal' ? `${NOMS[x.etat]}${x.ref ? ' ' + x.ref : ''}${x.vr ? ', visibilité réduite' : ''}` : x.k === 'panto' ? PANTO[x.t] : x.k === 'vitesse' ? `Limite ${x.v}${x.baisse ? '' : ', après dégagement'}` : `Arrêt ${x.nom}`}</li>`).join('')
}
function evenements() {
  for (const e of m.evts.splice(0)) switch (e.type) {
    case 'cran': son.cran(); break
    case 'note': dire(e.texte, e.gravite, e.gravite === 'grave' ? 4500 : 3000); break
    case 'refus': dire(e.texte, 'attention'); son.refus(); break
    case 'ouverture': dire('Portes ouvertes'); son.note(660, .14); son.note(880, .2, .12, 'square', .16); break
    case 'fermeture': dire('Fermeture des portes', 'attention'); son.fermeture(); break
    case 'verrouillees': dire('Portes fermées. Départ quand le signal est ouvert.', 'bien'); son.note(990, .12); break
    case 'survitesse': son.alerte(); break
    case 'ouvertureSignal': son.note(1000, .1, .08); break
    case 'rearme': dire('Contrôle réarmé, tu peux repartir'); break
    case 'fin': setTimeout(bilan, m.fini.raison === 'arrive' ? 1800 : 2200)
  }
}

// ---- parties
const cle = () => `conduite-rer-b:${sens}:${mode}`, lireRecord = () => { try { return +localStorage.getItem(cle()) || 0 } catch { return 0 } }
function record() { const r = lireRecord(); $('record').textContent = r ? `Meilleure note sur ce trajet : ${r} / 100` : '' }
$('temps').onchange = e => { temps = e.target.value; monde?.ambiance(temps); rendu.toneMappingExposure = temps === 'nuit' ? 1.3 : 1.02 }
for (const f of ['sens', 'mode']) $(f).onchange = e => { if (f === 'sens') { sens = e.target.value; placerCamera(0, D[sens].arrets[0].s, 0) } else mode = e.target.value; record() }
function lancer() {
  son.demarrer(); son.pluie(temps === 'pluie'); graine = (Date.now() % 1e9) | 0; m = new Mission(D[sens], { graine }); croise = { s: 230, v: 0, i: 0, att: 0, d: 40 }
  monde.attendre(); regard = 0; monteur = ''; plan(); ecran('jeu'); $('limite').dataset.v = ''; reste = 0; son.pause(false)
  dire(`${m.arret.nom}. Ouvre les portes à ${m.quai.cote === 'G' ? 'gauche' : 'droite'}.`, 'info', 5000)
}
function pause() { if (jeu.dataset.ecran !== 'jeu' || m.fini) return; ecran('pause'); son.pause(true); $('reprendre').focus() }
function reprendre() { ecran('jeu'); son.pause(false) }
function accueil() { m = null; son.pause(true); ecran('accueil'); record(); placerCamera(0, D[sens].arrets[0].s, 0) }
function bilan() {
  if (!m) return; const b = m.bilan(), ok = m.fini.raison === 'arrive', av = lireRecord(); son.pause(true)
  $('bTitre').textContent = ok ? 'Arrivée à ' + m.arrets.at(-1).nom : 'Trajet interrompu'; $('bTexte').textContent = ok ? (b.total > av && av ? 'Nouvelle meilleure note.' : `Parcours en ${ms(m.t)}, prévu en ${ms(m.horaires.at(-1).arr)}.`) : m.fini.texte
  $('bNote').textContent = ok ? `${b.total} / 100` : ''; if (ok && b.total > av) try { localStorage.setItem(cle(), b.total) } catch { /* stockage refusé : la note n'est pas gardée */ }
  $('bDetail').innerHTML = !ok ? '' : [['Arrêts au repère', b.arret], ['Vitesse', b.vitesse], ['Signaux et portes', b.signaux], ['Confort', b.confort], ['Horaire', b.horaire]].map(([n, v]) => `<dt>${n}</dt><dd class="barre"><i style="width:${v}%"></i></dd><dd>${v}</dd>`).join('')
  $('bJournal').innerHTML = m.journal.map(j => `<li class="${j.gravite}"><time>${ms(j.t)}</time><span>${j.texte}</span></li>`).join('') || '<li><span>Rien à signaler.</span></li>'
  ecran('bilan'); $('bilan').scrollTop = 0; $('encore').focus({ preventScroll: true })
}
$('go').onclick = $('encore').onclick = lancer; $('pause').onclick = pause; $('reprendre').onclick = reprendre; $('quitter').onclick = $('retourAccueil').onclick = accueil
$('son').onclick = () => { const o = son.actif; son.couper(o); $('son').textContent = o ? 'Son coupé' : 'Son activé'; $('son').setAttribute('aria-pressed', String(!o)) }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

// ---- boucle
let nTri = 0
const P = new T.Vector3(), Q = new T.Vector3()
function placerCamera(t, s, v) {
  if (!monde) return
  const tr = sens === 'aller' ? monde.A : monde.R; tr.pos(s - .8, P); tr.pos(s + 24, Q); const h = 2.95, b = calme ? 0 : Math.min(1, v / 18)
  { const r = m && m.aQuai && m.portes !== 'fermees' && !m.fini && monde.postes[sens][m.prochain] ? 1 : 0; regard = calme ? r : regard + Math.max(-.03, Math.min(.03, r - regard)); if (regard && m && monde.postes[sens][m.prochain]) { const k = regard * regard * (3 - 2 * regard); Q.y += h - 1.05; Q.lerp(monde.postes[sens][m.prochain].c, k); Q.y -= h - 1.05; cam.fov = fov0 + ((cam.aspect < 1 ? 23 : 18) - fov0) * k } else cam.fov = fov0; cam.updateProjectionMatrix() }
  cam.position.set(P.x, P.y + h + Math.sin(t * 9.1) * .006 * b, P.z); Q.y += h - 1.05; cam.lookAt(Q); cam.rotateZ(Math.sin(t * 2.3) * .0022 * b)
  monde.phare.position.copy(cam.position); monde.phare.position.y -= 1; tr.pos(s + 60, monde.phare.target.position); monde.pleuvoir(cam, t, s, v)
  tr.pos(s + 45, P); monde.soleil.target.position.copy(P); monde.soleil.position.copy(P).addScaledVector(DIR_SOLEIL, 220); monde.dome.position.copy(cam.position); if (nTri++ % 15 === 0) monde.trier(cam.position)
}
function croiseur(dt) { // un train dessert la voie d'en face
  const o = croise, c = D[sens === 'aller' ? 'retour' : 'aller'], tr = sens === 'aller' ? monde.R : monde.A; if (!o) { monde.croiseur.g.visible = false; return }
  monde.croiseur.g.visible = true; o.d -= dt; if (o.d < 0 && o.s < c.long + 260) { const a = c.arrets.find(a => a.s > o.s + 1), d = a ? a.s - o.s : 999, vm = Math.min(15.5, Math.sqrt(2 * .6 * Math.max(0, d - .5))); o.v = o.v < vm ? Math.min(vm, o.v + .6 * dt) : vm; o.s += o.v * dt; if (a && d < 1.6) { o.s = a.s; o.v = 0; o.d = 28 } }
  monde.croiseur.poser(tr, o.s)
}
function serviceVoyageurs() { // sa propre rame, les voyageurs qui montent, puis les écrans ou le rétro
  monde.moi.poser(sens === 'aller' ? monde.A : monde.R, m.s); const o = m.portes === 'fermees' ? '' : m.quai?.cote || ''; if (o !== monteur) monde.moi.portes(monteur = o)
  if (m.portes === 'ouvertes' && m.prochain < m.arrets.length - 1) monde.monter(m.quai, m.arret.s, m.tPortes)
  if (Math.abs(m.arret.s - m.s) < 60) monde.filmer(rendu, sens, m.prochain, m.s)
}
let avant = 0, reste = 0, lent = 0, nImg = 0, dessine = true
function image(t) {
  requestAnimationFrame(image); const dt = Math.min(.1, (t - avant) / 1000); avant = t; if (!monde) return
  const joue = jeu.dataset.ecran === 'jeu' && m
  if (joue) {
    reste += dt; while (reste >= PAS) { if (auto) pilote(m); m.avancer(PAS); reste -= PAS } evenements(); croiseur(dt); serviceVoyageurs(); placerCamera(m.t, m.s, m.v); hud(t); son.maj(m.v, m.effort); m.signaux.forEach((_, i) => monde.regler(sens, i, m.etat(i)))
    nImg++; lent += dt; if (lent > 4) { const ips = nImg / lent; lent = nImg = 0; if (ips < 38 && qualite && !document.hidden) { qualite--; if (!qualite) { rendu.shadowMap.enabled = false; monde.soleil.castShadow = false; monde.scene.traverse(o => { if (o.material) for (const x of [o.material].flat()) x.needsUpdate = true }) } taille() } }
  } else if (jeu.dataset.ecran === 'pause' || jeu.dataset.ecran === 'bilan') return
  if (dessine) rendu.render(monde.scene, cam)
}
ecran('chargement')
monde = await creerMonde(D, relief, ortho, async n => { $('go').textContent = `Chargement : ${n}`; await new Promise(r => setTimeout(r)) }).catch(e => { $('go').textContent = "Le décor n'a pas pu être chargé"; throw e })
for (const [k, c] of [['aller', D.aller], ['retour', D.retour]]) c.sig.forEach((s, i) => monde.regler(k, i, s.etats.includes('VL') ? 'VL' : 'A'))
$('go').disabled = false; $('go').textContent = 'Prendre le service'; accueil(); requestAnimationFrame(image)
if (location.hash.includes('test')) window.__jeu = { get m() { return m }, rendu, cam, monde, D, set auto(v) { auto = v }, voir(s, k = sens) { sens = k; m = null; croise = null; ecran('jeu'); nTri = 0; placerCamera(0, s, 0); rendu.render(monde.scene, cam); return rendu.info.render }, rouler(sec) { for (let i = 0; i < sec * 60 && !m.fini; i++) { pilote(m); m.avancer(PAS) } nTri = 0; for (let i = 0; i < 8; i++) { serviceVoyageurs() } return [m.t, m.s, m.v * 3.6, m.portes, m.arret.nom] } }
