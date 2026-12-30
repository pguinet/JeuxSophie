// « Le Passager de Minuit » : boucle de jeu, missions, courses, poursuites et frayeurs.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ROUTES, CIRCUITS, LIEUX, TUNNEL, PAS, sol, hauteur, routeProche, itineraire, prochainVirage, dansTunnel, hasardFixe } from './geo.js';
import { ambiance, image, attente, toile } from './matieres.js';
import { creerTerrain, creerRoutes, creerTunnel, creerMer, creerVegetation } from './paysage.js';
import { creerVille, creerLieux } from './ville.js';
import { MODELES } from './catalogue.js';
import { creerVoiture } from './voiture.js';
import { Conduite, Rival, Poursuite, Obstacles } from './conduite.js';
import { creerNora } from './nora.js';
import { Retro } from './retro.js';
import { NUITS } from './histoire.js';
import { charger, sauver, nettoyerPrenom, gain, COULEURS } from './save.js';
import { Entrees } from './entrees.js';
import { $, ecrire, message, raconter, dialoguer, demander, dessinerCarte, ouvrirGarage } from './interface.js';
import * as son from './son.js';

const attendre = (s) => new Promise((r) => { setTimeout(r, s * 1000); });
const mel = (a, b, t) => a + (b - a) * t, borne = (a, b, v) => Math.max(a, Math.min(b, v));
const save = charger();

// ---------- Image ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.15, 5200);
scene.fog = new THREE.FogExp2('#a08f98', 0.001); scene.add(camera);
let finesse = Math.min(devicePixelRatio, 1.25), eclat = true, ombres = true;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.95);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
const retro = new Retro(renderer);
function redimensionner() {
    renderer.setPixelRatio(finesse); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(finesse); composer.setSize(innerWidth, innerHeight);
    bloom.setSize(innerWidth * finesse / 3, innerHeight * finesse / 3); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); retro.redimensionner(innerWidth, innerHeight);
}
addEventListener('resize', redimensionner); redimensionner();
function dessiner() { if (eclat) composer.render(); else renderer.render(scene, camera); retro.afficher(); }

const astre = new THREE.DirectionalLight('#ffb070', 2.6); astre.castShadow = true; astre.shadow.mapSize.set(1280, 1280); astre.shadow.bias = -0.0006; astre.shadow.normalBias = 0.06;
Object.assign(astre.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 320 }); astre.shadow.camera.updateProjectionMatrix(); scene.add(astre, astre.target);
const lampes = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ffb066', 0, 26, 1.6); scene.add(l); return l; });
const phare = new THREE.SpotLight('#fff0d8', 0, 130, 0.52, 0.75, 1.5); scene.add(phare, phare.target);
const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24, 0, Math.PI * 2, 0, Math.PI * 1152 / 2048).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false })); dome.renderOrder = 4; // en dernier : le ciel ne se calcule que là où on le voit
 scene.add(dome);
const CIELS = {
    soir: { nuit: 0, dome: '#ffffff', brume: '#a9939a', force: 0.0011, env: 0.75, astre: '#ffb070', puissance: 2.8, dir: [0.62, 0.3, -0.72], expo: 1.0 },
    nuit: { nuit: 1, dome: '#7f88a0', brume: '#121a2a', force: 0.0034, env: 0.34, astre: '#8fb0ff', puissance: 0.55, dir: [-0.55, 0.75, -0.4], expo: 1.12 },
};
const cieux = {}; let ciel = CIELS.soir;
function chargerCiels() {
    const l = new RGBELoader(attente), p = new THREE.PMREMGenerator(renderer);
    return Promise.all(Object.keys(CIELS).map(async (n) => { const t = await l.loadAsync(new URL(`../assets/ciel/${n}.hdr`, import.meta.url).href); t.mapping = THREE.EquirectangularReflectionMapping; cieux[n] = { env: p.fromEquirectangular(t).texture, fond: image(`ciel/${n}.webp`) }; t.dispose(); })).then(() => p.dispose());
}
function reglerCiel(nom, { pluie = 0, brume = 0 } = {}) {
    ciel = CIELS[nom]; jeu.pluie = pluie; jeu.brume = brume; scene.environment = cieux[nom].env; scene.environmentIntensity = ciel.env * (pluie ? 0.6 : 1); dome.material.map = cieux[nom].fond; dome.material.color.set(ciel.dome).multiplyScalar(pluie ? 0.28 : brume ? 0.45 : 1); dome.material.needsUpdate = true;
    ambiance.uNuit.value = ciel.nuit; ambiance.uPluie.value = pluie; scene.fog.color.set(brume ? '#232c39' : pluie ? '#0d131d' : ciel.brume); scene.background = scene.fog.color; scene.fog.density = brume ? 0.0105 : pluie ? 0.0052 : ciel.force; astre.color.set(ciel.astre); astre.intensity = ciel.puissance * (pluie || brume ? 0.35 : 1); astre.castShadow = !ciel.nuit && ombres; renderer.toneMappingExposure = ciel.expo;
    const u = decor.ville.g.userData; u.flaque.opacity = ciel.nuit * (pluie ? 0.22 : 0.34); u.halo.opacity = 0.06 + ciel.nuit * 0.8; u.halo.size = brume ? 9 : 5; u.verre.emissiveIntensity = ciel.nuit * 7; jeu.phares = !!ciel.nuit; decor.pluie.visible = !!pluie;
    bloom.strength = ciel.nuit ? 0.42 : 0.16; bloom.threshold = ciel.nuit ? 0.95 : 1.6;
    son.humeur(ciel.nuit ? { nappe: 0.55 } : { musique: 0.55 });
}

