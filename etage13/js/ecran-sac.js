// L'écran du sac : objets rangés dans des cases, et l'objet choisi en grand, en 3D, qu'on tourne à la souris.
import * as THREE from 'three';
import { OBJETS } from './sac.js';
import { creerObjet } from './objets.js';

const $ = (id) => document.getElementById(id);
const CASES = 12, INCLINE = 0.28;

export class EcranSac {
    /** `infos()` : prénom et fond de tasse actuels ; `utiliser(id)` : bouton d'action. */
    constructor(renderer, environnement, { infos, utiliser }) {
        this.renderer = renderer; this.infos = infos;
        this.scene = new THREE.Scene();
        this.scene.environment = environnement; this.scene.environmentIntensity = 1.7;
        this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20); this.camera.position.z = 4.4;
        const lumiere = (couleur, force, x, y, z) => { const l = new THREE.DirectionalLight(couleur, force); l.position.set(x, y, z); this.scene.add(l); };
        lumiere('#ffe2b8', 2.6, -2, 2.5, 3.5); lumiere('#86a9ff', 2.2, 3, 1.5, -2.5); lumiere('#fff', 0.5, 2, -1, 3);
        this.uni = new THREE.Color('#16181d');
        this.photo = document.createElement('canvas'); this.photo.width = 640; this.photo.height = 360;
        this.flou = new THREE.CanvasTexture(this.photo); this.flou.colorSpace = THREE.SRGBColorSpace;
        this.modeles = new Map(); this.vignettes = new Map();
        this.tour = 0; this.penche = INCLINE; this.visee = 0; this.ouvert = false;
        $('sac-action').onclick = () => utiliser(this.choisi);
        $('sac-retourner').onclick = () => { this.visee = Math.round(this.visee / Math.PI) * Math.PI + Math.PI; this.penche = 0.05; this.libre = 0; this.montrerDos(); };
        const zone = $('sac');
        zone.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) this.glisse = { x: e.clientX, y: e.clientY }; });
        addEventListener('pointermove', (e) => {
            if (!this.glisse) return;
            this.visee += (e.clientX - this.glisse.x) * 0.01; this.tour = this.visee;
            this.penche = Math.max(-1.3, Math.min(1.3, this.penche + (e.clientY - this.glisse.y) * 0.01));
            this.glisse = { x: e.clientX, y: e.clientY }; this.libre = 0;
            this.montrerDos();
        });
        for (const fin of ['pointerup', 'pointercancel']) addEventListener(fin, () => { this.glisse = null; });
    }
    modele(id) {
        if (!this.modeles.has(id)) this.modeles.set(id, creerObjet(id, this.infos()));
        return this.modeles.get(id);
    }
    /** À refaire au prochain affichage (le prénom s'efface, le café baisse…). */
    oublier(id) {
        this.modeles.get(id)?.traverse((o) => { o.geometry?.dispose(); if (o.isMesh) { o.material.map?.dispose(); o.material.dispose(); } });
        this.modeles.delete(id); this.vignettes.delete(id);
    }
    seul(id) {
        if (this.pose) this.scene.remove(this.pose);
        this.pose = this.modele(id); this.scene.add(this.pose);
        return this.pose;
    }
    /** Petite image de l'objet, prise avec le moteur 3D du jeu. */
    vignette(id) {
        if (this.vignettes.has(id)) return this.vignettes.get(id);
        const r = this.renderer, c = Math.min(220, innerWidth, innerHeight), px = c * r.getPixelRatio(), avant = this.pose;
        this.scene.background = this.uni;
        this.camera.clearViewOffset(); this.camera.aspect = 1; this.camera.position.z = 3.9; this.camera.updateProjectionMatrix();
        const o = this.seul(id); o.rotation.set(INCLINE, -0.35, 0); o.userData.interieur.children[0]?.userData.animer?.(1.7, 0.8);
        r.setViewport(0, 0, c, c); r.setScissor(0, 0, c, c); r.setScissorTest(true);
        r.render(this.scene, this.camera);
        const image = document.createElement('canvas'); image.width = image.height = 220;
        image.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - px, px, px, 0, 0, 220, 220);
        r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight);
        this.scene.remove(o); this.pose = avant; if (avant) this.scene.add(avant);
        const url = image.toDataURL();
        this.vignettes.set(id, url);
        return url;
    }
    /** `dessiner` redessine le jeu, dont une photo floue sert de fond. */
    ouvrir(sac, dessiner) {
        this.sac = sac;
        for (const id of sac.liste()) this.vignette(id);
        dessiner();
        const c = this.photo.getContext('2d'); c.filter = 'blur(9px) brightness(.42) saturate(.7)'; c.drawImage(this.renderer.domElement, -20, -12, 680, 384);
        this.flou.needsUpdate = true;
        this.ouvert = true; $('sac').hidden = false;
        this.choisir(sac.nombre(this.choisi) ? this.choisi : sac.liste().at(-1));
    }
    fermer() { this.ouvert = false; this.glisse = null; $('sac').hidden = true; }
    ranger() {
        const ids = this.sac.liste();
        $('sac-cases').replaceChildren(...Array.from({ length: Math.max(CASES, ids.length) }, (_, i) => {
            const id = ids[i], b = document.createElement(id ? 'button' : 'div');
            b.className = 'case';
            if (!id) return b;
            const image = document.createElement('img'), n = this.sac.nombre(id);
            image.src = this.vignette(id); image.alt = this.nom(id); image.draggable = false; b.append(image);
            if (n > 1) { const s = document.createElement('span'); s.textContent = `×${n}`; b.append(s); }
            b.classList.toggle('choisie', id === this.choisi);
            b.onclick = () => this.choisir(id);
            return b;
        }));
    }
    nom(id) { return OBJETS[id].nom.replaceAll('{nom}', this.infos().prenom); }
    choisir(id) {
        this.choisi = id; this.tour = -0.9; this.visee = -0.3; this.penche = INCLINE; this.libre = 0; this.arrive = 0;
        this.ranger();
        this.seul(id);
        const { action, dos } = OBJETS[id];
        $('sac-nom').textContent = this.nom(id);
        $('sac-action').textContent = action ?? 'Prendre en main';
        $('sac-retourner').hidden = !dos;
        this.montrerDos();
    }
    /** Flèches : objet suivant ou précédent. */
    deplacer(d) { const ids = this.sac.liste(); this.choisir(ids[(ids.indexOf(this.choisi) + d + ids.length) % ids.length]); }
    montrerDos() {
        const { texte, dos } = OBJETS[this.choisi];
        $('sac-texte').textContent = dos && Math.cos(this.visee) < 0 ? dos : texte;
    }
    dessiner(temps, dt) {
        const o = this.pose, large = innerWidth > innerHeight * 1.1, w = innerWidth, h = innerHeight;
        this.libre += dt; this.arrive = Math.min(1, this.arrive + dt * 3.5);
        this.tour += (this.visee - this.tour) * Math.min(1, dt * 7);
        o.rotation.set(this.penche, this.tour + (this.glisse ? 0 : Math.sin(temps * 0.7) * 0.12), 0);
        o.position.y = Math.sin(temps * 1.1) * 0.03; o.scale.setScalar(0.75 + 0.25 * (1 - (1 - this.arrive) ** 3));
        o.userData.interieur.children[0]?.userData.animer?.(temps, 0.8);
        this.scene.background = this.flou;
        this.camera.aspect = w / h; this.camera.setViewOffset(w, h, large ? w * 0.23 : 0, large ? h * 0.13 : h * 0.24, w, h);
        this.camera.position.z = large ? 5 : 4.4 * Math.max(1.35, 0.95 * h / w);
        this.renderer.render(this.scene, this.camera);
    }
}
