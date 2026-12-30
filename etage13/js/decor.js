// Murs, sols, plafonds, fenêtres, lampes et objets accrochés.
import * as THREE from 'three';
import { TAILLE as T, DIRS } from './carte.js';
import { mat, photo, toile, boiteRonde, hasardFixe } from './matieres.js';
import { poser } from './modeles.js';

export const H = 2.7;
const DUR = '#edDM';

function ville(chaud) {
    const h = hasardFixe(7);
    return toile(512, 512, (c, w, k) => {
        const g = c.createLinearGradient(0, 0, 0, k);
        g.addColorStop(0, '#060b1c'); g.addColorStop(1, chaud ? '#3a2438' : '#1c3350'); c.fillStyle = g; c.fillRect(0, 0, w, k);
        for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,255,255,${h() * 0.5})`; c.fillRect(h() * w, h() * 200, 2, 2); }
        c.fillStyle = '#e9e6d6'; c.beginPath(); c.arc(390, 130, 26, 0, 7); c.fill(); c.fillStyle = '#0a1124'; c.beginPath(); c.arc(379, 124, 24, 0, 7); c.fill();
        for (const [n, couleur, haut] of [[14, '#101a30', 230], [11, '#0a1122', 310]]) for (let i = 0; i < n; i++) {
            const x = i * w / n - 8, l = w / n + h() * 20, y = haut + h() * 130;
            c.fillStyle = couleur; c.fillRect(x, y, l, k);
            for (let a = x + 5; a < x + l - 6; a += 9) for (let b = y + 8; b < k; b += 12) if (h() < 0.28) {
                c.fillStyle = ['#ffd68a', '#ffe9bd', '#9cc7ff', '#ffb35c'][Math.floor(h() * 4)]; c.globalAlpha = 0.3 + h() * 0.6; c.fillRect(a, b, 5, 6); c.globalAlpha = 1;
            }
        }
    });
}
function dalles() {
    const h = hasardFixe(5);
    const t = toile(512, 512, (c, w, k) => {
        c.fillStyle = '#c9cfcf'; c.fillRect(0, 0, w, k);
        for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(40,40,40,${h() * 0.45})`; c.fillRect(h() * w, h() * k, 1 + h() * 3, 1 + h() * 2); }
        const lignes = (positions, couleur, l) => { c.strokeStyle = couleur; c.lineWidth = l; for (const a of positions) { c.beginPath(); c.moveTo(a, 0); c.lineTo(a, k); c.moveTo(0, a); c.lineTo(w, a); c.stroke(); } };
        lignes([0, 256, 512], '#eef0ee', 9); lignes([5, 251, 261, 507], 'rgba(0,0,0,.45)', 2);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / T, 1 / T);
    return t;
}
function affiche(titre, couleur, texte) {
    return toile(256, 360, (c, w, h) => {
        c.fillStyle = '#e6e2d3'; c.fillRect(0, 0, w, h); c.fillStyle = couleur; c.fillRect(12, 12, w - 24, 210);
        c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(128, 95, 34, 0, 7); c.fill(); c.beginPath(); c.ellipse(128, 222, 66, 84, 0, Math.PI, 0); c.fill();
        c.fillStyle = '#26282c'; c.textAlign = 'center'; c.font = 'bold 27px sans-serif'; c.fillText(titre, 128, 264, 230);
        c.font = '18px sans-serif'; texte.forEach((l, i) => c.fillText(l, 128, 298 + i * 26, 230));
    });
}
const AFFICHES = [
    ['LE SOURIRE', '#3f6f8f', ['fait partie', 'du travail.']], ['ENSEMBLE', '#5d6b45', ['on n’oublie', 'personne.']],
    ['MINUIT', '#7a3a3a', ['Merci d’être', 'déjà parti.']], ['PORTÉ DISPARU', '#4a4a52', ['L’avez-vous vu ?', '…']],
];