// ---------- Monde ----------
const decor = {}, obstaclesRonds = [], murs = []; let obstacles;
async function construire() {
    const ville = decor.ville = await creerVille(obstaclesRonds, murs); ville.finir(); decor.tunnel = creerTunnel(); decor.lieux = creerLieux(murs);
    const fixes = [ville.g, creerTerrain(), creerRoutes(), decor.tunnel.g, creerMer(), creerVegetation(obstaclesRonds), decor.lieux]; scene.add(...fixes); obstacles = new Obstacles(obstaclesRonds, murs);
    // Tout ce qui ne bouge pas n'a pas besoin de recalculer sa place à chaque image.
    for (const f of fixes) f.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); decor.lieux.userData.faisceau.matrixAutoUpdate = true;
    creerPieces(); creerPluie(); creerBalise(); creerFumee(); creerRuban();
}
function creerPieces() { // rangées de pièces sur les routes
    const h = hasardFixe(77), P = []; for (const r of ROUTES) for (let i = 14; i < r.pts.length - 8; i += 26 + Math.floor(h() * 14)) { const d = (h() - 0.5) * r.l * 1.1; for (let k = 0; k < 5; k++) { const p = r.pts[i + k]; P.push({ x: p.x - p.tz * d, z: p.z + p.tx * d, y: p.h + 0.85, pris: 0 }); } }
    const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 26).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffc531', metalness: 1, roughness: 0.22, emissive: '#c07a00', emissiveIntensity: 0.45 }), P.length); m.frustumCulled = false; scene.add(m); decor.pieces = { P, m };
}
function creerPluie() {
    const n = 1500, pos = new Float32Array(n * 6), bout = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random() * 44, y = Math.random() * 18, z = Math.random() * 44; pos.set([x, y, z, x, y, z], i * 6); bout[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('bout', new THREE.BufferAttribute(bout, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTemps: ambiance.uTemps, uV: { value: new THREE.Vector3() } }, vertexShader: 'attribute float bout; uniform float uTemps; uniform vec3 uV; varying float vA; void main() { vec3 c = cameraPosition, p = position; p.y -= uTemps * 24.; p = mod(p - c + 22., vec3(44., 18., 44.)) - vec3(22., 9., 22.) + c; p += bout * (vec3(.05, .55, .03) + uV * .022); vA = (1. - bout * .7) * .32; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(.7, .8, .95, vA); }' });
    decor.pluie = new THREE.LineSegments(g, m); decor.pluie.frustumCulled = false; decor.pluie.visible = false; scene.add(decor.pluie);
}
function creerBalise() { // colonne de lumière au point à atteindre
    const t = toile(8, 128, (c) => { const d = c.createLinearGradient(0, 0, 0, 128); d.addColorStop(0, '#000'); d.addColorStop(1, '#fff'); c.fillStyle = d; c.fillRect(0, 0, 8, 128); }), m = new THREE.MeshBasicMaterial({ map: t, color: '#35a7ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), geo = new THREE.CylinderGeometry(3.4, 3.4, 26, 32, 1, true).translate(0, 13, 0);
    decor.balises = Array.from({ length: 4 }, () => { const o = new THREE.Mesh(geo, m); o.visible = false; scene.add(o); return o; });
}
function creerFumee() { const t = toile(64, 64, (c) => { const d = c.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,.5)'); d.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = d; c.fillRect(0, 0, 64, 64); }); decor.fumee = Array.from({ length: 26 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: '#8f959d', transparent: true, opacity: 0, depthWrite: false })); o.visible = false; scene.add(o); return { o, vie: 0 }; }); decor.bouffee = 0; }
function creerRuban() { // ligne bleue du GPS
    const n = 44, g = new THREE.BufferGeometry(), index = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => Math.sin(Math.PI * Math.min(1, Math.floor(i / 2) / (n - 1) + 0.06))), 1)); for (let i = 0; i < n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(index);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, uniforms: { uTemps: ambiance.uTemps, uTeinte: { value: new THREE.Color(0.12, 0.6, 1.4) } }, vertexShader: 'attribute float alpha; varying float a; varying float s; void main() { a = alpha; s = float(gl_VertexID / 2); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float a, s; uniform float uTemps; uniform vec3 uTeinte; void main() { gl_FragColor = vec4(uTeinte, min(1., a * 1.6) * (.5 + .45 * smoothstep(.35, .75, fract(s * .34 - uTemps * 1.6)))); }' });
    decor.ruban = new THREE.Mesh(g, m); decor.ruban.frustumCulled = false; decor.ruban.visible = false; decor.ruban.renderOrder = 2; scene.add(decor.ruban);
}

