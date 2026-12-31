// « Le Treizième Étage » : moteur de chapitres (tâches, dialogues, frayeurs, poursuites).
import * as THREE from 'three';
import { Carte, versCase, versMonde } from './carte.js';
import { Chasseur } from './chasseur.js';
import { CHAPITRES } from './chapitres.js';
import { Monde } from './monde.js';
import { creerRemplacant, creerPoing } from './gens.js';
import { chargerModeles } from './modeles.js';
import { Entrees } from './entrees.js';
import { creerVisage } from './visage.js';
import { charger, sauver, effacer, nettoyerPrenom } from './save.js';
import { EcranSac } from './ecran-sac.js';
import { creerMainTasse, creerObjet, creerTasse, creerVerseuse } from './objets.js';
import { ENERGIE_MAX, OBJETS, Tasse, TASSES_PAR_CAFETIERE, sacInitial } from './sac.js';
import * as son from './son.js';

const $ = (id) => document.getElementById(id);
const CAP = { N: 0, O: Math.PI / 2, S: Math.PI, E: -Math.PI / 2 };
const OEIL = 1.55, PORTEE = 2;

const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: devicePixelRatio < 1.5 });
let echelle = Math.min(devicePixelRatio, 1.25); // baisse toute seule si l'ordinateur peine
renderer.setPixelRatio(echelle);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#030306');
scene.fog = new THREE.FogExp2('#030306', 0.055);
{ // Reflets : une pièce sombre avec quelques néons, calculée une seule fois
    const piece = new THREE.Scene(), boite = (w, h, d, color, x, y, z, side = THREE.FrontSide) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color, side })); o.position.set(x, y, z); piece.add(o); };
    boite(8, 3, 8, '#1c232b', 0, 0, 0, THREE.BackSide);
    for (const [x, z] of [[-2, -2], [2, 1], [0, 3]]) boite(1.4, 0.1, 0.6, new THREE.Color('#dcebff').multiplyScalar(6), x, 1.4, z);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(piece, 0.03).texture;
    scene.environmentIntensity = 0;
    pmrem.dispose();
}
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
camera.rotation.order = 'YXZ';
const ambiante = new THREE.AmbientLight('#7884a8', 1);
const torche = new THREE.SpotLight('#ffeccb', 0, 18, 0.6, 0.7, 1.4);
torche.position.set(0.22, -0.18, -0.6); torche.target.position.set(0, 0, -5);
torche.castShadow = true; torche.shadow.mapSize.set(512, 512); torche.shadow.bias = -0.002;
camera.add(torche, torche.target);
// La lampe torche tenue en main
const main = new THREE.Group();
{
    const metal = new THREE.MeshStandardMaterial({ color: '#30333a', roughness: 0.4, metalness: 0.5, emissive: '#30333a', emissiveIntensity: 0.25 });
    const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 14), metal);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.022, 0.06, 18), metal);
    const verre = new THREE.Mesh(new THREE.CircleGeometry(0.033, 18), new THREE.MeshBasicMaterial({ color: '#fff3cf' }));
    corps.rotation.x = col.rotation.x = -Math.PI / 2; col.position.z = -0.12; verre.position.z = -0.152; verre.rotation.y = Math.PI;
    main.add(corps, col, verre, creerPoing());
}
camera.add(main);
// La tasse de café, dans l'autre main ; le café qui coule quand on se sert
const mainTasse = new THREE.Group(), filet = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0022, 1, 10).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#3a1c0b', roughness: 0.1 }));
const verseuse = creerVerseuse(creerPoing());
let tasse3d = null;
mainTasse.visible = false;
// Tout autre objet du sac, tenu devant soi
const mainObjet = new THREE.Group(), poingObjet = creerPoing();
poingObjet.position.set(0.02, -0.068, 0.012); poingObjet.rotation.set(0.35, 0, 0);
mainObjet.add(poingObjet);
camera.add(mainTasse, mainObjet);
const lui = creerRemplacant();
lui.visible = false;
scene.add(camera, ambiante, lui);
const visage = creerVisage();
camera.add(visage);
// Rideau noir tendu derrière le visage pendant les gros plans : rien d'autre à regarder.
const rideau = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ color: '#000', fog: false }));
rideau.position.z = -1.35; rideau.visible = false;
camera.add(rideau);
function redimensionner() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
}
addEventListener('resize', redimensionner);
redimensionner();