export class Decor {
    constructor(chapitre, carte, morceaux) {
        this.carte = carte; this.theme = chapitre.theme; this.morceaux = morceaux;
        this.murs(); this.sols();
    }
    dur(c, l) { const s = this.carte.plan[l]?.[c]; return !s || DUR.includes(s); }
    ajouter(geo, m, matrice, ombre = false) {
        const o = new THREE.Mesh(geo, m);
        o.applyMatrix4(matrice); o.updateMatrixWorld(); o.castShadow = ombre; o.receiveShadow = true;
        this.morceaux.push(o);
        return o;
    }
    murs() {
        const t = this.theme;
        const haut = photo(t.murPhoto, t.mur, t.murTaille ?? 2), bas = t.basPhoto ? photo(t.basPhoto, t.bas, t.basTaille ?? 1.6) : mat(t.bas, 0.42, { vertexColors: true });
        const plinthe = mat(t.plinthe, 0.4), baguette = mat(t.baguette, 0.35);
        const vitre = t.fenetres && new THREE.MeshBasicMaterial({ map: ville(t.maison) }), alu = mat(t.maison ? '#5b4636' : '#c2cace', 0.35), store = mat('#d5dcdd', 0.6);
        const M = (x, y, z, face) => new THREE.Matrix4().makeTranslation(x, y, z).premultiply(face);
        for (const { c, l } of this.carte.cases()) {
            if (!this.dur(c, l)) continue;
            for (const [dc, dl] of Object.values(DIRS)) {
                if (c + dc < 0 || l + dl < 0 || this.dur(c + dc, l + dl)) continue;
                const face = new THREE.Matrix4().makeRotationY(Math.atan2(dc, dl)).setPosition(c * T + dc * T / 2, 0, l * T + dl * T / 2);
                // Coins sombres : là où un autre mur touche cette face (gauche puis droite, vu de face).
                const coin = [-1, 1].map((s) => this.dur(c + dc + s * dl, l + dl - s * dc));
                const depart = (dc ? -l * dc : c * dl) * T;
                const panneau = (y0, y1, m, z) => {
                    const geo = new THREE.PlaneGeometry(T, y1 - y0, 4, 5), p = geo.attributes.position, uv = geo.attributes.uv, teinte = [];
                    for (let i = 0; i < p.count; i++) {
                        const x = p.getX(i), y = p.getY(i) + (y0 + y1) / 2;
                        uv.setXY(i, x + depart, y);
                        const f = Math.min(1, 0.4 + y * 1.6, 0.45 + (H - y) * 1.3) * (coin[0] ? Math.min(1, 0.55 + (x + T / 2) * 1.2) : 1) * (coin[1] ? Math.min(1, 0.55 + (T / 2 - x) * 1.2) : 1);
                        teinte.push(f, f, f);
                    }
                    geo.setAttribute('color', new THREE.Float32BufferAttribute(teinte, 3));
                    this.ajouter(geo, m, M(0, (y0 + y1) / 2, z, face), true);
                };
                const barre = (w, h, d, x, y, z, m) => this.ajouter(boiteRonde(w, h, d, 0.006), m, M(x, y, z, face));
                panneau(0, H, haut, 0);
                if (this.carte.plan[l][c] !== '#') continue; // une porte : pas de moulures devant
                panneau(0, 0.95, bas, 0.01);
                barre(T, 0.12, 0.035, 0, 0.06, 0.02, plinthe); barre(T, 0.045, 0.04, 0, 0.96, 0.02, baguette); barre(T, 0.07, 0.05, 0, H - 0.035, 0.025, baguette);
                if (t.lambris) for (const x of [-0.8, 0]) barre(0.05, 0.86, 0.03, x, 0.5, 0.016, baguette);
                // Fenêtres sur la façade nord, là où rien n'est posé contre le mur.
                if (t.fenetres && l === 0 && this.carte.libre(c, 1) && c % 2) {
                    this.ajouter(new THREE.PlaneGeometry(1.36, 1.3), vitre, M(0, 1.75, 0.03, face));
                    for (const x of [-0.68, 0, 0.68]) barre(0.05, 1.36, 0.08, x, 1.75, 0.05, alu);
                    for (const y of [1.09, 2.41]) barre(1.42, 0.06, 0.1, 0, y, 0.05, alu);
                    barre(1.5, 0.04, 0.2, 0, 1.05, 0.1, alu);
                    for (let i = 0; i < 9; i++) barre(1.34, 0.008, 0.045, 0, 2.37 - i * 0.045, 0.1, store);
                }
            }
        }
    }
    sols() {
        const t = this.theme, n = 4;
        const etage = (y, m, sens, poids) => {
            const pos = [], nor = [], uv = [], teinte = [], index = [];
            for (const { c, l } of this.carte.cases()) {
                if (this.dur(c, l)) continue;
                const base = pos.length / 3;
                for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
                    const x = (c - 0.5 + i / n) * T, z = (l - 0.5 + j / n) * T;
                    let f = 1; // ombre douce au pied des murs et sous les meubles
                    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
                        const p = poids(c + a, l + b);
                        if (!p) continue;
                        const demi = p === 1 ? T / 2 : T / 2 - 0.25;
                        const d = Math.hypot(Math.max(0, Math.abs(x - (c + a) * T) - demi), Math.max(0, Math.abs(z - (l + b) * T) - demi));
                        f = Math.min(f, 1 - p * 0.65 * Math.max(0, 1 - d / 0.5));
                    }
                    pos.push(x, y, z); nor.push(0, sens, 0); uv.push(x, -z); teinte.push(f, f, f);
                }
                for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
                    const k = base + j * (n + 1) + i, s = k + n + 1;
                    index.push(...(sens > 0 ? [k, s, k + 1, k + 1, s, s + 1] : [k, k + 1, s, k + 1, s + 1, s]));
                }
            }
            const geo = new THREE.BufferGeometry();
            for (const [nom, v, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', teinte, 3]]) geo.setAttribute(nom, new THREE.Float32BufferAttribute(v, k));
            geo.setIndex(index);
            this.ajouter(geo, m, new THREE.Matrix4());
        };
        etage(0, photo(t.solPhoto, t.sol, t.solTaille ?? 2), 1, (c, l) => (this.dur(c, l) ? 1 : this.carte.libre(c, l) ? 0 : 0.85));
        const plafond = t.dalles ? mat(t.plafond, 0.95, { map: dalles(), vertexColors: true }) : photo('painted_plaster_wall', t.plafond, 2.5);
        etage(H, plafond, -1, (c, l) => (this.dur(c, l) ? 0.9 : 0));
    }
    /** Lampe au plafond ; renvoie la pièce lumineuse et son halo. */
    lampe(parent, x, z, couleur) {
        const g = new THREE.Matrix4().makeTranslation(x, 0, z), k = (geo, m, a, y, b = 0) => this.ajouter(geo, m, new THREE.Matrix4().makeTranslation(a, y, b).premultiply(g));
        const lumiere = new THREE.MeshStandardMaterial({ color: '#333', emissive: couleur, emissiveIntensity: 1 });
        let tube, bas = H - 0.12;
        if (this.theme.maison) { // suspension avec abat-jour
            k(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), mat('#2a2320', 0.5), 0, H - 0.015); k(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), mat('#2a2320', 0.5), 0, H - 0.17);
            k(new THREE.CylinderGeometry(0.08, 0.2, 0.17, 28, 1, true), mat('#a8895f', 0.8, { side: THREE.DoubleSide, emissive: '#6b4522', emissiveIntensity: 0.25 }), 0, H - 0.38);
            tube = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), lumiere); bas = H - 0.43;
        } else {
            k(boiteRonde(1.3, 0.05, 0.42, 0.01), mat('#dfe4e4', 0.4), 0, H - 0.02);
            for (let i = -5; i <= 5; i++) k(boiteRonde(0.008, 0.03, 0.34, 0.003), mat('#f4f6f6', 0.3), i * 0.11, H - 0.06);
            tube = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.01, 0.34), lumiere); bas = H - 0.05;
        }
        tube.position.set(x, bas, z);
        this.halo ??= toile(128, 128, (c) => { const d = c.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, 'rgba(255,255,255,.5)'); d.addColorStop(0.3, 'rgba(255,255,255,.13)'); d.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = d; c.fillRect(0, 0, 128, 128); });
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color: couleur, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
        halo.scale.set(this.theme.maison ? 1.3 : 2.2, 1.2, 1); halo.position.set(x, bas - 0.1, z);
        parent.add(tube, halo);
        return { tube, halo };
    }
    /** Objets accrochés au mur ou posés contre lui : [genre, colonne, ligne, mur]. */
    accrocher(liste) {
        for (const [genre, c, l, dir] of liste ?? []) {
            const [dc, dl] = DIRS[dir], g = new THREE.Group();
            g.position.set((c + dc / 2) * T, 0, (l + dl / 2) * T); g.rotation.y = Math.atan2(-dc, -dl);
            const plan = (w, h, y, z, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(0, y, z); g.add(o); };
            const boite = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(boiteRonde(w, h, d), m); o.position.set(x, y, z); g.add(o); };
            if (genre === 'horloge') poser(g, 'wall_clock', 0, 2.05, 0.02, { taille: 1.25, ombre: false });
            else if (genre === 'extincteur') { poser(g, 'korean_fire_extinguisher_01', 0, 0, 0.22, { taille: 0.9 }); poser(g, 'fire_alarm', 0, 1.5, 0.01, { taille: 1.3, ombre: false }); }
            else if (genre === 'etagere') {
                poser(g, 'wooden_bookshelf_worn', 0, 0, 0.32, { taille: [0.95, 1, 0.8] });
                const h = hasardFixe(c * 31 + l + 5);
                for (const y of [0.11, 0.385, 0.66, 0.955, 1.27, 1.655]) for (let x = -0.55; x < 0.5;) { // des livres, avec des trous
                    const e = 0.025 + h() * 0.035, k = 0.17 + h() * 0.06;
                    if (h() < 0.8) boite(e, k, 0.17, x + e / 2, y + k / 2, 0.36, mat(['#6e2f2b', '#2f4a5f', '#4c5638', '#8a7440', '#39313f', '#b3a689'][Math.floor(h() * 6)], 0.75));
                    x += e + 0.002;
                }
            }
            else if (genre === 'commode') { poser(g, 'drawer_cabinet', 0, 0, 0.27); poser(g, 'alarm_clock_01', 0.1, 1.05, 0.3, { taille: 1.2, ombre: false }); }
            else if (genre === 'panneau') poser(g, 'WetFloorSign_01', 0.3, 0, 0.45, { tour: 0.5 });
            else if (genre === 'fauteuil') poser(g, 'modern_arm_chair_01', 0, 0, 0.5, { tour: 0.2, taille: 0.85 });
            else if (genre === 'cartons') { poser(g, 'cardboard_box_01', -0.25, 0.26, 0.32, { tour: 0.2, taille: 1.4 }); poser(g, 'cardboard_box_01', -0.2, 0.7, 0.3, { tour: -0.3 }); poser(g, 'trashbag', 0.35, 0, 0.3, { taille: 0.9 }); }
            else if (genre === 'poubelle') poser(g, 'metal_trash_can', 0, 0.05, 0.35, { taille: 0.65 });
            else if (genre === 'miroir') poser(g, 'ornate_mirror_01', 0, 1.65, 0.03, { taille: 1.25, ombre: false });
            else if (genre === 'tableau') { // tableau blanc
                boite(1.4, 0.9, 0.03, 0, 1.6, 0.03, mat('#aab2b6', 0.35)); boite(1.2, 0.03, 0.07, 0, 1.15, 0.06, mat('#aab2b6', 0.35));
                plan(1.32, 0.82, 1.6, 0.047, mat('#fff', 0.25, { map: toile(512, 320, (x, w, h) => {
                    x.fillStyle = '#eef1f0'; x.fillRect(0, 0, w, h); x.font = '30px "Comic Sans MS", cursive'; x.fillStyle = '#2b5fa8'; x.fillText('Équipe de nuit', 30, 50);
                    x.fillStyle = '#333'; ['Samir', 'Jeanne', 'Hugo'].forEach((n, i) => x.fillText(`• ${n}`, 50, 105 + i * 44)); x.fillStyle = 'rgba(60,60,60,.28)'; x.fillText('• Cami', 50, 237);
                    x.strokeStyle = '#c0392b'; x.lineWidth = 4; x.strokeRect(300, 70, 170, 150); x.fillStyle = '#c0392b'; x.fillText('MINUIT', 330, 130); x.fillText('= PARTIR', 312, 175);
                }) }));
            } else if (genre === 'radiateur') { for (let i = 0; i < 9; i++) boite(0.09, 0.6, 0.1, -0.44 + i * 0.11, 0.42, 0.1, mat('#cfd4d2', 0.4)); }
            else if (genre === 'sortie') { boite(0.5, 0.2, 0.05, 0, 2.38, 0.04, mat('#1d2b22', 0.5)); plan(0.46, 0.17, 2.38, 0.067, mat('#000', 0.5, { emissive: '#46ff8e', emissiveIntensity: 0.8, emissiveMap: toile(256, 96, (x) => { x.fillStyle = '#123'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#fff'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.fillText('SORTIE', 128, 68); }) })); }
            else { // affiche
                const [titre, couleur, texte] = AFFICHES[(c + l) % AFFICHES.length];
                boite(0.62, 0.86, 0.02, 0, 1.62, 0.02, mat('#2b2622', 0.4)); plan(0.56, 0.8, 1.62, 0.032, mat('#fff', 0.55, { map: affiche(titre, couleur, texte) }));
            }
            g.updateMatrixWorld(true);
            for (const o of g.children) { o.receiveShadow = true; }
            this.morceaux.push(...g.children);
        }
    }
}
