// « Dessine-moi un ami » : point d'entrée et déroulement de la partie.
import * as THREE from 'three';
import { DEPART, FEUILLE_FIN, collision, versMonde } from './carte.js';
import { Ombre } from './ombre.js';
import { PAGES, INTRO, REVEIL, FIN } from './histoire.js';
import { demanderDessin, feuilleVivante, tracer } from './dessin.js';
import { Monde } from './monde.js';
import { Entrees } from './entrees.js';
import * as son from './son.js';

const $ = (id) => document.getElementById(id);
const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000));
const VITESSE = 2.3, COURSE = 3.7, OEIL = 1.5;

const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#020205');
scene.fog = new THREE.FogExp2('#020205', 0.1);
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 50);
camera.rotation.order = 'YXZ';
scene.add(camera, new THREE.AmbientLight('#5a6a9a', 0.9));
const torche = new THREE.SpotLight('#ffe9c4', 32, 18, 0.62, 0.7, 1.4);
torche.position.set(0.18, -0.15, 0);
torche.target.position.set(0, 0, -5);
torche.castShadow = true;
torche.shadow.mapSize.set(1024, 1024);
torche.shadow.bias = -0.002;
camera.add(torche, torche.target);
function redimensionner() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
}
addEventListener('resize', redimensionner);
redimensionner();

const monde = new Monde(scene);
const corps = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.9),
    new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.3, roughness: 1, side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: 0.05 }));
corps.visible = false;
scene.add(corps);

const jeu = {
    etat: 'menu', pages: 0, traits: [], lampe: true, panne: 0, temps: 0,
    joueur: { ...versMonde(DEPART), cache: false, court: false, immobile: 0 },
    ombre: new Ombre({ c: 16, l: 10 }),
    montre: 0, faux: 0, // secondes d'apparition forcée / de faux plan « derrière toi »
};
const entrees = new Entrees($('scene'), { lampe: basculerLampe, pause: mettreEnPause });
if (new URLSearchParams(location.search).has('test')) window.jeu = Object.assign(jeu, { entrees });

// ---------- Interface ----------
let minuteurMessage;
function message(texte, duree = 5) {
    $('message').textContent = texte;
    $('message').classList.add('visible');
    clearTimeout(minuteurMessage);
    minuteurMessage = setTimeout(() => $('message').classList.remove('visible'), duree * 1000);
}
/** Attend un clic ou une touche ; ignore les tout premiers instants. */
function continuer() {
    return new Promise((fini) => {
        const debut = performance.now();
        const agir = (e) => {
            if (performance.now() - debut < 500 || e.repeat || e.code === 'Escape') return;
            removeEventListener('pointerdown', agir);
            removeEventListener('keydown', agir);
            fini();
        };
        addEventListener('pointerdown', agir);
        addEventListener('keydown', agir);
    });
}
async function raconter(lignes) {
    $('noir').hidden = false;
    for (const ligne of lignes) {
        const p = $('recit');
        p.textContent = ligne;
        p.classList.remove('apparait'); void p.offsetWidth; p.classList.add('apparait');
        await continuer();
    }
    $('noir').hidden = true;
}
function basculerLampe() {
    if (jeu.etat !== 'jeu') return;
    jeu.lampe = !jeu.lampe;
    son.clic();
}
function jouer() {
    jeu.etat = 'jeu';
    entrees.actif = true;
    entrees.touches.clear();
    document.body.classList.add('en-jeu');
}
function arreter(etat) {
    jeu.etat = etat;
    entrees.actif = false;
    entrees.stick.x = entrees.stick.y = 0;
}
async function mettreEnPause() {
    if (jeu.etat !== 'jeu') return;
    arreter('pause');
    $('pause').hidden = false;
}
$('reprendre').onclick = () => { $('pause').hidden = true; jouer(); entrees.verrouiller(); };
$('btn-lampe').onclick = basculerLampe;