// ---------- État ----------
const jeu = { etat: 'chargement', nuit: 0, etape: null, temps: 0, phares: false, vue: 0, camCap: 0, chemin: [], faits: 0, pluie: 0, brume: 0, libre: false, eclair: 0, piecesNuit: 0 };
const moi = new Conduite(MODELES.puce); let maVoiture; const poursuite = new Poursuite();
const noire = creerVoiture('fantome', { couleur: '#050506', jante: 'rayons', plaque: '13' }); noire.visible = false; scene.add(noire);
const nora = creerNora({ entiere: true }); nora.visible = false; scene.add(nora); // silhouette sur la route
const noraProche = creerNora(); noraProche.visible = false; camera.add(noraProche); // gros plan
const rideau = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ color: '#000', fog: false })); rideau.position.z = -1.5; rideau.visible = false; camera.add(rideau);
const entrees = new Entrees({
    camera: () => { if (jeu.etat === 'jeu') jeu.vue = 1 - jeu.vue; }, phares: () => { if (jeu.etat === 'jeu') { jeu.phares = !jeu.phares; son.clic(); } }, klaxon: () => { if (jeu.etat === 'jeu') son.klaxon(); },
    replacer: () => { if (jeu.etat === 'jeu') replacer(); }, agir: () => { if (jeu.etat === 'jeu') jeu.action?.(); }, pause: () => { if (jeu.etat === 'jeu') { arreter('pause'); $('pause').hidden = false; } },
});
$('reprendre').onclick = () => { $('pause').hidden = true; jouer(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && jeu.etat === 'jeu') { arreter('pause'); $('pause').hidden = false; } });
function jouer() { jeu.etat = 'jeu'; entrees.actif = true; entrees.t.clear(); document.body.classList.add('en-jeu'); }
function arreter(etat) { jeu.etat = etat; entrees.actif = false; }
function installerVoiture() {
    if (maVoiture) { scene.remove(maVoiture); maVoiture.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
    const r = save.voitures[save.actuelle]; maVoiture = creerVoiture(save.actuelle, { ...r, plaque: (save.prenom || 'MINUIT').toUpperCase() }); scene.add(maVoiture); moi.regler(MODELES[save.actuelle], r);
}
function placer(x, z, cap) { moi.placer(x, z, cap); jeu.camCap = cap; poursuite.trace.length = 0; poursuite.long = 0; }
function replacer() { const p = routeProche(moi.x, moi.z, 6); if (!p) return; const q = p.route.pts[p.i], sens = Math.sin(moi.cap) * q.tx + Math.cos(moi.cap) * q.tz < 0 ? -1 : 1; moi.placer(q.x - q.tz * 2.5 * sens, q.z + q.tx * 2.5 * sens, Math.atan2(q.tx * sens, q.tz * sens)); jeu.camCap = moi.cap; }
const dire = async (lignes) => { arreter('dialogue'); await dialoguer(lignes, save.prenom); };

// ---------- Frayeurs et événements ----------
const EVENEMENTS = {
    ciel: async (n) => { arreter('fondu'); $('noir').hidden = false; ecrire('recit', ''); ecrire('titre', ''); await attendre(0.5); reglerCiel(n); await attendre(0.4); $('noir').hidden = true; },
    nora: (n) => { retro.placer(n); retro.regard = 0; jeu.nora = n; }, voix: (n) => son.voix(n), bruit: (n) => son[n](), ecran: (oui) => { decor.lieux.userData.ecran.emissiveIntensity = oui ? 1.1 : 0; },
    noire: (retard) => { noire.visible = true; noire.userData.eclairer(0, 0); poursuite.lancer(retard); poursuite.retard = Math.max(poursuite.retard, 45); son.inquietude(); }, noireFin: () => { noire.visible = false; poursuite.actif = false; },
    screamer: () => grosPlan(1.5, 0.9), arret: () => { moi.v = 0; moi.lat = 0; const p = ROUTES[0].pts[Math.min(TUNNEL.b, Math.round((TUNNEL.a + TUNNEL.b) / 2) + 4)]; noire.visible = true; noire.position.set(p.x + p.tz * 2.4, p.h + 0.03, p.z - p.tx * 2.4); noire.rotation.set(0, Math.atan2(p.tx, p.tz), 0); replacer(); son.portiere(); },
    noraSort: async () => { retro.placer(0); jeu.nora = 0; son.portiere(); await attendre(0.7); nora.visible = true; const c = Math.sin(noire.rotation.y), s = Math.cos(noire.rotation.y); nora.position.set(noire.position.x + s * 1.35, noire.position.y + 1.6, noire.position.z - c * 1.35); nora.rotation.y = Math.atan2(moi.x - nora.position.x, moi.z - nora.position.z); await attendre(1.6); noire.userData.eclairer(1, 0); son.moteurNoir(); },
};
async function declencher(liste) { for (const [n, ...a] of liste ?? []) await EVENEMENTS[n](...a); }
/** Silence, une forme dans le noir, puis son visage tout près qui hurle. */
async function grosPlan(duree, attente_) {
    const avant = jeu.etat; arreter('horreur'); document.body.classList.add('horreur'); son.silence(attente_ + duree); const vis = retro.visible; retro.visible = false; noraProche.visible = rideau.visible = true;
    const L = new THREE.Vector3(), fog = scene.fog.density, sauv = [phare.intensity, astre.intensity, scene.environmentIntensity, ...lampes.map((l) => l.intensity)]; scene.fog.density = 0; phare.intensity = astre.intensity = 0; const t0 = performance.now(); let cri = false;
    await new Promise((fini) => {
        const f = () => {
            const t = (performance.now() - t0) / 1000 - attente_; if (t > duree) { fini(); return; }
            const k = Math.floor((t + 9) * 17), s = (q) => Math.sin(k * 12.9898 * q) * Math.cos(k * 4.1 * q); if (t >= 0 && !cri) { cri = true; son.hurler(); }
            const e = borne(0, 1, t / 0.1), a = borne(0, 1, 1 + t / Math.max(0.01, attente_)); noraProche.userData.poser(t < 0 ? 0 : borne(0, 1, t / 0.15) * (0.92 + 0.08 * s(3)), k);
            noraProche.position.set(s(1) * 0.012 * e, 0.012 + s(2) * 0.01 * e, mel(-0.85, -0.31, e)); noraProche.rotation.set(0.22 * (1 - e) + s(1.7) * 0.07 * e, s(2.3) * 0.1 * e, 0.24 * a * (1 - e) + s(0.7) * 0.13 * e);
            lampes.forEach((l, i) => { l.color.set(['#e8f0ff', '#8fb0ff', '#000000'][i]); l.position.copy(camera.localToWorld(L.set([0.16, -0.25, 0][i], [-0.2, 0.2, 0][i], [-0.05, -0.2, 0][i]))); l.intensity = [0.22, 0.1, 0][i] * (t < 0 ? 0.16 * a : 1); }); scene.environmentIntensity = 0.02; dessiner(); requestAnimationFrame(f);
        }; f();
    });
    noraProche.visible = rideau.visible = false; retro.visible = vis; scene.fog.density = fog; [phare.intensity, astre.intensity, scene.environmentIntensity] = sauv; lampes.forEach((l, i) => { l.color.set('#ffb066'); l.intensity = sauv[3 + i]; }); document.body.classList.remove('horreur'); son.humeur(ciel.nuit ? { nappe: 0.55 } : { musique: 0.55 }); jeu.etat = avant; entrees.actif = avant === 'jeu';
}

// ---------- Missions ----------
const NOMS = { garage: LIEUX.garage, phare: { x: 452, z: 588 }, port: { x: 110, z: 590 }, cinema: { x: -190, z: 5 }, tunnel: { x: -66, z: -391 } };
const but = () => jeu.cibles?.filter((c) => !c.fait) ?? [];
/** Attend que la joueuse arrive sur une cible (et ralentisse si `doux`). */
function atteindre(cibles, { rayon = 7, doux = true } = {}) { jeu.cibles = cibles.map((c) => ({ ...c, rayon, doux })); majChemin(); return new Promise((r) => { jeu.arrive = r; }); }
function majChemin() { const b = but().map((c) => [Math.hypot(c.x - moi.x, c.z - moi.z), c]).sort((a, c) => a[0] - c[0])[0]?.[1]; jeu.chemin = b ? itineraire(moi.x, moi.z, b.x, b.z) : []; jeu.proche = b; }
async function jouerNuit(i) {
    const n = NUITS[i]; $('virage').hidden = true; Object.assign(jeu, { nuit: i, libre: false, piecesNuit: 0, course: null, cibles: null, chemin: [], nora: 0, trace: null }); installerVoiture(); noire.visible = nora.visible = false; poursuite.actif = false; ambiance.uCourant.value = 1; decor.tunnel.lampe.emissiveIntensity = 5; EVENEMENTS.ecran(false); retro.placer(0);
    reglerCiel(n.ciel, n); placer(...n.depart); arreter('recit'); await raconter(n.intro, save.prenom, n.titre);
    for (const e of n.etapes) {
        jeu.etape = e; await declencher(e.evt); ecrire('but', e.but ?? ''); if (e.dire) { ecrire('but', ''); await dire(e.dire); }
        if (e.aller) { jouer(); await atteindre([NOMS[e.aller]]); son.valide(); }
        if (e.ramasser) { let k = 0; const total = e.ramasser.length; const reste = [...e.ramasser]; while (reste.length) { ecrire('but', `${e.but} (${k} / ${total})`); jouer(); const c = await atteindre(reste, { rayon: 5, doux: false }); reste.splice(reste.findIndex((q) => q.x === c.x && q.z === c.z), 1); son.valide(); moi.v *= 0.3; await dire(e.chacune[k++]); } }
        if (e.fuir) { jouer(); await atteindre([NOMS[e.fuir]], { rayon: 11, doux: false }); son.valide(); poursuite.actif = false; }
        if (e.tunnel) { jouer(); await tunnelSansFin(); }
        if (e.question) { arreter('question'); await demander(e.question, () => grosPlan(1.2, 0.35)); }
        if (e.course) { jouer(); await faireCourse(e.course, e); }
        jeu.cibles = null; jeu.chemin = [];
    }
    ecrire('but', ''); arreter('fin'); document.body.classList.remove('en-jeu'); save.pieces += 200; save.nuit = Math.max(save.nuit, i + 1); if (n.fin) save.voitures.fantome ??= { couleur: '#050506', jante: 'rayons', bande: null, aileron: false, moteur: 0, pneus: 0 }; sauver(save);
    if (n.fin) await raconter(n.fin, save.prenom); ecrire('entracte-titre', n.fin ? 'Fin' : 'Le jour se lève…'); ecrire('entracte-texte', n.fin ? 'Tu as gagné la voiture n° 13 ! Elle t’attend au garage. Et tu peux maintenant te balader et courir quand tu veux.' : `Tu as gagné 🪙 ${jeu.piecesNuit + 200} cette nuit. Ta partie est sauvegardée.`);
    ecrire('suite', n.fin ? 'Se balader dans Port-Sombre' : 'Nuit suivante'); $('entracte').hidden = false; $('suite').onclick = () => { $('entracte').hidden = true; if (n.fin) balade(); else jouerNuit(i + 1); }; menu();
}
/** Le tunnel recommence sans fin tant que les phares restent allumés. */
function tunnelSansFin() {
    const p = ROUTES[0].pts[TUNNEL.b + 6]; jeu.cibles = [{ x: p.x, z: p.z, rayon: 0 }]; jeu.boucle = 0; majChemin();
    return new Promise((r) => { jeu.sortieTunnel = r; });
}
function surveillerTunnel() {
    const p = routeProche(moi.x, moi.z, 1); if (!p || p.route !== ROUTES[0]) return; const pts = ROUTES[0].pts;
    if (jeu.boucle >= 2 && !jeu.phares) { // dans le noir : elle est debout au milieu de la route
        if (!nora.visible && p.i < TUNNEL.b - 16 && p.i > TUNNEL.a) { const q = pts[p.i + 13]; nora.visible = true; nora.position.set(q.x, q.h + 1.6, q.z); nora.rotation.y = Math.atan2(-q.tx, -q.tz); son.inquietude(); }
        if (nora.visible && Math.hypot(nora.position.x - moi.x, nora.position.z - moi.z) < 7) nora.visible = false;
    }
    if (p.i < TUNNEL.b - 5 || p.i > TUNNEL.b + 2) { if (p.i > TUNNEL.b + 2 && p.i < TUNNEL.b + 20 && jeu.boucle >= 2) finTunnel(); return; }
    if (jeu.boucle >= 2 && !jeu.phares) return;
    // On recolle la voiture (et la caméra) au même endroit, au début du tunnel.
    const saut = TUNNEL.b - TUNNEL.a - 12, a = pts[p.i], b = pts[p.i - saut], dc = Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz), dx = moi.x - a.x, dz = moi.z - a.z, c = Math.cos(dc), s = Math.sin(dc), rot = (x, z) => [x * c + z * s, z * c - x * s], [nx, nz] = rot(dx, dz);
    const cx = camera.position.x - moi.x, cz = camera.position.z - moi.z, cy = camera.position.y - moi.y, [ex, ez] = rot(cx, cz); moi.x = b.x + nx; moi.z = b.z + nz; moi.cap += dc; jeu.camCap += dc; moi.y = b.h + 0.03; camera.position.set(moi.x + ex, moi.y + cy, moi.z + ez); poursuite.trace.length = 0;
    jeu.boucle++;
    if (jeu.boucle === 1) { message('Bizarre… la sortie était juste là.', 4); jeu.gresille = 2.5; }
    if (jeu.boucle === 2) { decor.tunnel.lampe.emissiveIntensity = 0.25; ambiance.uCourant.value = 0.12; retro.placer(3); retro.regard = 1; son.voix('derriere3'); message('Une voix, tout contre ton oreille : « Éteins tes phares. » (touche F)', 7); }
    if (jeu.boucle > 2) { message('Le tunnel recommence… Éteins tes phares ! (touche F)', 5); if (jeu.boucle % 2) son.voix('derriere3'); }
}
function finTunnel() { nora.visible = false; jeu.phares = true; ambiance.uCourant.value = 1; decor.tunnel.lampe.emissiveIntensity = 5; retro.regard = 0; const f = jeu.sortieTunnel; jeu.sortieTunnel = null; f?.(); }