const save = charger();
const jeu = {
    etat: 'menu', numero: 0, tache: 0, faits: new Set(), fois: 0, temps: 0, captures: 0,
    joueur: { x: 0, z: 0, cache: false, court: false }, enMain: null, courant: true, panne: 0, sonne: false,
    lui: { mode: 'absent' }, occupe: null, cible: null,
    sac: null, tasse: null, energie: 0, gorgee: null, cafes: new Map(),
};
let chapitre, carte, monde, chasseur, pret = false;
const chargement = chargerModeles().then(() => { pret = true; });
{ // Grain de vieux film
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    cv.width = cv.height = 256;
    const img = ctx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) { img.data.fill(Math.random() * 255, i, i + 3); img.data[i + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    $('grain').style.backgroundImage = `url(${cv.toDataURL()})`;
}
const entrees = new Entrees($('scene'), { lampe: () => prendre('lampe'), choisir: prendreRang, defiler, action: agir, pause: mettreEnPause, sac: basculerSac, boire });
const ecranSac = new EcranSac(renderer, scene.environment, { infos: () => ({ prenom: badgeEfface(), fond: chapitre?.fondTasse }), utiliser: utiliserObjet });

// ---------- Textes et écrans ----------
/** Affiche une réplique ({nom} remplacé) et joue sa voix s'il y en a une. */
function afficher(element, ligne) {
    const [, v, texte] = /^(?:@(\w+)\|)?([^]*)$/.exec(ligne);
    element.textContent = texte.replaceAll('{nom}', save.prenom);
    if (v) son.voix(v, 'pres');
}
let minuteur;
function message(texte, duree = 4) {
    $('message').textContent = texte;
    $('message').classList.add('visible');
    clearTimeout(minuteur);
    minuteur = setTimeout(() => $('message').classList.remove('visible'), duree * 1000);
}
function continuer() {
    return new Promise((fini) => {
        const debut = performance.now();
        const suite = (e) => {
            if (performance.now() - debut < 450 || e.repeat || !['pointerdown', 'KeyE', 'Space', 'Enter'].includes(e.code || e.type)) return;
            removeEventListener('pointerdown', suite); removeEventListener('keydown', suite);
            fini();
        };
        addEventListener('pointerdown', suite); addEventListener('keydown', suite);
    });
}
/** Récit sur fond noir. */
async function raconter(lignes) {
    $('noir').hidden = false;
    for (const l of lignes) {
        const p = $('recit');
        afficher(p, l);
        p.classList.remove('apparait'); void p.offsetWidth; p.classList.add('apparait');
        await continuer();
    }
    $('noir').hidden = true;
}
/** Dialogue en bas de l'écran ; le décor reste visible, le danger est suspendu. */
async function dire(lignes) {
    if (!lignes?.length) return;
    arreter('dialogue');
    $('dialogue').hidden = false;
    for (const l of lignes) { afficher($('replique'), l); await continuer(); }
    $('dialogue').hidden = true;
}
function question({ texte, choix, bon }) {
    arreter('question');
    document.exitPointerLock?.();
    $('question').hidden = false;
    $('question-texte').textContent = texte;
    return new Promise((fini) => {
        $('choix').replaceChildren(...choix.map((c, i) => {
            const b = document.createElement('button');
            b.textContent = c;
            b.onclick = () => {
                if (i === bon) { $('question').hidden = true; fini(); return; }
                b.disabled = true;
                son.sursaut();
                $('question-texte').textContent = '« CE N’EST PAS MON NOM. »';
            };
            return b;
        }));
    });
}
function jouer() {
    jeu.etat = 'jeu';
    entrees.actif = true; entrees.touches.clear();
    document.body.classList.add('en-jeu');
}
function arreter(etat) {
    jeu.etat = etat;
    entrees.actif = false; entrees.stick.x = entrees.stick.y = 0;
}
function mettreEnPause() {
    if (jeu.etat !== 'jeu') return;
    arreter('pause');
    $('pause').hidden = false;
}
$('reprendre').onclick = () => { $('pause').hidden = true; jouer(); entrees.verrouiller(); };
$('btn-action').onclick = () => agir();

// ---------- Barre du bas : ce que l'on tient en main ----------
const CASES_BARRE = 8;
let minuteurNom;
/** Prend l'objet en main, ou le range s'il y est déjà (null : mains vides). */
function prendre(id) {
    if (jeu.etat !== 'jeu' || jeu.occupe || jeu.gorgee || (id && !jeu.sac.nombre(id))) return;
    jeu.enMain = id === jeu.enMain ? null : id;
    if (jeu.enMain === 'lampe') son.clic(); else son.ranger(0.35);
    majBarre();
    $('barre-nom').textContent = jeu.enMain ? nomObjet(jeu.enMain) : 'Mains vides';
    $('barre-nom').classList.add('visible');
    clearTimeout(minuteurNom);
    minuteurNom = setTimeout(() => $('barre-nom').classList.remove('visible'), 1600);
}
function prendreRang(i) { const id = jeu.sac?.liste()[i]; if (id) prendre(id); }
/** Molette : objet suivant ou précédent, en passant par les mains vides. */
function defiler(sens) {
    if (jeu.etat !== 'jeu') return;
    const ids = [null, ...jeu.sac.liste()], id = ids[(ids.indexOf(jeu.enMain) + sens + ids.length) % ids.length];
    prendre(id ?? jeu.enMain);
}
const nomObjet = (id) => OBJETS[id].nom.replaceAll('{nom}', badgeEfface());
function majBarre() {
    if (!jeu.sac) return;
    const ids = jeu.sac.liste();
    $('barre').replaceChildren(...Array.from({ length: Math.max(CASES_BARRE, ids.length) }, (_, i) => {
        const id = ids[i], b = document.createElement('div'), n = document.createElement('kbd');
        b.className = 'case'; n.textContent = (i + 1) % 10; b.append(n);
        if (!id) return b;
        const image = document.createElement('img');
        image.src = ecranSac.vignette(id); image.alt = nomObjet(id); image.draggable = false; b.append(image);
        if (jeu.sac.nombre(id) > 1) { const s = document.createElement('span'); s.textContent = `×${jeu.sac.nombre(id)}`; b.append(s); }
        b.classList.toggle('choisie', id === jeu.enMain);
        b.onclick = () => prendre(id);
        return b;
    }));
}
let objetTenu = null, idTenu = null, sortiLampe = 0, sortiObjet = 0;
/** La lampe ou l'objet choisi monte dans la main droite ; le reste redescend. */
function animerMains(dt, verse) {
    const autre = jeu.enMain && !['lampe', 'cafe'].includes(jeu.enMain) ? jeu.enMain : null, k = Math.min(1, dt * 7);
    const libre = !verse && !jeu.joueur.cache;
    sortiLampe += ((jeu.enMain === 'lampe' && !verse ? 1 : 0) - sortiLampe) * k;
    main.visible = sortiLampe > 0.03; main.position.y -= (1 - sortiLampe) * 0.35;
    if (autre && autre !== idTenu) {
        if (objetTenu) { mainObjet.remove(objetTenu); objetTenu.traverse((o) => { o.geometry?.dispose(); if (o.isMesh) { o.material.map?.dispose(); o.material.dispose(); } }); }
        objetTenu = creerObjet(autre, { prenom: badgeEfface(), fond: chapitre.fondTasse }); idTenu = autre;
        objetTenu.scale.setScalar(0.085); objetTenu.rotation.set(-0.12, -0.18, 0); mainObjet.add(objetTenu); sortiObjet = 0;
    }
    sortiObjet += ((autre && libre ? 1 : 0) - sortiObjet) * k;
    mainObjet.visible = sortiObjet > 0.03;
    mainObjet.position.set(0.17, -0.085 - (1 - sortiObjet) * 0.35 + Math.sin(jeu.temps * (jeu.joueur.marche ? 8 : 1.4)) * (jeu.joueur.marche ? 0.005 : 0.0015), -0.38);
}
function badgeEfface() { return effacer(save.prenom, jeu.numero + jeu.captures); }
function majBadge() { $('badge').textContent = `🪪 ${badgeEfface()}`; ecranSac.oublier('badge'); if (idTenu === 'badge') idTenu = null; majBarre(); }

// ---------- Sac et café ----------
/** Ouvre ou ferme le sac ; le jeu attend pendant qu'on fouille. Faux si ce n'est pas le moment. */
function basculerSac() {
    if (jeu.etat === 'sac') { ecranSac.fermer(); son.fermeture(false); jouer(); entrees.verrouiller(); return true; }
    if (jeu.etat !== 'jeu' || jeu.occupe || jeu.gorgee) return false;
    arreter('sac');
    document.exitPointerLock?.();
    document.body.classList.remove('en-jeu');
    son.fermeture(true);
    for (const id of ['trouve', 'message']) $(id).classList.remove('visible');
    if (jeu.enMain) ecranSac.choisi = jeu.enMain;
    ecranSac.ouvrir(jeu.sac, () => renderer.render(scene, camera));
    return true;
}
$('btn-sac').onclick = $('sac-fermer').onclick = basculerSac;
$('btn-boire').onclick = () => boire();
addEventListener('keydown', (e) => {
    if (jeu.etat !== 'sac') return;
    if (e.code === 'Escape') basculerSac();
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') ecranSac.deplacer(e.code === 'ArrowRight' ? 1 : -1);
});
function utiliserObjet(id) {
    basculerSac();
    if (id === 'cafe') boire(); else if (jeu.enMain !== id) prendre(id);
}
let minuteurTrouve;
/** Range un objet dans le sac et le montre un instant en bas de l'écran. */
function donner(id) {
    if (!id) return;
    if (id === 'cafe') { jeu.tasse = new Tasse(); jeu.sac.retirer('cafe'); ecranSac.oublier('cafe'); }
    jeu.sac.ajouter(id);
    $('trouve-image').src = ecranSac.vignette(id);
    $('trouve-nom').textContent = nomObjet(id);
    $('trouve').classList.add('visible');
    clearTimeout(minuteurTrouve);
    minuteurTrouve = setTimeout(() => $('trouve').classList.remove('visible'), 4500);
    son.ranger();
    if (id === 'cafe') { jeu.avantCafe = jeu.enMain; jeu.enMain = 'cafe'; message('E ou clic : boire une gorgée', 6); }
    majBarre();
}
const cleCase = ([c, l]) => `${c},${l}`;
function nouvelleTasse() {
    if (tasse3d) { mainTasse.clear(); tasse3d.main.traverse((o) => { o.geometry?.dispose(); if (o.isMesh) { o.material.map?.dispose(); o.material.dispose(); } }); }
    const tasse = creerTasse(chapitre.fondTasse);
    tasse3d = { tasse, main: creerMainTasse(tasse), leve: 0, sorti: 0 };
    mainTasse.add(tasse3d.main, filet, verseuse);
}
/** Fin du remplissage à la cafetière. */
function servir(pos) {
    const cle = cleCase(pos);
    jeu.cafes.set(cle, (jeu.cafes.get(cle) ?? 0) + 1);
    donner('cafe');
}
function boire() {
    if (jeu.etat !== 'jeu' || jeu.occupe || jeu.gorgee) return;
    if (!jeu.tasse) { message(chapitre.cafes ? 'Pas de café… Trouve une cafetière !' : 'Pas de café dans ton sac.', 3); return; }
    jeu.gorgee = { t: 0, duree: jeu.tasse.gorgees === 1 ? 4.2 : 2, de: jeu.tasse.niveau, bu: false };
}
const doux = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** La main gauche : elle sort, se remplit, porte la tasse aux lèvres. */
function animerTasse(dt) {
    const g = jeu.gorgee, verse = jeu.occupe?.cafe ? 1 - jeu.occupe.reste / jeu.occupe.total : 0, tenue = ((jeu.tasse && jeu.enMain === 'cafe') || g || verse) && !jeu.joueur.cache;
    animerMains(dt, verse);
    let niveau = jeu.tasse?.niveau ?? doux((verse - 0.2) / 0.75), leve = 0, bascule = 0;
    if (g) {
        g.t += dt;
        const finale = jeu.tasse.gorgees === 1 || g.derniere, monte = doux(g.t / 0.5), baisse = doux((g.duree - g.t) / 0.5), bu = doux((g.t - 0.6) / 0.8);
        leve = Math.min(monte, baisse); bascule = leve * (0.5 + 0.35 * bu * (finale ? 1 : 0.4));
        niveau = g.de - bu / 3;
        if (finale) { const lit = doux((g.t - 1.6) / 0.5); leve *= 1 - 0.32 * lit; bascule += 0.42 * lit * leve; } // on lit le fond de la tasse
        if (g.t > 0.7 && !g.bu) {
            g.bu = true; g.derniere = finale;
            son.gorgee();
            jeu.energie = jeu.tasse.boire(jeu.energie);
            ecranSac.oublier('cafe'); majBarre();
        }
        if (g.t >= g.duree) { jeu.gorgee = null; if (jeu.tasse.vide) finirTasse(); }
    }
    jeu.energie = Math.max(0, jeu.energie - (jeu.etat === 'jeu' ? dt : 0));
    if (!tasse3d) return;
    const k = tasse3d;
    k.sorti += ((tenue ? 1 : 0) - k.sorti) * Math.min(1, dt * 6);
    mainTasse.visible = k.sorti > 0.02;
    if (!mainTasse.visible) return;
    const pas = jeu.joueur.court ? 13 : 8, balance = jeu.joueur.marche ? Math.sin(jeu.temps * pas + 0.6) : Math.sin(jeu.temps * 1.4) * 0.3;
    const mele = (a, b) => a + (b - a) * leve;
    mainTasse.position.set(mele(-0.17, -0.005) + balance * 0.005 * (1 - leve), mele(-0.19 - (1 - k.sorti) * 0.3, -0.125) + Math.abs(balance) * 0.006 * (1 - leve), mele(-0.4, -0.2));
    mainTasse.rotation.set(mele(0.12, 0) + bascule, mele(0.25, 0), balance * 0.02 * (1 - leve));
    if (verse) { mainTasse.position.x += 0.06; mainTasse.position.y += 0.05; }
    verseuse.visible = !!verse;
    verseuse.position.set(0.012, 0.15 + 0.12 * (1 - doux(verse / 0.12)), 0); verseuse.rotation.z = -0.5 * (1 - doux(verse / 0.12)) - 0.5 * doux((verse - 0.92) / 0.08);
    k.tasse.userData.niveau(Math.max(0, niveau));
    k.tasse.userData.animer(jeu.temps, (verse ? verse : 1) * (monde.clarte ?? 1) * (1 - 0.6 * leve));
    filet.visible = verse > 0.12 && verse < 0.93;
    if (filet.visible) { const bas = 0.013 + niveau * 0.07, l = 0.14 * Math.min(1, (verse - 0.12) * 12); filet.position.set(0.01, Math.max(bas, 0.15 - l), 0); filet.scale.set(1 + 0.12 * Math.sin(jeu.temps * 40), Math.min(l, 0.15 - bas), 1); }
}
function viderTasse() {
    jeu.tasse = null; jeu.sac.retirer('cafe');
    if (jeu.enMain === 'cafe') jeu.enMain = jeu.avantCafe === 'cafe' ? null : jeu.avantCafe ?? null;
    majBarre();
}
/** Tasse vide : elle disparaît du sac… et la première du chapitre peut attirer quelqu'un. */
function finirTasse() {
    viderTasse();
    message(`Au fond de la tasse, c’était écrit : « ${chapitre.fondTasse} »`, 5);
    if (jeu.numero === 0 && !jeu.fondLu && jeu.lui.mode === 'absent') declencher([['derriere', 2.2]]);
    jeu.fondLu = true;
}

// ---------- Menu ----------
$('prenom').value = save.prenom;
function menu() {
    $('chapitres').replaceChildren(...CHAPITRES.map((c, i) => {
        const b = document.createElement('button');
        const ouvert = i <= save.chapitre;
        b.textContent = ouvert ? c.titre : `🔒 Chapitre ${i + 1}`;
        b.disabled = !ouvert;
        b.onclick = () => {
            save.prenom = nettoyerPrenom($('prenom').value);
            if (!save.prenom) { $('prenom').focus(); $('prenom').classList.add('manque'); return; }
            sauver(save);
            son.demarrerSon();
            $('menu').hidden = true;
            lancer(i);
        };
        return b;
    }));
}
menu();

// ---------- Chapitres ----------
function placer(c, l, cap) {
    Object.assign(jeu.joueur, versMonde(c, l), { cache: false });
    entrees.yaw = CAP[cap]; entrees.pitch = 0;
}
async function lancer(i) {
    chapitre = CHAPITRES[i];
    if (!pret) { $('noir').hidden = false; $('recit').textContent = 'L’ascenseur arrive…'; await chargement; }
    monde?.detruire();
    carte = new Carte(chapitre.plan);
    carte.encombrer(chapitre.deco);
    monde = new Monde(scene, chapitre, carte);
    chasseur = new Chasseur(carte, chapitre.chasseur);
    Object.assign(jeu, { numero: i, tache: -1, captures: 0, hurlements: 0, enMain: null, avantCafe: null, courant: true, panne: 0, sonne: false, lui: { mode: 'absent' }, occupe: null,
        sac: sacInitial(CHAPITRES, i), tasse: null, energie: 0, gorgee: null, fondLu: false, cafes: new Map() });
    ecranSac.oublier('cafe'); ecranSac.oublier('dossier');
    nouvelleTasse();
    Object.assign(chrono, { frayeur: 35 + Math.random() * 25, cap: entrees.yaw, ambiance: 7, suivi: 15 });
    placer(...chapitre.depart);
    // Tout préparer maintenant, pour que le visage surgisse sans à-coup.
    visage.userData.montrer(true); visage.position.z = -0.5; lui.visible = true; rideau.visible = true; rideau.position.z = -30; mainTasse.visible = true;
    renderer.shadowMap.needsUpdate = true;
    for (const t of visage.userData.textures) renderer.initTexture(t);
    renderer.render(scene, camera);
    visage.userData.montrer(false); lui.visible = false; rideau.visible = false; rideau.position.z = -1.35; mainTasse.visible = false;
    majBadge();
    ecranSac.vignette('lampe');
    son.boiteMusique();
    $('titre-chapitre').textContent = chapitre.titre;
    await raconter(chapitre.intro);
    $('titre-chapitre').textContent = '';
    await tacheSuivante();
    entrees.verrouiller();
}
async function tacheSuivante() {
    jeu.tache++; jeu.faits.clear(); jeu.fois = 0;
    const t = chapitre.taches[jeu.tache];
    if (!t) { await finChapitre(); return; }
    // La nuit avance : dans les deux premiers chapitres, les lampes meurent une à une.
    if (jeu.numero < 2 && jeu.tache % 2 === 0 && jeu.tache) monde.lampes[jeu.tache / 2 - 1].active = false;
    son.tension(0.15 + 0.85 * jeu.tache / chapitre.taches.length);
    jouer();
    majBut();
    await declencher(t.avant);
    if (jeu.tache === 0) message(chapitre.eteint ? 'Il fait noir… Touche 1 : prends ta lampe torche !' : 'Touches 1, 2, 3… ou molette : choisir ce que tu tiens', 6);
}
function majBut() {
    const t = chapitre.taches[jeu.tache];
    const n = t.cibles.length > 1 ? ` (${jeu.faits.size} / ${t.cibles.length})` : '';
    $('but').textContent = `📋 ${t.but}${n}`;
    monde.surligner(t.cibles.filter((id) => !jeu.faits.has(id)).map((id) => chapitre.objets[id]));
}
async function finChapitre() {
    arreter('transition');
    document.exitPointerLock?.();
    document.body.classList.remove('en-jeu');
    jeu.lui = { mode: 'absent' };
    const suivant = jeu.numero + 1;
    if (suivant < CHAPITRES.length) {
        save.chapitre = Math.max(save.chapitre, suivant);
        sauver(save);
        $('entracte').hidden = false;
        $('suite').onclick = () => { $('entracte').hidden = true; lancer(suivant); };
    } else {
        son.boiteMusique(true);
        await raconter(chapitre.fin);
        son.grincement();
        $('fin').hidden = false;
    }
    menu();
}

// ---------- Actions ----------
const ici = () => chapitre.taches[jeu.tache];
/** L'objet utilisable le plus proche dans le champ de vision. */
function chercherCible() {
    const t = ici(), j = jeu.joueur, choix = [];
    if (!t) return null;
    if (j.cache) return { type: 'sortir', verbe: 'Sortir de la cachette' };
    for (const id of t.cibles) if (!jeu.faits.has(id)) choix.push({ type: 'tache', id, verbe: t.verbe, pos: chapitre.objets[id] });
    for (const pos of chapitre.cachettes ?? []) choix.push({ type: 'cachette', verbe: 'Se cacher', pos });
    if (!jeu.tasse) for (const pos of chapitre.cafes ?? []) if ((jeu.cafes.get(cleCase(pos)) ?? 0) < TASSES_PAR_CAFETIERE) choix.push({ type: 'cafe', verbe: chapitre.verbeCafe, pos });
    for (const { nom, g, bavarde } of monde.collegues.values()) {
        if (bavarde && g.visible) choix.push({ type: 'parler', verbe: `Parler à ${nom}`, texte: bavarde, pos: [g.position.x / 1.6, g.position.z / 1.6] });
    }
    let mieux = null;
    for (const k of choix) {
        const p = versMonde(...k.pos), dx = p.x - j.x, dz = p.z - j.z, d = Math.hypot(dx, dz);
        const face = d < 0.6 || t.sansViser ? 1 : (-Math.sin(entrees.yaw) * dx - Math.cos(entrees.yaw) * dz) / d;
        if (d > PORTEE || face < 0.55) continue;
        if (!mieux || d - (k.type === 'tache' ? 0.5 : 0) < mieux.d) mieux = { ...k, d };
    }
    return mieux;
}
/** Dans le placard, on se retourne pour regarder dehors par les fentes. */
function seCacher() {
    jeu.joueur.cache = true;
    entrees.yaw += Math.PI; entrees.pitch = 0;
    camera.rotation.set(0, entrees.yaw, 0);
    son.clic();
}
async function agir() {
    if (jeu.etat !== 'jeu' || jeu.occupe) return;
    const k = chercherCible(), t = ici();
    if (!k && jeu.enMain === 'cafe') { boire(); return; }
    if (!k || jeu.gorgee) return;
    if (k.type === 'cafe' || t.donne?.[k.id] === 'cafe') { jeu.occupe = { ...k, cafe: true, reste: 3.2, total: 3.2 }; son.verser(3); return; }
    if (k.type === 'sortir') { jeu.joueur.cache = false; son.grincement(); bonMoment('sortie'); return; }
    if (k.type === 'cachette') { seCacher(); return; }
    if (k.type === 'parler') { await dire([k.texte]); jouer(); return; }
    if (t.fois && jeu.panne > -0.7) return; // le temps de le voir approcher entre deux appuis
    if (t.duree) { jeu.occupe = { ...k, reste: t.duree, total: t.duree }; return; }
    await accomplir(k.id);
}
async function accomplir(id) {
    const t = ici(), { cafe, pos } = jeu.occupe ?? {};
    jeu.occupe = null;
    if (cafe) servir(pos);
    if (!id) return;
    son.clic();
    jeu.fois++;
    if (t.fois && jeu.fois < t.fois) { declencher([[t.chaque, jeu.fois]]); return; }
    jeu.sonne = false;
    monde.prendre(id);
    jeu.faits.add(id);
    son.fait();
    if (jeu.numero === 3) monde.lampes[jeu.faits.size - 1].active = true;
    if (t.cacher) seCacher();
    if (t.liberer) { const { visage: v, vide } = monde.collegues.get(t.liberer[id]).g.userData; v.visible = true; vide.visible = false; }
    declencher(t.avantDire);
    const cadeau = t.donne?.[id];
    await dire(t.direPour?.[id]);
    if (cadeau && cadeau !== 'cafe' && t.cibles.length > 1) donner(cadeau);
    if (jeu.faits.size < t.cibles.length) { jouer(); majBut(); return; }
    await dire(t.dire);
    if (cadeau && cadeau !== 'cafe' && t.cibles.length === 1) donner(cadeau);
    if (t.retire) { jeu.sac.retirer(t.retire); if (jeu.enMain === t.retire) jeu.enMain = null; majBarre(); }
    if (t.question) await question(t.question);
    if (t.cacher) jeu.joueur.cache = false;
    await declencher(t.apres);
    await tacheSuivante();
}

// ---------- Frayeurs ----------
/** Point libre à `d` mètres devant (négatif : derrière), sans traverser d'obstacle. */
function devant(d) {
    let p = { x: jeu.joueur.x, z: jeu.joueur.z };
    const pas = Math.sign(d) * 0.2;
    for (let i = 0; i < Math.abs(d) / 0.2; i++) {
        const x = p.x - Math.sin(entrees.yaw) * pas, z = p.z - Math.cos(entrees.yaw) * pas;
        const q = carte.collision(x, z, 0.3);
        if (Math.hypot(q.x - x, q.z - z) > 0.01) break;
        p = { x, z };
    }
    return p;
}
const EVENEMENTS = {
    panne: (s) => { jeu.panne = s; son.panne(); },
    courant: (oui) => { jeu.courant = oui; if (oui) son.fait(); else { son.panne(); if (jeu.enMain !== 'lampe') message('Plus de lumière ! Vite, touche 1 : ta lampe torche !', 6); } },
    porte: () => son.porte(),
    sonner: () => { jeu.sonne = true; },
    tele: (oui) => { monde.tele(oui); if (oui) son.panne(); },
    metro: () => son.metro(),
    ecrire: (...a) => monde.ecrire(...a),
    voix: (nom) => son.voix(nom),
    /** Debout, immobile, là où on le verra ; le temps ne compte qu'une fois qu'on l'a vu. `fixe` : à cette case précise. */
    silhouette: (c, l, s, fixe) => {
        const p = fixe ? versMonde(c, l) : carte.placeVisible(jeu.joueur, entrees.yaw);
        if (p) jeu.lui = { mode: 'fige', ...p, reste: s, tenace: fixe, patient: !fixe, vie: 25 };
    },
    /** Dans ton dos : le sursaut part quand on se retourne. */
    derriere: (d) => { jeu.lui = { mode: 'fige', ...devant(-d), reste: 25, tenace: true, guette: true }; },
    approche: (n) => {
        jeu.panne = n ? 0.7 : 0;
        jeu.lui = { mode: 'fige', ...versMonde(13 - n * 2.4, 12), reste: 99, tenace: true, crie: n === 4 };
        if (n) son.porte();
        if (n === 4) son.sursaut();
    },
    teleporter: (...a) => placer(...a),
    chasse: (c, l) => { chasseur.placer(c, l, 3); jeu.lui = { mode: 'chasse' }; son.repere(); },
    disparait: (id) => { monde.collegues.get(id).g.visible = false; },
    apparait: (id) => { monde.collegues.get(id).g.visible = true; },
    cri: () => son.criLointain(),
    chuchoter: () => son.chuchoter(save.prenom),
    fredonner: () => son.fredonner(),
    screamer: () => { chrono.frayeur = Math.max(chrono.frayeur, 60); return grosPlan(1.4, 0.6); },
    partir: () => { jeu.lui = { mode: 'absent' }; },
};
async function declencher(liste) { for (const [nom, ...args] of liste ?? []) await EVENEMENTS[nom](...args); }

/** Donne à sa silhouette le vrai visage (il crie) ou la tête lisse. */
function demasquer(oui) {
    const { tete, lisse } = lui.userData;
    if (lisse.visible === !oui) return;
    lisse.visible = !oui;
    (oui ? tete : camera).add(visage);
    visage.position.set(0, 0, 0); visage.rotation.set(0, 0, 0);
    visage.userData.montrer(oui, false);
}
let entree = Math.floor(Math.random() * 3);
/** Le silence, une forme dans le noir, puis son visage qui se jette sur l'écran et hurle. */
async function grosPlan(duree, attente = 0.75) {
    arreter('attrape');
    jeu.occupe = null;
    demasquer(false);
    lui.visible = main.visible = mainTasse.visible = mainObjet.visible = false;
    jeu.gorgee = null;
    if (jeu.tasse?.vide) viderTasse();
    $('message').classList.remove('visible');
    document.body.classList.add('horreur');
    const { poser, montrer } = visage.userData, style = attente > 0.4 ? entree++ % 3 : 0; // de face, du plafond, de côté
    son.silence(attente + duree);
    if (attente) son.rale(son.busCri(), 0.5, attente + 0.2);
    montrer(true);
    rideau.visible = true;
    const lueur = monde.lueur.intensity;
    monde.lueur.intensity = 0;
    // Départ selon l'entrée choisie ; l'arrivée est toujours au centre, visage entier dans l'image.
    const depart = [[0, -0.02], [0, 0.34], [-0.34, -0.02]][style], sens = style === 1 ? -1 : 1, tour = style === 1 ? Math.PI : 0;
    const eclairer = (k) => {
        torche.intensity = 0; monde.eclairer(0, 0); ambiante.intensity = 0.03;
        [[0.05, -0.2, 0.3, 0.6], [-0.3, 0.16, -0.06, 0.25]].forEach(([x, y, z, force], i) => {
            const p = monde.sources[i];
            p.position.set(x, y * sens, z).add(visage.position); camera.localToWorld(p.position);
            p.intensity = force * k;
        });
    };
    const debut = performance.now();
    let hurle = false;
    await new Promise((fini) => {
        const image = () => {
            const t = (performance.now() - debut) / 1000 - attente;
            if (t > duree) { fini(); return; }
            const cran = Math.floor((t + 9) * 16), secousse = (k) => Math.sin(cran * 12.9898 * k) * Math.cos(cran * 4.1 * k);
            if (t < 0) { // il est déjà là, immobile, à peine visible
                const a = 1 + t / attente;
                poser(0, cran * 0.05);
                visage.position.set(depart[0] * (2 - a), depart[1] * (style === 1 ? 2 - a : 1), -0.85);
                visage.rotation.set(0, style === 2 ? 0.5 : 0, tour + 0.3 * a);
                eclairer(0.12 * a);
            } else {
                if (!hurle) { hurle = true; son.sursaut(); }
                const e = Math.min(1, t / 0.11), force = 1 - 0.5 * t / duree;
                poser(Math.min(1, t / 0.16) * (0.93 + 0.07 * secousse(3)), cran);
                visage.position.set(depart[0] * (1 - e) + secousse(1) * 0.016 * force, 0.05 * sens * e + secousse(2) * 0.012 * force, -0.85 + 0.41 * e + 0.03 * Math.max(0, t / duree));
                visage.rotation.set(secousse(1.7) * 0.08, secousse(2.3) * 0.12, tour + secousse(0.7) * 0.16 * force);
                eclairer(1);
            }
            renderer.render(scene, camera);
            requestAnimationFrame(image);
        };
        image();
    });
    montrer(false);
    rideau.visible = false;
    monde.lueur.intensity = lueur;
    document.body.classList.remove('horreur');
}
/** Il attrape la joueuse, puis elle reprend au dernier point sûr. */
async function attrape() {
    jeu.captures++;
    await grosPlan(1.6, 0);
    son.voix('lui3', 'pres');
    await raconter(['« C’est ma place, maintenant. »', 'Tu rouvres les yeux. Une lettre de plus a disparu de ton badge…']);
    placer(...(ici().reprise ?? chapitre.depart));
    majBadge();
    chasseur.eloigner(jeu.joueur);
    jouer();
    entrees.verrouiller();
    message('Quand il te poursuit : cours (Maj), puis cache-toi dans un placard avant qu’il soit trop près.', 6);
}

/**
 * Frayeur imprévue, jamais au hasard : quand assez de temps calme est passé (`chrono.frayeur`), elle attend un bon moment
 * ('porte' franchie, 'demi-tour', 'sortie' de cachette). Deux hurlements au plus par chapitre, puis seulement des voix.
 */
async function bonMoment(contexte) {
    const prevu = ici()?.apres?.some(([nom]) => nom === 'screamer'); // l'histoire en prépare déjà un
    if (chrono.frayeur > 0 || prevu || !calme()) return;
    chrono.frayeur = 70 + Math.random() * 50;
    if (jeu.hurlements >= 2 || Math.random() < 0.2) { son.voix(auHasard(['lui1', 'lui2', 'lui5'])); return; }
    jeu.hurlements++;
    await grosPlan(1.2, { porte: 0.45, 'demi-tour': 0, sortie: 0.25 }[contexte]);
    jouer();
}
/** Repère les bons moments d'après les mouvements de la joueuse. */
function guetterMoment(dt) {
    const k = versCase(jeu.joueur.x, jeu.joueur.z), cle = `${k.c},${k.l}`;
    if (cle !== chrono.case) { chrono.case = cle; if (carte.porte(k)) bonMoment('porte'); }
    // Demi-tour : plus de 130° en moins d'une seconde environ.
    chrono.cap += (entrees.yaw - chrono.cap) * Math.min(1, dt * 2.5);
    if (Math.abs(entrees.yaw - chrono.cap) > 1.9) { chrono.cap = entrees.yaw; bonMoment('demi-tour'); }
}
/** Vrai si rien d'effrayant n'est déjà en cours. */
function calme() {
    if (jeu.etat !== 'jeu' || jeu.occupe || jeu.joueur.cache || ici()?.fois) return false;
    if (jeu.lui.mode === 'absent') return true;
    return jeu.lui.mode === 'chasse' && chasseur.mode === 'rode'
        && Math.hypot(chasseur.x - jeu.joueur.x, chasseur.z - jeu.joueur.z) > 11;
}
/** Il traverse le champ de vision, au loin, et disparaît. */
function passer() {
    const p = devant(7);
    if (jeu.lui.mode !== 'absent' || Math.hypot(p.x - jeu.joueur.x, p.z - jeu.joueur.z) < 4) return;
    const cote = Math.random() < 0.5 ? 1 : -1, dx = Math.cos(entrees.yaw) * cote, dz = -Math.sin(entrees.yaw) * cote;
    jeu.lui = { mode: 'fige', x: p.x - dx * 1.4, z: p.z - dz * 1.4, vx: dx * 4, vz: dz * 4, reste: 0.7, tenace: true };
    son.pasLui();
}

const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];
const BRUITS = [
    () => son.rale(), () => son.violons(), son.metal, son.troisCoups, son.rire, son.criLointain, son.souffleCou, son.gratte,
    son.fredonner, son.grincement, passer, () => son.chuchoter(save.prenom), () => { jeu.gresille = 1.2; son.gresille(); },
];