// ---------- Déroulement ----------
$('commencer').onclick = async () => {
    son.demarrerSon();
    $('menu').hidden = true;
    await raconter(INTRO);
    jeu.traits = await demanderDessin(document.body, 'Dessine-moi un ami.');
    son.boiteMusique();
    await raconter(REVEIL);
    changerCorps();
    placerJoueur();
    monde.poserPage(PAGES[0]);
    jouer();
    entrees.verrouiller();
    message('Trouve les 5 pages du journal. Les dessins sur les murs te montrent où il est…', 8);
};

function changerCorps() {
    corps.material.map?.dispose();
    const t = new THREE.CanvasTexture(feuilleVivante(jeu.traits, jeu.pages));
    t.colorSpace = THREE.SRGBColorSpace;
    corps.material.map = corps.material.emissiveMap = t;
    corps.material.needsUpdate = true;
}
function placerJoueur() {
    Object.assign(jeu.joueur, versMonde(DEPART));
    entrees.yaw = Math.PI / 2; entrees.pitch = 0; // face au dessin de la chambre
}
/** Point situé à `d` mètres devant (ou derrière si négatif). */
function devant(d) {
    const pas = Math.sign(d) * 0.2;
    let p = jeu.joueur;
    for (let i = 0; i < Math.abs(d) / 0.2; i++) { // s'arrête au premier obstacle
        const x = p.x - Math.sin(entrees.yaw) * pas, z = p.z - Math.cos(entrees.yaw) * pas;
        const q = collision(x, z, 0.3);
        if (Math.hypot(q.x - x, q.z - z) > 0.01) break;
        p = { x, z };
    }
    return p;
}

async function ramasser() {
    const page = PAGES[jeu.pages];
    arreter('lecture');
    son.papier();
    monde.cacherPage();
    $('page-titre').textContent = page.titre;
    $('page-texte').textContent = page.texte;
    $('page-texte').classList.toggle('lui', jeu.pages === 4);
    $('page').hidden = false;
    await continuer();
    $('page').hidden = true;
    jeu.pages++;
    $('compteur').textContent = `📄 ${jeu.pages} / ${PAGES.length}`;
    monde.ecrireNombre(page.compte);
    changerCorps();
    monde.poserPage(PAGES[jeu.pages] ?? FEUILLE_FIN);
    if (jeu.ombre.mode !== 'chasse') jeu.ombre.eloigner(jeu.joueur);
    jouer();
    entrees.verrouiller();
    message(page.indice, 7);
    frayeur(jeu.pages);
}

/** Une surprise différente après chaque page. */
async function frayeur(n) {
    await attendre(n === 5 ? 1 : 4);
    if (jeu.etat !== 'jeu' || jeu.pages !== n) return;
    if (n === 1) { son.porte(); jeu.panne = 2.5; await attendre(3); son.boiteMusique(); }
    if (n === 2) { jeu.faux = 9; son.respire(); message('Regarde vite un dessin sur un mur.', 4); }
    if (n === 3 || n === 5) {
        jeu.panne = 1.6;
        await attendre(1.6);
        if (jeu.etat !== 'jeu') return;
        jeu.lampe = true; jeu.panne = 0;
        jeu.montre = 0.9;
        jeu.apparition = devant(n === 5 ? 2.2 : 3);
        son.sursaut();
    }
    if (n === 4) { son.porte(); await attendre(1.2); son.porte(); await attendre(1.2); son.porte(); message('96… 97…', 3); }
}