// ---------- Courses ----------
/** Portique d'arrivée à damier et panneaux fléchés dans les virages ; retirés à la fin de la course. */
function baliserCourse(c, arrivee) {
    const g = new THREE.Group(), p = c.pts[arrivee % c.pts.length], noir = new THREE.MeshStandardMaterial({ color: '#15181d', roughness: 0.5 });
    const damier = (x, w, h, n) => { const t = w / n; for (let a = 0; a < n; a++) for (let b = 0; b * t < h; b++) { x.fillStyle = (a + b) % 2 ? '#fff' : '#111'; x.fillRect(a * t, b * t, t, t); } };
    if (arrivee >= 0) {
        const portique = new THREE.Group(); portique.position.set(p.x, p.h, p.z); portique.rotation.y = Math.atan2(p.tx, p.tz); g.add(portique);
        for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7, 0.35), noir); m.position.set(s * 7.4, 3.5, 0); portique.add(m); }
        const t = toile(1024, 128, (x, w, h) => { damier(x, w, h, 32); x.fillStyle = '#c8232c'; x.fillRect(272, 0, 480, 128); x.fillStyle = '#fff'; x.font = 'italic bold 92px sans-serif'; x.textAlign = 'center'; x.fillText('ARRIVÉE', 512, 97); });
        const mat = new THREE.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.6 });
        for (const r of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 1.9), mat); b.position.set(0, 6.2, r ? -0.2 : 0.2); b.rotation.y = r; portique.add(b); }
        const sol_ = toile(512, 64, (x, w, h) => damier(x, w, h, 32)), ligne = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: sol_, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); ligne.position.y = 0.08; portique.add(ligne);
    }
    const fleche = toile(256, 128, (x) => { x.fillStyle = '#c8232c'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#fff'; x.lineWidth = 26; for (const k of [40, 120, 200]) { x.beginPath(); x.moveTo(k - 22, 14); x.lineTo(k + 26, 64); x.lineTo(k - 22, 114); x.stroke(); } });
    const mat = new THREE.MeshStandardMaterial({ map: fleche, emissive: '#fff', emissiveMap: fleche, emissiveIntensity: 0.6, roughness: 0.5, side: THREE.DoubleSide }), geo = new THREE.PlaneGeometry(2.6, 1.3), gauche = geo.clone(); { const u = gauche.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); }
    c.pts.forEach((q, i) => {
        const large = c.pts === ROUTES[0].pts; if (Math.abs(q.courbe) < (large ? 0.0085 : 0.02) || i % (large ? 7 : 3) || dansTunnel(ROUTES[0], c.pts === ROUTES[0].pts ? i : -1)) return;
        const s = Math.sign(q.courbe), o = -s * 7.2, m = new THREE.Mesh(s > 0 ? geo : gauche, mat), x = q.x - q.tz * o, z = q.z + q.tx * o; // à l'extérieur du virage, tourné vers ceux qui arrivent
        m.position.set(x, sol(x, z).h + 1.35, z); m.rotation.y = Math.atan2(-q.tx, -q.tz) + s * 0.35; g.add(m);
    });
    scene.add(g); return g;
}
/** Conseils pendant la course : virage qui arrive, freinage, mauvais sens, dernier tour. */
function guider(k) {
    const n = k.c.pts.length, i = ((k.i % n) + n) % n, vit = Math.abs(moi.v), t = prochainVirage(k.c.pts, i, Math.max(16, Math.round(vit * 0.85))), p = k.c.pts[i], sens = Math.sin(moi.cap) * p.tx + Math.cos(moi.cap) * p.tz;
    k.envers = sens < -0.4 && moi.v > 2 ? k.envers || jeu.temps : 0; const envers = k.envers && jeu.temps - k.envers > 0.7; const vite = t && vit > t.vitesse * 1.12 && t.dist < (vit * vit - t.vitesse * t.vitesse) / 30 + vit * 0.7;
    const v = $('virage'); v.hidden = !(t || envers); v.className = envers || vite ? 'alerte' : '';
    if (envers) { ecrire('virage-fleche', '↩'); ecrire('virage-texte', 'DEMI-TOUR ! Mauvais sens'); }
    else if (t) { ecrire('virage-fleche', (t.sens > 0 ? '➜' : '⬅').repeat(t.force === 3 ? 2 : 1)); ecrire('virage-texte', vite ? 'FREINE !' : `Virage à ${t.sens > 0 ? 'droite' : 'gauche'}${t.dist > 12 ? ` dans ${Math.round(t.dist / 10) * 10} m` : ''}`); }
    decor.ruban.material.uniforms.uTeinte.value.setRGB(...(vite ? [1.6, 0.12, 0.05] : t ? [1.6, 0.7, 0.03] : [0.05, 1.3, 0.25]));
    const tour = Math.floor(k.s / k.c.longueur) + 1; if (k.tours > 1 && tour === k.tours && !k.dernier) { k.dernier = true; message('🏁 Dernier tour !', 3); son.bip(true); }
    const devant = k.rivaux.map((q) => q.r.s - k.base - k.s).filter((e) => e > 0).sort((a, b) => a - b)[0]; ecrire('ecart', `${devant ? `La voiture devant : ${Math.round(devant)} m` : 'Tu es en tête !'} · Arrivée : ${Math.max(0, Math.round((k.total - k.s) / 10) * 10)} m`);
}
async function faireCourse(id, { duel = false, jusqua = null, reprise = false } = {}) {
    const c = CIRCUITS[id], n = c.pts.length, milieu = Math.round((TUNNEL.a + TUNNEL.b) / 2), depart = reprise ? milieu : id === 'boucle' ? 6 : 4, p0 = c.pts[depart], total = jusqua ? (milieu - depart) * PAS : reprise ? (n - milieu) * PAS + 40 : c.longueur * c.tours;
    if (!reprise) await atteindre([{ x: p0.x, z: p0.z }]);
    arreter('depart'); $('invite').hidden = true; const niveau = jeu.libre ? 0.93 : mel(0.86, 0.95, Math.min(1, jeu.nuit / 3)), noms = ['puce', 'mistral', 'cobalt', 'eclipse'];
    const rivaux = duel ? [{ r: new Rival(c, depart + 1, 2.4, { max: moi.max * 0.97, reprise: moi.reprise }), v: noire }] : [0, 1, 2].map((k) => ({ r: new Rival(c, depart + 2 + k * 2, k % 2 ? 2.4 : -2.4, { max: moi.max * niveau * (0.95 + k * 0.035), reprise: moi.reprise * 0.95, adresse: 0.85 + k * 0.12 }), v: creerVoiture(noms[(jeu.nuit + k + 1) % 4], { couleur: COULEURS[(k * 3 + jeu.nuit + 2) % COULEURS.length], jante: ['rayons', 'turbine', 'etoile'][k], plaque: ['LUNA', 'ZED', 'MAX'][k] }) }));
    if (duel) noire.visible = true; else rivaux.forEach((q) => { scene.add(q.v); q.v.userData.eclairer(ciel.nuit, 0); }); if (reprise) nora.visible = false;
    const cote = duel ? -2.4 : 2.4; placer(p0.x - p0.tz * cote, p0.z + p0.tx * cote, Math.atan2(p0.tx, p0.tz)); rivaux.forEach((q) => q.r.poser(1));
    const k = jeu.course = { id, c, total, rivaux, i: depart, base: depart * PAS, s: 0, t: 0, parti: false, fini: null, tours: c.tours, duel }; jeu.cibles = null; k.balises = baliserCourse(c, jusqua ? -1 : reprise ? 10 : depart); majCourse(); placerRivaux(); $('course').hidden = false; message(jusqua ? 'Suis la ligne verte jusqu’au tunnel !' : `Suis la ligne verte jusqu’à l’arche « ARRIVÉE »${c.tours > 1 && !reprise ? `. Il y a ${c.tours} tours !` : ' !'}`, 5); document.body.classList.add('en-jeu'); jeu.etat = 'depart';
    for (const x of ['3', '2', '1', 'GO !']) { ecrire('rebours', x); son.bip(x === 'GO !'); if (x !== 'GO !') await attendre(0.85); } k.parti = true; jouer(); setTimeout(() => ecrire('rebours', ''), 700);
    const place = await new Promise((r) => { k.fini = r; }); $('course').hidden = $('virage').hidden = true; jeu.course = null; jeu.chemin = []; decor.ruban.material.uniforms.uTeinte.value.setRGB(0.12, 0.6, 1.4); const balises = k.balises; setTimeout(() => { scene.remove(balises); balises.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }, 6000);
    if (!duel) { const g = gain(id, place); save.pieces += g; jeu.piecesNuit += g; const rec = save.records[id]; if (!rec || k.t < rec) save.records[id] = Math.round(k.t * 100) / 100; sauver(save); son.victoire(); message(`${place === 1 ? '🏆 Première place !' : `${place}e place !`}  + 🪙 ${g}`, 4.5); await attendre(3); rivaux.forEach((q) => { scene.remove(q.v); q.v.traverse((o) => { o.geometry?.dispose(); }); }); } else if (reprise) { son.victoire(); message(place === 1 ? '🏆 Première ! Elle klaxonne pour te féliciter.' : '🏆 Nora passe la ligne en premier. Trente-neuf ans après.', 5); await attendre(4); noire.visible = false; }
}
function majCourse() {
    const k = jeu.course, n = k.c.pts.length; let m = null, d = 1e9; for (let q = -6; q <= 14; q++) { const p = k.c.pts[(k.i + q + n) % n], e = (p.x - moi.x) ** 2 + (p.z - moi.z) ** 2; if (e < d) { d = e; m = q; } }
    if (d < 45 ** 2) k.i += m; k.s = k.i * PAS - k.base; jeu.chemin = Array.from({ length: 46 }, (_, q) => k.c.pts[(k.i + q + n) % n]);
    k.place = 1 + k.rivaux.filter((q) => q.r.s - k.base > k.s).length; ecrire('place', k.duel ? '' : `${k.place}${k.place === 1 ? 're' : 'e'}`); ecrire('tour', k.tours > 1 ? `Tour ${Math.min(k.tours, Math.floor(k.s / k.c.longueur) + 1)} / ${k.tours}` : `${Math.round(borne(0, 1, k.s / k.total) * 100)} %`); ecrire('chrono', `${Math.floor(k.t / 60)}:${(k.t % 60).toFixed(1).padStart(4, '0')}`);
    if (k.parti) guider(k);
    if (k.s >= k.total && k.fini) { const f = k.fini; k.fini = null; f(k.place); }
}
function placerRivaux() { for (const { r, v } of jeu.course.rivaux) { v.position.set(r.x, r.y, r.z); v.rotation.set(r.tangage, r.cap, 0, 'YXZ'); tournerRoues(v, r.v, 0); } }