// ---------- Boucle ----------
const horloge = new THREE.Clock();
const chrono = { pas: 0, pasLui: 0, coeur: 0, ambiance: 10, sonne: 0, frayeur: 60, suivi: 15, marchait: false, cap: 0, case: '' };
let images = 0, cumul = 0;
/** Baisse la finesse de l'image (puis coupe les ombres) tant que le jeu n'est pas fluide. */
function fluidifier(ms) {
    if (ms > 250) return; // onglet caché, chargement…
    cumul += ms;
    if (++images < 40) return;
    const moyenne = cumul / images;
    images = cumul = 0;
    if (moyenne < 21) return;
    if (echelle > 0.55) { echelle = Math.max(0.55, echelle * 0.84); renderer.setPixelRatio(echelle); }
    else if (moyenne > 30) torche.castShadow = false;
}
/** Modifie le texte seulement s'il change (chaque écriture coûte une mise en page). */
function ecrire(element, texte) { if (element.textContent !== texte) element.textContent = texte; }

function bougerJoueur(dt) {
    const j = jeu.joueur, d = entrees.direction();
    if (jeu.occupe) {
        if (d.bouge) { jeu.occupe = null; son.stopVerser(); message('Reste sur place pour finir.', 2); }
        else if ((jeu.occupe.reste -= dt) <= 0) accomplir(jeu.occupe.id);
    }
    const marche = d.bouge && !j.cache;
    if (marche) {
        const v = (d.court ? 3.8 : 2.4) * (jeu.energie > 0 ? 1.15 : 1) * dt, s = Math.sin(entrees.yaw), c = Math.cos(entrees.yaw);
        Object.assign(j, carte.collision(j.x + (d.x * c - d.y * s) * v, j.z + (-d.x * s - d.y * c) * v, 0.35));
        chrono.pas += dt * (d.court ? 1.6 : 1);
        if (chrono.pas > 0.55) { chrono.pas = 0; son.monPas(); }
    }
    // Des pas derrière toi… qui s'arrêtent juste après les tiens.
    chrono.suivi -= dt;
    if (chrono.marchait && !marche && chrono.suivi <= 0) { chrono.suivi = 22 + Math.random() * 25; son.pasDerriere(); }
    chrono.marchait = marche;
    for (const { g } of monde.collegues.values()) { // on ne traverse pas les gens
        const ex = j.x - g.position.x, ez = j.z - g.position.z, d2 = Math.hypot(ex, ez);
        if (g.visible && d2 > 0 && d2 < 0.55) Object.assign(j, carte.collision(g.position.x + ex / d2 * 0.55, g.position.z + ez / d2 * 0.55, 0.35));
    }
    j.court = marche && d.court; j.marche = marche;
    const balance = marche ? Math.sin(jeu.temps * (d.court ? 13 : 8)) : Math.sin(jeu.temps * 1.4) * 0.3;
    main.position.set(0.24 + balance * 0.008, -0.155 + Math.abs(balance) * 0.008, -0.46);
    main.rotation.set(0.06, 0.1, balance * 0.03);
    camera.position.set(j.x, OEIL + (marche ? Math.sin(jeu.temps * (d.court ? 13 : 8)) * 0.035 : 0), j.z);
    camera.rotation.set(entrees.pitch, entrees.yaw, 0);
}
function bougerLui(dt) {
    const e = jeu.lui, j = jeu.joueur, u = lui.userData;
    lui.visible = e.mode !== 'absent';
    if (!lui.visible) { demasquer(false); return 99; }
    let marche = false;
    if (e.mode === 'chasse' && jeu.etat === 'jeu') {
        const { x, z } = chasseur, ev = chasseur.update(dt, j);
        if (ev === 'repere') { son.repere(); son.voix(Math.random() < 0.5 ? 'lui4' : 'lui6', 'dos', 1.2); message('IL T’A VUE. COURS !', 2.5); }
        if (ev === 'perdu') message('Il te cherche… Ne sors pas tout de suite.', 4);
        if (ev === 'attrape') { attrape(); return 0; }
        const v = Math.hypot(chasseur.x - x, chasseur.z - z);
        marche = v > 0;
        chrono.pasLui += v;
        if (chrono.pasLui > 0.9) { chrono.pasLui = 0; son.pasLui(); }
        if (marche) e.cap = Math.atan2(chasseur.x - x, chasseur.z - z);
    }
    const p = e.mode === 'chasse' ? chasseur : e, dx = j.x - p.x, dz = j.z - p.z, dist = Math.hypot(dx, dz);
    if (e.mode === 'fige' && jeu.etat === 'jeu') {
        const face = (Math.sin(entrees.yaw) * dx + Math.cos(entrees.yaw) * dz) / (dist || 1);
        if (e.guette && face > 0.75) { // on s'est retourné : il était là
            jeu.lui = { mode: 'absent' };
            grosPlan(1.2, 0).then(jouer);
            return 0;
        }
        e.vie -= dt;
        if (e.patient && face > 0.8) { e.patient = false; son.repere(); }
        if (!e.patient) e.reste -= dt;
        if (e.vie <= 0) e.reste = 0;
        if (e.vx) { e.x += e.vx * dt; e.z += e.vz * dt; }
        if (e.reste <= 0 || (!e.tenace && !e.vx && dist < 3.6)) { jeu.lui = { mode: 'absent' }; jeu.panne = 0.35; }
    }
    lui.position.set(p.x, 0, p.z);
    lui.rotation.set(0, marche ? e.cap : Math.atan2(dx, dz), 0);
    const pas = marche ? Math.sin(jeu.temps * (chasseur.mode === 'chasse' ? 10 : 5)) * 0.5 : 0;
    const tendu = marche && chasseur.mode === 'chasse' ? -1.2 : 0;
    u.jambes[0].rotation.x = pas; u.jambes[1].rotation.x = -pas;
    u.bras[0].rotation.x = tendu - pas * 0.4; u.bras[1].rotation.x = tendu + pas * 0.4;
    u.tete.rotation.z = 0.25 + Math.sin(jeu.temps * 0.9) * 0.15;
    demasquer(!!e.crie);
    if (e.crie) { const k = Math.floor(jeu.temps * 16); visage.userData.poser(0.9 + 0.1 * Math.sin(k * 7), k); }
    son.placerSons(j, entrees.yaw, p);
    return dist;
}
/** On n'éblouit pas quelqu'un à bout portant. */
function presDesGens() {
    let d = 3;
    for (const { g } of monde.collegues.values()) if (g.visible) d = Math.min(d, Math.hypot(g.position.x - jeu.joueur.x, g.position.z - jeu.joueur.z));
    return Math.max(0.12, (d / 3) ** 2);
}
function ambiance(dt, dist) {
    const danger = Math.max(0, 1 - dist / 10);
    chrono.coeur -= dt;
    if (danger > 0 && chrono.coeur <= 0) { chrono.coeur = 1.2 - danger * 0.7; son.coeur(0.25 + danger * 0.6); }
    chrono.sonne -= dt;
    if (jeu.sonne && chrono.sonne <= 0) { chrono.sonne = 2.2; son.sonnerie(); }
    chrono.ambiance -= dt;
    // Prête à frapper : la maison se tait. C'est le calme qui rend le bon moment effrayant.
    if (chrono.frayeur < 6 && jeu.hurlements < 2) chrono.ambiance = Math.max(chrono.ambiance, 3);
    if (chrono.ambiance <= 0) {
        chrono.ambiance = 5 + Math.random() * 7;
        // Une fois sur cinq, une voix ; le reste du temps, un bruit de la maison. Jamais deux fois le même de suite.
        const suivante = Math.random() < 0.2 ? () => son.voix(auHasard(['lui1', 'lui2', 'lui4', 'lui5', 'enfant1', 'enfant2', 'enfant3']), Math.random() < 0.5 ? 'dos' : 'loin', 0.9)
            : auHasard(BRUITS.filter((b) => b !== chrono.dernier));
        chrono.dernier = suivante;
        suivante();
    }
    chrono.frayeur -= dt;
    jeu.gresille = Math.max(0, (jeu.gresille ?? 0) - dt);
    jeu.panne -= dt;
    const allume = jeu.courant && jeu.panne <= 0;
    monde.eclairer(allume ? (jeu.gresille > 0 ? 0.45 + 0.3 * Math.sin(jeu.temps * 14) : 1) : 0, jeu.temps, jeu.joueur);
    // Bien éclairé tant que les néons marchent ; plus ils meurent, plus la lampe torche devient utile.
    const vivantes = chapitre.eteint ? 1 : 0.35 + 0.65 * monde.lampes.filter((l) => l.active).length / monde.lampes.length;
    ambiante.intensity = allume ? chapitre.ambiante * vivantes : 0.42;
    torche.intensity = sortiLampe > 0.5 && jeu.enMain === 'lampe' && (jeu.panne <= 0) ? 24 * presDesGens() * (1 - danger * 0.4 * (0.5 + 0.5 * Math.sin(jeu.temps * 8))) : 0;
    main.children[2].visible = torche.intensity > 0;
    const voile = (0.5 + danger * 0.4 - (jeu.energie > 0 ? 0.3 : 0)).toFixed(1);
    if (voile !== chrono.voile) { chrono.voile = voile; $('voile').style.opacity = voile; }
    const image = Math.floor(jeu.temps * 12);
    if (image !== chrono.image) { chrono.image = image; $('grain').style.transform = `translate(${(image * 73) % 256}px, ${(image * 131) % 256}px)`; }
}
function interfaceJeu() {
    const k = jeu.etat === 'jeu' ? chercherCible() : null;
    jeu.cible = k;
    $('invite').hidden = !k;
    if (k) ecrire($('invite'), jeu.occupe ? '…' : `E — ${k.verbe}`);
    $('btn-action').hidden = !k;
    $('jauge').hidden = !jeu.occupe;
    if (jeu.occupe) $('jauge-plein').style.width = `${(1 - jeu.occupe.reste / jeu.occupe.total) * 100}%`;
    $('fentes').hidden = !jeu.joueur.cache;
    $('btn-boire').hidden = !jeu.tasse;
    $('energie').hidden = jeu.energie <= 0;
    if (jeu.energie > 0) $('energie-plein').style.width = `${Math.round(jeu.energie / ENERGIE_MAX * 100)}%`;
    $('chaleur').classList.toggle('visible', !!jeu.gorgee?.bu);
}
function boucle() {
    requestAnimationFrame(boucle);
    const ecart = horloge.getDelta(), dt = Math.min(ecart, 0.05);
    if (jeu.etat === 'sac') { ecranSac.dessiner(horloge.elapsedTime, dt); return; }
    if (jeu.etat !== 'jeu' && jeu.etat !== 'dialogue') return;
    jeu.temps += dt;
    fluidifier(ecart * 1000);
    if (jeu.etat === 'jeu') { bougerJoueur(dt); guetterMoment(dt); }
    if (jeu.etat === 'attrape') return;
    const dist = bougerLui(dt);
    if (jeu.etat === 'attrape') return;
    ambiance(dt, dist);
    animerTasse(dt);
    monde.animer(jeu.temps);
    monde.regarder(jeu.joueur, jeu.temps);
    interfaceJeu();
    if (chrono.tic = !chrono.tic) renderer.shadowMap.needsUpdate = true; // ombres une image sur deux
    renderer.render(scene, camera);
}
if (new URLSearchParams(location.search).has('test')) window.jeu = Object.assign(jeu, { entrees, CHAPITRES, renderer, declencher, chrono, donner, boire, prendre, basculerSac, ecranSac, accomplir, monde: () => monde });
boucle();