async function attrape() {
    arreter('attrape');
    const cv = $('peur'), ctx = cv.getContext('2d');
    const img = feuilleVivante(jeu.traits, 5);
    cv.width = innerWidth; cv.height = innerHeight;
    cv.hidden = false;
    son.sursaut();
    const debut = performance.now();
    await new Promise((fini) => {
        const dessiner = () => {
            const t = (performance.now() - debut) / 1000;
            if (t > 1.3) { fini(); return; }
            const h = innerHeight * (0.7 + Math.min(1, t * 3) * 0.6), w = h * 0.75, s = 26 * (1 - t / 1.3);
            ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
            ctx.drawImage(img, (cv.width - w) / 2 + (Math.random() - 0.5) * s, (cv.height - h) / 2 + (Math.random() - 0.5) * s, w, h);
            requestAnimationFrame(dessiner);
        };
        dessiner();
    });
    cv.hidden = true;
    await raconter(['« Trouvée ! »', 'Tu te réveilles dans ta chambre. Il recommence à compter…']);
    placerJoueur();
    jeu.lampe = true; jeu.panne = 0; jeu.montre = 0; jeu.faux = 0;
    jeu.ombre.eloigner(jeu.joueur);
    jouer();
    entrees.verrouiller();
    message('Quand il approche : éteins ta lampe et ne bouge plus.', 6);
}

async function finir() {
    arreter('fin');
    document.exitPointerLock?.();
    document.body.classList.remove('en-jeu');
    monde.cacherPage();
    corps.visible = false;
    const pas = setInterval(() => { son.placerSons(jeu.joueur, 0, { x: jeu.joueur.x, z: jeu.joueur.z + 2 }); son.pasPapier(); }, 1100);
    const ami = await demanderDessin(document.body, '« … 100. » Il est juste derrière toi. Dessine-lui un ami.', jeu.traits);
    clearInterval(pas);
    son.boiteMusique(true);
    const cv = $('duo'), ctx = cv.getContext('2d');
    cv.hidden = false;
    const debut = performance.now();
    let anime = true;
    const boucle = () => {
        if (!anime) return;
        const t = (performance.now() - debut) / 1000;
        const fond = ctx.createLinearGradient(0, 0, 0, 500);
        fond.addColorStop(0, '#6f86b5'); fond.addColorStop(1, '#ffd9a0');
        ctx.fillStyle = fond; ctx.fillRect(0, 0, 900, 500);
        [[jeu.traits, 180, 0], [ami, 470, 1.6]].forEach(([traits, x, phase]) => {
            ctx.save();
            ctx.translate(x + 125, 460); ctx.rotate(Math.sin(t * 2.2 + phase) * 0.05);
            ctx.fillStyle = '#f3ecd8'; ctx.fillRect(-125, -340, 250, 334);
            tracer(ctx, traits, -125, -340, 250, 334);
            ctx.restore();
        });
        requestAnimationFrame(boucle);
    };
    boucle();
    await raconter(FIN.slice(0, 5));
    anime = false;
    cv.hidden = true;
    await raconter(FIN.slice(5));
    son.pasPapier();
    $('fin').hidden = false;
}
$('rejouer').onclick = () => location.reload();

// ---------- Boucle ----------
const horloge = new THREE.Clock();
const chrono = { pas: 0, pasAmi: 0, coeur: 0, plan: 0, ambiance: 12, gauche: false, visible: 0 };

function bougerJoueur(dt) {
    const j = jeu.joueur, d = entrees.direction();
    const v = (d.court ? COURSE : VITESSE) * dt;
    const s = Math.sin(entrees.yaw), c = Math.cos(entrees.yaw);
    Object.assign(j, collision(j.x + (d.x * c - d.y * s) * v, j.z + (-d.x * s - d.y * c) * v, 0.35));
    j.court = d.court;
    j.immobile = d.bouge ? 0 : j.immobile + dt;
    j.cache = !jeu.lampe && j.immobile > 0.35;
    if (d.bouge) {
        chrono.pas += dt * (d.court ? 1.6 : 1);
        if (chrono.pas > 0.55) { chrono.pas = 0; son.monPas(); }
    }
    camera.position.set(j.x, OEIL + (d.bouge ? Math.sin(jeu.temps * (d.court ? 13 : 8)) * 0.035 : 0), j.z);
}