// ---------- Garage et balade ----------
async function entrerGarage() {
    if (jeu.course || jeu.etape?.fuir) return; arreter('garage'); document.body.classList.remove('en-jeu'); const x = LIEUX.garage.x, z = LIEUX.garage.z + 13; let cour; jeu.garage = { x, z, angle: 0.7 }; maVoiture.visible = false; retro.visible = false;
    await ouvrirGarage(save, (id, look) => { if (cour) { scene.remove(cour); cour.traverse((o) => o.geometry?.dispose()); } cour = creerVoiture(id, { ...look, plaque: (save.prenom || 'MINUIT').toUpperCase() }); cour.position.set(x, 4.17, z); cour.userData.eclairer(0.4, 0); scene.add(cour); });
    scene.remove(cour); jeu.garage = null; retro.visible = true; installerVoiture(); placer(x + 2, LIEUX.garage.z - 7.6, Math.PI / 2); jouer();
}
function balade(nom = 'nuit') { Object.assign(jeu, { libre: true, nuit: 3, etape: null, course: null, cibles: null, nora: 0 }); installerVoiture(); noire.visible = nora.visible = false; poursuite.actif = false; retro.placer(0); ambiance.uCourant.value = 1; decor.tunnel.lampe.emissiveIntensity = 5; reglerCiel(nom); placer(-140, 433, 1.57); ecrire('but', 'Balade : les points orange de la carte sont des départs de course'); jouer(); }
const DEPARTS = Object.entries(CIRCUITS).map(([id, c]) => ({ id, nom: c.nom, x: c.pts[id === 'boucle' ? 6 : 4].x, z: c.pts[id === 'boucle' ? 6 : 4].z }));
function invites() { // ce que fait la touche E à cet endroit
    let t = null; jeu.action = null; const pres = (q, r) => Math.hypot(q.x - moi.x, q.z - moi.z) < r && Math.abs(moi.v) < 9;
    if (!jeu.course && !jeu.etape?.fuir && !jeu.sortieTunnel && pres(LIEUX.garage, 15)) { t = 'E : entrer au garage'; jeu.action = entrerGarage; }
    else if (jeu.libre && !jeu.course) for (const d of DEPARTS) if (pres(d, 9)) { t = `E : courir « ${d.nom} »`; jeu.action = async () => { jeu.action = null; await faireCourse(d.id); jouer(); }; }
    $('invite').hidden = !t; if (t) ecrire('invite', t);
}

// ---------- Boucle ----------
const horloge = new THREE.Clock(), v3 = new THREE.Vector3(), mat4 = new THREE.Matrix4(); let images = 0, cumul = 0, n = 0, dernierSuivi = 0;
/** Allège l'image tant que ce n'est pas fluide : finesse, puis halos, puis ombres. */
function fluidifier(ms) { if (ms > 200) return; cumul += ms; if (++images < 50) return; const m = cumul / images; images = cumul = 0; if (m < 21) return; if (finesse > 0.86) finesse *= 0.87; else if (eclat) eclat = false; else if (finesse > 0.6) finesse *= 0.87; else if (ombres && m > 28) ombres = astre.castShadow = false; else return; redimensionner(); }
function tournerRoues(v, vitesse, dir, dt = 1 / 60) { for (const r of v.userData.roues) { r.axe.rotation.x += vitesse * dt / v.userData.def.r; if (r.avant) r.pivot.rotation.y = -dir; } }
function ramasserPieces(dt) {
    const { P, m } = decor.pieces, t = jeu.temps * 2.6, c = Math.cos(t), s = Math.sin(t); if (n % 2) return;
    P.forEach((p, i) => { if (p.pris > 0) p.pris -= dt * 2; const d = (p.x - moi.x) ** 2 + (p.z - moi.z) ** 2; if (p.pris <= 0 && d < 5 && jeu.etat === 'jeu') { p.pris = 90; save.pieces += 5; jeu.piecesNuit += 5; son.piece(); } const k = p.pris > 0 || d > 62500 ? 0 : 1; mat4.set(c * k, 0, s * k, p.x, 0, k, 0, p.y, -s * k, 0, c * k, p.z, 0, 0, 0, 1); m.setMatrixAt(i, mat4); }); m.instanceMatrix.needsUpdate = true;
}
function suivreCamera(dt) {
    if (jeu.garage) { const g = jeu.garage; g.angle += dt * 0.25; camera.position.set(g.x + Math.sin(g.angle) * 5.6 + 1.2, 5.7, g.z - 0.6 - Math.abs(Math.cos(g.angle)) * 6.2); camera.lookAt(g.x + (innerWidth > 900 ? -1.1 : 0), 4.85, g.z); camera.fov = 48; camera.updateProjectionMatrix(); return; }
    const vit = Math.abs(moi.v), vise = moi.cap + (moi.v < -2 ? 0 : moi.lat * -0.012); jeu.camCap += Math.atan2(Math.sin(vise - jeu.camCap), Math.cos(vise - jeu.camCap)) * Math.min(1, dt * 5.5);
    const tremble = vit > 25 ? (Math.random() - 0.5) * (vit - 25) * 0.0011 : 0;
    if (jeu.vue) { const s = Math.sin(moi.cap), c = Math.cos(moi.cap), h = moi.hauteur ?? 1.2, z = maVoiture.userData.def.cabine.base[1] - 0.1; camera.position.set(moi.x + s * z, moi.y + h * 0.98 + tremble, moi.z + c * z); camera.up.set(0, 1, 0); camera.lookAt(moi.x + s * 30, moi.y + h * 0.9 - Math.tan(moi.tangage) * 30, moi.z + c * 30); }
    else { const s = Math.sin(jeu.camCap), c = Math.cos(jeu.camCap), r = 5.9 + vit * 0.022; v3.set(moi.x - s * r, moi.y + 1.95 + Math.sin(moi.tangage) * r * 0.9, moi.z - c * r); const h = sol(v3.x, v3.z).h + 0.7; v3.y = Math.max(v3.y, h); camera.position.set(v3.x, mel(camera.position.y, v3.y, Math.min(1, dt * 9)), v3.z); if (Math.abs(camera.position.y - v3.y) > 3) camera.position.y = v3.y; camera.lookAt(moi.x + s * 5, moi.y + 1.05 + tremble, moi.z + c * 5); }
    camera.fov = mel(camera.fov, 58 + vit * 0.42, Math.min(1, dt * 4)); camera.updateProjectionMatrix();
}
function eclairage(dt) {
    const T = decor.ville.g.userData.tetes, s = Math.sin(moi.cap), c = Math.cos(moi.cap), g = jeu.garage, cx = g ? g.x : moi.x + s * 9, cz = g ? g.z : moi.z + c * 9; let pres = 0;
    if (n % 6 === 0 || !jeu.t3) jeu.t3 = T.map((q) => [(q.x - cx) ** 2 + (q.z - cz) ** 2, q]).sort((a, b) => a[0] - b[0]).slice(0, 4);
    const lim = jeu.t3[3][0], dt3 = routeProche(moi.x, moi.z, 1), tun = !!dt3 && dansTunnel(dt3.route, dt3.i); jeu.tunnel = tun; jeu.gresille = Math.max(0, (jeu.gresille ?? 0) - dt); const vac = jeu.gresille > 0 ? (Math.sin(jeu.temps * 47) > 0 ? 1 : 0.1) : 1; if (jeu.gresille > 0) decor.tunnel.lampe.emissiveIntensity = 5 * vac;
    lampes.forEach((l, i) => { const [d, q] = jeu.t3[i]; if (tun) { const i0 = dt3.i + (i - 1) * 3 + (3 - (dt3.i - TUNNEL.a - 1) % 3) % 3, p = ROUTES[0].pts[i0]; l.position.set(p.x, p.h + 5, p.z); l.intensity = 55 * Math.min(1, ambiance.uCourant.value) * vac * (decor.tunnel.lampe.emissiveIntensity > 0.5 ? 1 : 0.15); } else if (g) { l.position.set(g.x + (i - 1) * 6, 9.6, g.z - 2); l.intensity = 42; } else { l.position.copy(q); l.intensity = 75 * ciel.nuit * borne(0, 1, (Math.sqrt(lim) - Math.sqrt(d)) / 5 + 0.15) * borne(0, 1, (46 - Math.sqrt(d)) / 14); } l.color.set(g ? '#e6f0ff' : '#ffb066'); pres = Math.max(pres, 1 - Math.sqrt(tun ? 40 : d) / 14); });
    const on = jeu.phares && !g ? 1 : 0; phare.intensity = on * (ciel.nuit ? 1500 : 250); phare.position.set(moi.x + s * 1.9, moi.y + 0.75, moi.z + c * 1.9); phare.target.position.set(moi.x + s * 24, moi.y + 0.2 - Math.tan(moi.tangage) * 24, moi.z + c * 24);
    jeu.eclair = Math.max(0, jeu.eclair - dt * 2.2); if (jeu.pluie && Math.random() < dt * 0.09) { jeu.eclair = 1; son.tonnerre(); }
    const f = jeu.eclair * (Math.sin(jeu.temps * 60) > -0.3 ? 1 : 0.3); scene.environmentIntensity = ciel.env * (jeu.pluie ? 0.6 : 1) * (tun ? 0.25 : 1) + f * 1.6; astre.intensity = (tun ? 0 : ciel.puissance * (jeu.pluie || jeu.brume ? 0.35 : 1)) + f * 5;
    v3.set(g ? g.x : moi.x + s * 14, 0, g ? g.z : moi.z + c * 14); const pas = 96 / 1280 * 8; v3.x = Math.round(v3.x / pas) * pas; v3.z = Math.round(v3.z / pas) * pas; v3.y = moi.y; astre.target.position.copy(v3); astre.position.set(v3.x + ciel.dir[0] * 150, v3.y + ciel.dir[1] * 150, v3.z + ciel.dir[2] * 150);
    dome.position.set(camera.position.x, 0, camera.position.z); return Math.max(0, pres);
}
function effets(dt) {
    decor.balises.forEach((b, i) => { const c = but()[i]; b.visible = !!c && c.rayon > 0; if (b.visible) { b.position.set(c.x, sol(c.x, c.z).h, c.z); const k = c.rayon / 5; b.scale.set(k, 1 + Math.sin(jeu.temps * 3) * 0.05, k); } });
    if (moi.derape > 4.5 && jeu.etat === 'jeu' && n % 3 === 0 && !jeu.pluie) { const f = decor.fumee[decor.bouffee++ % decor.fumee.length], s = Math.sin(moi.cap), c = Math.cos(moi.cap), k = decor.bouffee % 2 ? 0.7 : -0.7; f.vie = 1; f.o.position.set(moi.x - s * 1.3 - c * k, moi.y + 0.25, moi.z - c * 1.3 + s * k); f.o.visible = true; }
    for (const f of decor.fumee) if (f.vie > 0) { f.vie -= dt * 1.1; f.o.scale.setScalar(0.7 + (1 - f.vie) * 2.8); f.o.position.y += dt * 0.7; f.o.material.opacity = Math.max(0, f.vie) * 0.3; if (f.vie <= 0) f.o.visible = false; }
    const r = decor.ruban, ch = jeu.chemin; r.visible = ch.length > 2 && jeu.etat !== 'garage'; const cote = jeu.course ? 0 : 2.2;
    if (r.visible && n % 2 === 0) { let k = 0, d = 1e9; for (let i = 0; i < Math.min(40, ch.length); i++) { const e = (ch[i].x - moi.x) ** 2 + (ch[i].z - moi.z) ** 2; if (e < d) { d = e; k = i; } } if (k > 8) ch.splice(0, k - 4); const a = r.geometry.attributes.position; for (let i = 0; i < a.count / 2; i++) { const p = ch[Math.min(ch.length - 1, k + i + 1)], q = ch[Math.min(ch.length - 1, k + i + 2)], l = Math.hypot(q.x - p.x, q.z - p.z) || 1, u = l > 0.5 && q !== p ? [(q.x - p.x) / l, (q.z - p.z) / l] : jeu.uRuban ?? [0, 1]; jeu.uRuban = u; for (const s of [-1, 1]) a.setXYZ(i * 2 + (s > 0 ? 1 : 0), p.x - u[1] * (s * 1.05 + cote), p.h + 0.15, p.z + u[0] * (s * 1.05 + cote)); } a.needsUpdate = true; }
    const f = decor.lieux.userData.faisceau; f.rotation.y = jeu.temps * 0.45; f.visible = !!ciel.nuit;
}
function missions(dt) {
    if (jeu.cibles) for (const c of but()) if (c.rayon && Math.hypot(c.x - moi.x, c.z - moi.z) < c.rayon + 1 && (!c.doux || Math.abs(moi.v) < 11)) { c.fait = true; const f = jeu.arrive; jeu.arrive = null; jeu.cibles = null; f?.(c); break; }
    if (jeu.cibles && jeu.temps - dernierSuivi > 1.5) { dernierSuivi = jeu.temps; majChemin(); }
    if (jeu.sortieTunnel) surveillerTunnel();
    if (jeu.course?.parti) { const k = jeu.course; k.t += dt; for (const { r, v } of k.rivaux) { const e = k.s - (r.s - k.base); r.update(dt, borne(-160, 160, e)); if (!k.duel && Math.random() < dt * 0.4) r.cible = (Math.random() - 0.5) * 6; const dx = moi.x - r.x, dz = moi.z - r.z, d = Math.hypot(dx, dz); if (d < 2.6 && d > 0.01) { moi.heurter(dx / d * (2.6 - d) * 0.8, dz / d * (2.6 - d) * 0.8, 0); r.v *= 0.985; } v.userData.eclairer(k.duel && k.id && !jeu.etape?.reprise ? 0 : Math.max(ciel.nuit, 0), r.v < 12); } placerRivaux(); if (jeu.course) majCourse(); }
    poursuite.noter(moi.x, moi.z, moi.y, moi.cap);
    if (poursuite.actif && noire.visible) {
        const r = poursuite.update(dt, moi.v, borne(17, 33, moi.max * 0.8)); if (r) { noire.position.set(poursuite.x, poursuite.y, poursuite.z); noire.rotation.set(0, poursuite.cap, 0); tournerRoues(noire, Math.abs(moi.v), 0, dt); }
        if (r === 'attrape') { poursuite.actif = false; grosPlan(1.4, 0.05).then(async () => { arreter('recit'); await raconter(['Une portière claque, tout près. Le noir.', 'Quand tu rouvres les yeux, ta voiture est sur le bord de la route. Le moteur tourne encore.'], save.prenom); replacer(); poursuite.trace.splice(0, poursuite.trace.length - 2); poursuite.lancer(1); poursuite.retard = 90; poursuite.actif = true; jouer(); message('Ne ralentis pas ! Fonce vers la lumière bleue.', 5); }); }
    }
}
function boucle() {
    requestAnimationFrame(boucle); const ecart = horloge.getDelta(), dt = Math.min(ecart, 0.05); n++;
    if (['chargement', 'pause', 'horreur', 'recit', 'fondu'].includes(jeu.etat)) { if (jeu.etat !== 'horreur') son.rouler({ regime: 0, gaz: 0, derape: 0, vitesse: 0, pluie: jeu.pluie, noir: 0, tunnel: false, actif: false }); return; }
    jeu.temps += dt; ambiance.uTemps.value = jeu.temps;
    if (jeu.etat === 'menu') { vueMenu(); return; }
    fluidifier(ecart * 1000); const cmd = entrees.commande(); if (jeu.etat === 'dialogue' || jeu.etat === 'question' || jeu.etat === 'fin') cmd.frein = moi.v > 0.6 ? 1 : 0; if (['dialogue', 'question', 'fin', 'depart', 'garage'].includes(jeu.etat) && Math.abs(moi.v) <= 0.7) moi.v = 0;
    if (jeu.etat !== 'garage' && jeu.etat !== 'depart') { moi.update(dt, cmd, obstacles); if (moi.choc > 3) son.choc(moi.choc); if (moi.eau) { message('Plouf ! Retour sur la route.', 3); replacer(); } }
    maVoiture.position.set(moi.x, moi.y, moi.z); maVoiture.rotation.set(moi.tangage - borne(-0.03, 0.03, (cmd.gaz - cmd.frein * 1.4) * 0.018), moi.cap, -moi.roulis + borne(-0.06, 0.06, moi.lat * 0.007), 'YXZ'); maVoiture.userData.eclairer(jeu.phares ? 1 : 0, cmd.frein || cmd.main); tournerRoues(maVoiture, moi.v, moi.dir, dt); moi.hauteur = maVoiture.userData.hauteur; if (!jeu.garage) maVoiture.visible = jeu.vue === 0;
    if (jeu.etat === 'jeu') { missions(dt); invites(); } if (['garage', 'fondu', 'recit', 'horreur'].includes(jeu.etat) && !jeu.garage) return;
    ramasserPieces(dt); suivreCamera(dt); const pres = eclairage(dt); effets(dt); decor.pluie.material.uniforms.uV.value.set(Math.sin(moi.cap) * moi.v, 0, Math.cos(moi.cap) * moi.v);
    const vit = Math.abs(moi.v), rapport = [0, 12, 21, 31, 42, 99].findIndex((q) => vit < q) - 1, bas = [0, 12, 21, 31, 42][rapport], regime = borne(0.05, 1, 0.12 + (vit - bas * 0.6) / ([12, 21, 31, 42, 60][rapport] - bas * 0.6) * 0.85), noirPres = noire.visible && poursuite.actif ? borne(0, 1, 1 - poursuite.retard / 60) : 0;
    son.rouler({ regime, gaz: cmd.gaz, derape: moi.derape, vitesse: vit, pluie: jeu.pluie, noir: noirPres, tunnel: jeu.tunnel, actif: jeu.etat !== 'garage' });
    ecrire('vitesse', `${Math.round(vit * 3.6)}`); $('regime').style.transform = `scaleX(${regime.toFixed(2)})`; ecrire('pieces', `🪙 ${save.pieces}`); if (n % 3 === 0) dessinerCarte(moi, but().length ? but() : [], jeu.chemin, jeu.libre && !jeu.course ? [...DEPARTS, { ...LIEUX.garage, couleur: '#7fd0ff' }] : jeu.course ? jeu.course.rivaux.map((q) => ({ x: q.r.x, z: q.r.z, couleur: '#ff5a4a' })) : poursuite.actif ? [{ x: poursuite.x, z: poursuite.z, couleur: '#ff2a1a' }] : []);
    if (n % 3 === 0 && astre.castShadow) renderer.shadowMap.needsUpdate = true; if (!jeu.garage) retro.rendre(scene, maVoiture, jeu.temps, pres * ciel.nuit + (jeu.eclair > 0.3 ? 2 : 0) + (ciel.nuit ? 0 : 0.7), vit * Math.random() * 0.05); dessiner();
}