function bougerAmi(dt, dist) {
    const o = jeu.ombre, ax = o.x, az = o.z;
    const ev = o.update(dt, jeu.joueur, jeu.pages);
    if (ev === 'repere') { son.repere(); message('Il t’a entendue.', 2.5); }
    if (ev === 'perdu') message('Chut… ne bouge plus.', 3);
    if (ev === 'attrape') { attrape(); return; }
    const vit = Math.hypot(o.x - ax, o.z - az);
    if (vit > 0) {
        chrono.pasAmi += vit;
        if (chrono.pasAmi > 0.75) {
            chrono.pasAmi = 0; chrono.gauche = !chrono.gauche;
            son.pasPapier();
            monde.trace(o.x, o.z, Math.atan2(o.x - ax, o.z - az), chrono.gauche);
        }
    }
    // On ne le voit que par instants quand il chasse, ou quand il est tout près.
    chrono.visible -= dt;
    if (chrono.visible < -0.5) chrono.visible = 0.35 + Math.random() * 0.4;
    jeu.montre -= dt;
    const force = jeu.montre > 0;
    corps.visible = force || dist < 1.9 || (o.mode === 'chasse' && chrono.visible > 0);
    const p = force ? jeu.apparition : o;
    const saccade = Math.floor(jeu.temps * 7); // il bouge comme un dessin animé image par image
    corps.position.set(p.x, 1 + Math.sin(saccade * 2.1) * 0.04, p.z);
    corps.rotation.y = Math.atan2(jeu.joueur.x - p.x, jeu.joueur.z - p.z) + Math.sin(saccade * 1.7) * 0.12;
    corps.rotation.z = Math.sin(saccade * 2.9) * 0.07;
}

function ambiance(dt, dist) {
    const danger = jeu.pages ? Math.max(0, 1 - dist / 9) : 0;
    chrono.coeur -= dt;
    if (danger > 0 && chrono.coeur <= 0) { chrono.coeur = 1.25 - danger * 0.75; son.coeur(0.25 + danger * 0.6); }
    chrono.ambiance -= dt;
    if (chrono.ambiance <= 0) {
        chrono.ambiance = 9 + Math.random() * 14;
        [son.grincement, son.grincement, son.respire, son.boiteMusique][Math.floor(Math.random() * 4)]();
    }
    jeu.panne -= dt;
    // Vacillement doux (pas de flash rapide) quand il est proche.
    const vacille = 1 - danger * 0.55 * (0.5 + 0.5 * Math.sin(jeu.temps * 9));
    torche.intensity = jeu.lampe && jeu.panne <= 0 ? 32 * vacille : 0;
    chrono.plan -= dt; jeu.faux -= dt;
    if (chrono.plan <= 0) {
        chrono.plan = 0.4;
        monde.majPlan(jeu.joueur, jeu.faux > 0 ? devant(-1.5) : jeu.ombre, jeu.traits);
    }
    $('voile').style.opacity = 0.4 + danger * 0.45;
    $('cache').classList.toggle('visible', jeu.joueur.cache);
}

function boucle() {
    requestAnimationFrame(boucle);
    const dt = Math.min(horloge.getDelta(), 0.05);
    if (jeu.etat !== 'jeu') return; // l'image reste figée derrière les écrans
    jeu.temps += dt;
    bougerJoueur(dt);
    const dist = Math.hypot(jeu.joueur.x - jeu.ombre.x, jeu.joueur.z - jeu.ombre.z);
    bougerAmi(dt, dist);
    camera.rotation.set(entrees.pitch, entrees.yaw, 0);
    son.placerSons(jeu.joueur, entrees.yaw, jeu.ombre);
    ambiance(dt, dist);
    monde.animer(jeu.temps, camera);
    renderer.render(scene, camera);
    if (jeu.etat !== 'jeu') return;
    const p = monde.page.position;
    if (monde.page.visible && Math.hypot(jeu.joueur.x - p.x, jeu.joueur.z - p.z) < 1) {
        if (jeu.pages < PAGES.length) ramasser(); else finir();
    }
}
boucle();