// ---------- Menu ----------
function vueMenu() { const t = jeu.temps * 0.045; camera.position.set(-20 + Math.sin(t) * 5, 6.1, 436.5); camera.lookAt(-52, 5.6 + Math.sin(t * 2) * 0.3, 429); camera.fov = 50; camera.updateProjectionMatrix(); Object.assign(moi, { x: -36, z: 431.6, cap: 1.9, y: 4.05 }); maVoiture.visible = true; maVoiture.position.set(-34, 4.05, 432); maVoiture.rotation.set(0, 1.35, 0); maVoiture.userData.eclairer(1, 0); jeu.phares = true; retro.visible = false; if (n % 3 === 0) renderer.shadowMap.needsUpdate = true; eclairage(0.016); effets(0.016); dessiner(); }
function menu() {
    $('prenom').value = save.prenom; const lancer = (f) => () => { save.prenom = nettoyerPrenom($('prenom').value); if (!save.prenom) { $('prenom').classList.add('manque'); $('prenom').focus(); return; } sauver(save); son.demarrerSon(); $('menu').hidden = true; retro.visible = true; f(); };
    const b = NUITS.map((q, i) => { const e = document.createElement('button'), ouvert = i <= save.nuit; e.textContent = ouvert ? q.titre : `🔒 Nuit ${i + 1}`; e.disabled = !ouvert; e.onclick = lancer(() => jouerNuit(i)); return e; });
    if (save.nuit >= 1) { const e = document.createElement('button'); e.textContent = '🚗 Balade et courses'; e.onclick = lancer(() => balade(save.nuit >= 4 ? 'soir' : 'nuit')); b.push(e); } $('nuits').replaceChildren(...b);
}
async function demarrer() {
    $('nuits').textContent = 'La ville se construit…'; await Promise.all([construire(), chargerCiels()]); installerVoiture(); reglerCiel('nuit'); await new Promise((r) => { if (attente.itemsLoaded === undefined) setTimeout(r, 800); else setTimeout(r, 300); });
    // Préparer toutes les matières maintenant, pour éviter les à-coups plus tard.
    for (const o of [noire, nora, noraProche, decor.pluie]) o.visible = true; retro.nora.visible = true; retro.rendre(scene, maVoiture, 0, 1, 0); renderer.shadowMap.needsUpdate = true; composer.render(); for (const o of [noire, nora, noraProche, decor.pluie]) o.visible = false; retro.placer(0); jeu.etat = 'menu'; menu();
    if (new URLSearchParams(location.search).has('test')) { Object.assign(window, { jeu, moi, scene, camera, renderer, retro, decor, noire, poursuite, save, ambiance, outils: { placer, jouer, reglerCiel, grosPlan, jouerNuit, balade, faireCourse, entrerGarage, declencher, routeProche, hauteur, CIRCUITS, ROUTES, TUNNEL, finesse: () => [finesse, eclat] }, pret: true }); }
}
boucle(); demarrer();
