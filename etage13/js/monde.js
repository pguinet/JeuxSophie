// Construit le décor d'un chapitre à partir de son plan.
import * as THREE from 'three';
import { TAILLE as T, DIRS } from './carte.js';

const H = 2.7;
export function toile(w, h, peindre) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    peindre(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}
function salir(c, w, h, n) {
    for (let i = 0; i < n; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * w * 0.18;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(12,9,6,${Math.random() * 0.2})`); g.addColorStop(1, 'rgba(12,9,6,0)');
        c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
}
// Lambert : bien moins coûteux que les matières physiques, pour un rendu proche dans le noir.
const matiere = ({ roughness: _r, metalness: _m, ...o }) => new THREE.MeshLambertMaterial(o);
const mat = (color, plus = {}) => matiere({ color, ...plus });

/** Réunit des maillages en un seul par couleur : beaucoup moins d'appels de dessin. */
export function fusionner(maillages) {
    const lots = new Map();
    for (const o of maillages) {
        const cle = o.material.map || o.material.transparent || o.material.emissive.getHex() ? o.material.uuid : o.material.color.getHex();
        if (!lots.has(cle)) lots.set(cle, []);
        lots.get(cle).push(o);
    }
    return [...lots.values()].map((lot) => {
        const pos = [], nor = [], uv = [], index = [];
        for (const o of lot) {
            const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), base = pos.length / 3;
            for (const [nom, sortie] of [['position', pos], ['normal', nor], ['uv', uv]]) for (const v of geo.attributes[nom].array) sortie.push(v);
            for (const i of geo.index.array) index.push(base + i);
            geo.dispose();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(index);
        const o = new THREE.Mesh(geo, lot[0].material);
        o.castShadow = lot[0].castShadow; o.receiveShadow = lot[0].receiveShadow;
        return o;
    });
}
/** Fusionne les maillages directement contenus dans un groupe (ses sous-groupes restent mobiles). */
function compacter(groupe) {
    const enfants = groupe.children.filter((o) => o.isMesh);
    for (const o of enfants) { o.updateMatrix(); o.matrixWorld.copy(o.matrix); }
    groupe.remove(...enfants);
    groupe.add(...fusionner(enfants));
    for (const o of enfants) o.geometry.dispose();
}

/** Un homme trop grand, en costume, sans visage. */
export function creerRemplacant() {
    const g = new THREE.Group(), costume = mat('#15151b'), peau = mat('#d8d0c4', { roughness: 0.45 });
    const piece = (geo, m, x, y, z, parent = g) => {
        const p = new THREE.Mesh(geo, m);
        p.position.set(x, y, z); p.castShadow = true; parent.add(p);
        return p;
    };
    piece(new THREE.CapsuleGeometry(0.21, 0.6, 4, 12).scale(1, 1, 0.65), costume, 0, 1.45, 0);
    piece(new THREE.BoxGeometry(0.13, 0.36, 0.02), peau, 0, 1.68, 0.135);
    piece(new THREE.BoxGeometry(0.05, 0.4, 0.025), mat('#5c1016'), 0, 1.62, 0.145);
    piece(new THREE.CylinderGeometry(0.055, 0.06, 0.22, 10), peau, 0, 2.0, 0);
    const tete = new THREE.Group(); tete.position.set(0, 2.18, 0); g.add(tete);
    const lisse = new THREE.Group(); tete.add(lisse); // tête sans visage, remplacée quand il crie
    piece(new THREE.SphereGeometry(0.16, 24, 18).scale(0.88, 1.25, 0.95), peau, 0, 0, 0, lisse);
    const creux = mat('#a89e92', { roughness: 0.7 });
    for (const x of [-0.055, 0.055]) piece(new THREE.SphereGeometry(0.035, 12, 8).scale(1, 0.8, 0.3), creux, x, 0.03, 0.138, lisse);
    const membre = (x, y, long, r) => {
        const pivot = new THREE.Group(); pivot.position.set(x, y, 0); g.add(pivot);
        piece(new THREE.CapsuleGeometry(r, long, 4, 8), costume, 0, -long / 2, 0, pivot);
        return pivot;
    };
    const bras = [membre(-0.27, 1.8, 0.95, 0.055), membre(0.27, 1.8, 0.95, 0.055)];
    for (const b of bras) for (let i = -1; i <= 1; i++) piece(new THREE.CapsuleGeometry(0.013, 0.24, 3, 6), peau, i * 0.03, -1.12, 0, b);
    const jambes = [membre(-0.11, 1.05, 0.95, 0.075), membre(0.11, 1.05, 0.95, 0.075)];
    for (const p of [g, lisse, ...bras, ...jambes]) compacter(p);
    g.userData = { tete, lisse, bras, jambes };
    return g;
}

/** Un collègue (visage tourné vers +z). `userData.visage` se cache quand on l'a oublié. */
export function creerCollegue({ habit, cheveux, peau, longs, sansVisage }) {
    const g = new THREE.Group(), tissu = mat(habit), chair = mat(peau, { roughness: 0.6 }), poil = mat(cheveux), sombre = mat('#1b1b22');
    const piece = (geo, m, x, y, z, parent = g) => {
        const p = new THREE.Mesh(geo, m);
        p.position.set(x, y, z); p.castShadow = true; parent.add(p);
        return p;
    };
    piece(new THREE.CapsuleGeometry(0.2, 0.36, 4, 12).scale(1, 1, 0.7), tissu, 0, 1.13, 0);
    piece(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 10), chair, 0, 1.43, 0);
    for (const x of [-0.095, 0.095]) { piece(new THREE.CapsuleGeometry(0.075, 0.68, 4, 8), sombre, x, 0.44, 0); piece(new THREE.BoxGeometry(0.12, 0.07, 0.25), sombre, x, 0.035, 0.04); }
    for (const x of [-0.25, 0.25]) { piece(new THREE.CapsuleGeometry(0.05, 0.42, 4, 8), tissu, x, 1.08, 0).rotation.z = Math.sign(x) * 0.1; piece(new THREE.SphereGeometry(0.05, 10, 8), chair, x * 1.12, 0.79, 0); }
    piece(new THREE.BoxGeometry(0.09, 0.06, 0.01), mat('#efeada'), 0.09, 1.2, 0.145);
    const tete = new THREE.Group(); tete.position.y = 1.6; g.add(tete);
    piece(new THREE.SphereGeometry(0.135, 24, 18).scale(0.92, 1.15, 0.95), chair, 0, 0, 0, tete);
    piece(new THREE.SphereGeometry(0.148, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.95, 1.1, 1), poil, 0, 0.03, -0.015, tete).rotation.x = -0.35;
    if (longs) piece(new THREE.CapsuleGeometry(0.12, 0.2, 4, 12).scale(1, 1, 0.5), poil, 0, -0.08, -0.085, tete);
    const visage = new THREE.Group(); tete.add(visage);
    for (const x of [-0.048, 0.048]) {
        piece(new THREE.SphereGeometry(0.02, 12, 8).scale(1, 0.8, 0.5), mat('#f4f1ea'), x, 0.015, 0.119, visage);
        piece(new THREE.SphereGeometry(0.01, 8, 6), mat('#1a120e'), x, 0.015, 0.128, visage);
        piece(new THREE.BoxGeometry(0.042, 0.008, 0.01), poil, x, 0.05, 0.12, visage);
    }
    piece(new THREE.ConeGeometry(0.014, 0.045, 8), chair, 0, -0.02, 0.134, visage);
    piece(new THREE.BoxGeometry(0.05, 0.009, 0.01), mat('#8a4a45'), 0, -0.07, 0.116, visage);
    visage.visible = !sansVisage;
    for (const p of [g, tete, visage]) compacter(p);
    g.userData = { tete, visage };
    return g;
}
export const CAP_MODELE = { S: 0, E: Math.PI / 2, N: Math.PI, O: -Math.PI / 2 };

export class Monde {
    constructor(scene, chapitre, carte) {
        this.groupe = new THREE.Group();
        scene.add(this.groupe);
        this.carte = carte; this.chapitre = chapitre;
        this.objets = new Map(); // « c,l » -> objet 3D, pour la surbrillance
        this.surlignes = [];
        this.murs(chapitre.theme);
        this.meubles();
        this.lampes = chapitre.lumieres.map(([c, l]) => {
            const tube = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.25), matiere({ color: '#333', emissive: chapitre.couleur }));
            tube.position.set(c * T, H - 0.04, l * T);
            this.groupe.add(tube);
            return { x: c * T, z: l * T, tube, active: !chapitre.eteint };
        });
        // Quatre vraies lumières seulement, prêtées aux lampes les plus proches.
        this.sources = Array.from({ length: 4 }, () => new THREE.PointLight(chapitre.couleur, 0, 9, 1.4));
        this.groupe.add(...this.sources);
        this.lueur = new THREE.PointLight('#ffc400', 0, 3.2);
        this.groupe.add(this.lueur);
        this.collegues = new Map();
        for (const k of chapitre.collegues ?? []) {
            const g = creerCollegue(k), [c, l] = k.pos ?? chapitre.objets[k.id];
            g.position.set(c * T, 0, l * T + (k.decale ?? 0));
            g.rotation.y = CAP_MODELE[k.cap];
            g.visible = !k.absent;
            this.groupe.add(g);
            this.collegues.set(k.id, { ...k, g });
        }
        for (const [c, l, dir] of chapitre.cadres ?? []) this.cadre(c, l, dir);
        this.poussiere();
        this.brillants = new Map();
        for (const [id, couleur] of Object.entries(chapitre.ramassables ?? {})) {
            const [c, l] = chapitre.objets[id];
            const o = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.05), mat(couleur, { emissive: couleur, emissiveIntensity: 0.9 }));
            o.position.set(c * T, 1, l * T);
            this.groupe.add(o);
            this.brillants.set(id, o);
        }
    }

    murs(t) {
        const { largeur: L, hauteur: N } = this.carte;
        const texMur = toile(256, 432, (c, w, h) => {
            c.fillStyle = t.mur; c.fillRect(0, 0, w, h);
            c.fillStyle = 'rgba(0,0,0,.08)';
            if (t.carreaux) { for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 2); for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 2, h); }
            else for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 30, h);
            c.fillStyle = t.bas; c.fillRect(0, h * 0.7, w, h);
            c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, h * 0.7, w, 4); c.fillRect(0, h * 0.95, w, h);
            salir(c, w, h, 22);
        });
        const texSol = toile(256, 256, (c, w, h) => {
            c.fillStyle = t.sol; c.fillRect(0, 0, w, h);
            c.fillStyle = 'rgba(0,0,0,.35)';
            if (t.dalle) { c.fillRect(0, 0, w, 3); c.fillRect(0, 0, 3, h); c.fillRect(0, 128, w, 2); c.fillRect(128, 0, 2, h); }
            else for (let i = 0; i < 6; i++) { c.fillRect(0, i * 43, w, 2); c.fillRect((i * 97) % w, i * 43, 2, 43); }
            salir(c, w, h, 14);
        });
        texSol.wrapS = texSol.wrapT = THREE.RepeatWrapping; texSol.repeat.set(L, N);
        const murs = new THREE.InstancedMesh(new THREE.BoxGeometry(T, H, T), matiere({ map: texMur, roughness: 0.9 }), L * N);
        const m = new THREE.Matrix4();
        let n = 0;
        for (const { c, l, s } of this.carte.cases()) if ('#edDM'.includes(s)) murs.setMatrixAt(n++, m.makeTranslation(c * T, H / 2, l * T));
        murs.count = n; murs.castShadow = murs.receiveShadow = true; murs.frustumCulled = false;
        const geo = new THREE.PlaneGeometry(L * T, N * T);
        const sol = new THREE.Mesh(geo, matiere({ map: texSol, roughness: 0.6 }));
        const plafond = new THREE.Mesh(geo, mat('#77756e'));
        sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true;
        plafond.rotation.x = Math.PI / 2; plafond.position.y = H;
        for (const p of [sol, plafond]) { p.position.x = (L - 1) * T / 2; p.position.z = (N - 1) * T / 2; }
        this.groupe.add(murs, sol, plafond);
    }

    /** Panneau (porte, texte…) collé sur la face visible d'une case-mur. */
    facade(c, l, w, h, y, matiere, dir = null) {
        const [dc, dl] = dir ? DIRS[dir].map((v) => -v) : Object.values(DIRS).find(([a, b]) => this.carte.libre(c + a, l + b));
        const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), matiere);
        p.position.set(c * T + dc * (T / 2 + 0.012), y, l * T + dl * (T / 2 + 0.012));
        p.rotation.y = Math.atan2(dc, dl);
        this.groupe.add(p);
        return p;
    }
    /** Écrit à l'encre sur le mur situé au `dir` de la case (c, l). */
    ecrire(texte, c, l, dir) {
        const [dc, dl] = DIRS[dir];
        const tex = toile(512, 256, (x) => {
            x.textAlign = 'center'; x.fillStyle = '#14080a';
            x.font = `bold ${Math.min(110, 780 / texte.length)}px "Comic Sans MS", cursive`;
            x.fillText(texte, 256, 140);
            for (let i = 0; i < 14; i++) x.fillRect(60 + Math.random() * 390, 128, 2 + Math.random() * 3, 20 + Math.random() * 90);
        });
        this.facade(c + dc, l + dl, 1.55, 0.78, 1.6, matiere({ map: tex, transparent: true }), dir);
    }

    /** Portrait d'employé au visage gratté. */
    cadre(c, l, dir) {
        const [dc, dl] = DIRS[dir];
        const tex = toile(128, 160, (x) => {
            x.fillStyle = '#3a2a1c'; x.fillRect(0, 0, 128, 160);
            x.fillStyle = '#8d8672'; x.fillRect(10, 10, 108, 118);
            x.fillStyle = '#2d2c33'; x.beginPath(); x.ellipse(64, 128, 42, 34, 0, Math.PI, 0); x.fill();
            x.fillStyle = '#b9a58c'; x.beginPath(); x.ellipse(64, 66, 22, 29, 0, 0, 7); x.fill();
            x.strokeStyle = '#e9e2cf'; x.lineWidth = 2;
            for (let i = 0; i < 34; i++) { x.beginPath(); x.moveTo(38 + Math.random() * 52, 36 + Math.random() * 60); x.lineTo(38 + Math.random() * 52, 36 + Math.random() * 60); x.stroke(); }
            x.fillStyle = '#c9b06a'; x.fillRect(34, 136, 60, 14);
        });
        this.facade(c + dc, l + dl, 0.56, 0.7, 1.6, matiere({ map: tex, roughness: 0.6 }), dir);
    }
    poussiere() {
        const n = 700, p = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) p.set([Math.random() * this.carte.largeur * T, Math.random() * H, Math.random() * this.carte.hauteur * T], i * 3);
        const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
        this.grains = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#cfc6b0', size: 0.014, transparent: true, opacity: 0.35 }));
        this.groupe.add(this.grains);
    }

    /** Met en jaune les objets des cases données (les précédents reprennent leur couleur). */
    surligner(cases) {
        for (const { o, origine } of this.surlignes) { o.material.dispose(); o.material = origine; }
        for (const g of this.empruntes ?? []) this.groupe.remove(g);
        this.surlignes = []; this.empruntes = [];
        const jaune = new THREE.Color('#ffc400');
        for (const [c, l] of cases) {
            const perso = [...this.collegues.values()].find((k) => k.g.visible && k.g.position.x === c * T && k.g.position.z === l * T);
            const objet = perso?.g ?? this.objets.get(`${c},${l}`);
            if (!objet) continue;
            // Les meubles sont fondus dans le décor : on repose le leur, en jaune, juste par-dessus.
            const pose = !objet.parent;
            if (pose) { this.groupe.add(objet); this.empruntes.push(objet); }
            objet.traverse((o) => {
                if (!o.isMesh) return;
                const origine = o.material, m = origine.clone();
                m.color.lerp(jaune, perso ? 0 : 0.6); m.emissive.copy(jaune);
                if (pose) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; }
                o.material = m;
                this.surlignes.push({ o, origine, force: perso ? 0.12 : 1 });
            });
        }
        this.lueur.intensity = 0;
        if (cases.length) { this.lueur.position.set(cases[0][0] * T, 1.9, cases[0][1] * T); this.lueur.intensity = 1.5; }
    }

    meubles() {
        const bois = mat('#5a3f2b'), clair = mat('#b8b5a8'), noir = mat('#15151a', { roughness: 0.4 }), tissu = mat('#4d3038'), metal = mat('#7c8488', { metalness: 0.4, roughness: 0.5 }), vert = mat('#2f5a34');
        const eclaire = mat('#0b1a22', { emissive: '#7fc4e8', emissiveIntensity: 0.55 });
        this.ecranTele = mat('#0a0a0c', { emissive: '#a9c6e8', emissiveIntensity: 0 });
        let g;
        const b = (w, h, d, x, y, z, m) => {
            const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
            o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o);
            return o;
        };
        const table = (m) => { b(1.45, 0.06, 0.9, 0, 0.74, 0, m); for (const x of [-0.65, 0.65]) b(0.06, 0.74, 0.8, x, 0.37, 0, noir); };
        const modeles = {
            b: () => { table(bois); b(0.6, 0.4, 0.04, -0.1, 1.05, -0.15, noir); b(0.54, 0.34, 0.01, -0.1, 1.05, -0.125, eclaire); b(0.5, 0.02, 0.17, -0.1, 0.78, 0.15, clair); b(0.2, 0.08, 0.2, 0.5, 0.81, 0, noir); },
            k: () => { b(1.3, 0.9, 1, 0, 0.45, -0.2, bois); b(0.4, 0.5, 0.4, -0.2, 1.15, -0.2, noir); for (const x of [0.2, 0.4]) b(0.1, 0.12, 0.1, x, 0.96, 0, clair); },
            f: () => { b(0.4, 1, 0.4, 0, 0.5, -0.4, clair); b(0.3, 0.4, 0.3, 0, 1.2, -0.4, eclaire); },
            a: () => { b(1.1, 1.5, 0.8, 0, 0.75, 0, metal); for (let i = 0; i < 4; i++) { b(1, 0.33, 0.02, 0, 0.2 + i * 0.37, 0.41, clair); b(0.2, 0.03, 0.04, 0, 0.25 + i * 0.37, 0.43, noir); } },
            c: () => { b(1.1, 0.95, 0.9, 0, 0.48, 0, clair); b(1.05, 0.12, 0.85, 0, 1.03, 0, noir); b(0.3, 0.02, 0.25, -0.3, 1.1, 0.2, eclaire); },
            t: () => table(clair),
            p: () => { b(0.45, 0.5, 0.45, 0, 0.25, 0, bois); for (let i = 0; i < 7; i++) b(0.09, 0.95, 0.02, Math.sin(i) * 0.16, 0.92, Math.cos(i) * 0.16, vert).rotation.set(Math.cos(i) * 0.4, i, -Math.sin(i) * 0.4); },
            l: () => { b(1.4, 0.35, 1.55, 0, 0.2, 0, bois); b(1.35, 0.2, 1.5, 0, 0.45, 0, tissu); b(0.8, 0.13, 0.4, 0, 0.6, -0.5, clair); },
            w: () => { b(1.3, 2.1, 1.1, 0, 1.05, 0, bois); for (const [x, z, w, d] of [[0, 0.56, 0.02, 0.02], [0, -0.56, 0.02, 0.02], [0.66, 0, 0.02, 0.02], [-0.66, 0, 0.02, 0.02]]) b(w, 1.9, d, x, 1.05, z, noir); },
            m: () => { b(0.9, 0.15, 0.6, 0, 0.85, -0.4, clair); b(0.2, 0.8, 0.2, 0, 0.4, -0.5, clair); b(0.7, 0.9, 0.03, 0, 1.6, -0.77, mat('#8fa3ad', { metalness: 0.9, roughness: 0.12 })); },
            v: () => { b(0.45, 0.42, 0.6, 0, 0.21, -0.2, clair); b(0.5, 0.75, 0.2, 0, 0.55, -0.6, clair); },
            y: () => { b(1, 1.9, 0.9, 0, 0.95, -0.2, clair); b(0.04, 0.5, 0.05, 0.38, 1.2, 0.28, noir); },
            i: () => { b(T, 0.88, 1.1, 0, 0.44, -0.2, bois); b(0.65, 0.35, 0.4, 0, 1.06, -0.3, noir); b(0.4, 0.24, 0.01, -0.08, 1.06, -0.09, eclaire); },
            n: () => { b(1.3, 0.5, 0.5, 0, 0.25, -0.4, bois); b(1.2, 0.7, 0.06, 0, 0.9, -0.4, noir); b(1.1, 0.6, 0.01, 0, 0.9, -0.365, this.ecranTele); },
            s: () => { b(T, 0.45, 0.9, 0, 0.23, 0, tissu); b(T, 0.5, 0.22, 0, 0.65, 0.42, tissu); },
            q: () => { b(0.7, 0.6, 0.7, -0.2, 0.3, 0, bois).rotation.y = 0.3; b(0.5, 0.4, 0.5, 0, 0.8, 0, clair).rotation.y = -0.3; },
            x: () => { b(0.8, 1, 0.12, 0, 1.4, -0.7, metal); for (let i = 0; i < 5; i++) b(0.07, 0.14, 0.05, -0.24 + i * 0.12, 1.45, -0.62, noir); },
            g: () => { b(T, 1.05, 1, 0, 0.52, 0, bois); b(T, 1, 0.03, 0, 1.55, 0.3, mat('#9fb8b0', { transparent: true, opacity: 0.3, roughness: 0.1 })); },
            z: () => { for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { b(0.68, 0.48, 1, -0.35 + i * 0.7, 0.26 + j * 0.5, 0, metal); b(0.05, 0.1, 0.03, -0.12 + i * 0.7, 0.26 + j * 0.5, 0.51, noir); } },
            j: () => { b(0.9, 1.7, 0.6, 0, 0.85, 0, metal); b(0.3, 0.12, 0.02, 0, 1.4, -0.31, eclaire); b(0.3, 0.12, 0.02, 0, 1.4, 0.31, eclaire); },
            o: () => { b(0.75, H, 0.75, 0, H / 2, 0, clair); },
            r: () => { b(1.5, 0.07, 0.5, 0, 0.45, 0, bois); for (const x of [-0.6, 0.6]) b(0.07, 0.45, 0.4, x, 0.22, 0, noir); },
            T: () => { b(T, 0.05, T, 0, 0.03, 0, noir); for (const z of [-0.4, 0.4]) b(T, 0.1, 0.08, 0, 0.1, z, metal); },
        };
        const morceaux = [];
        for (const { c, l, s } of this.carte.cases()) {
            if (s in modeles) {
                g = new THREE.Group(); g.position.set(c * T, 0, l * T);
                modeles[s](); g.updateMatrixWorld(true);
                morceaux.push(...g.children);
                this.objets.set(`${c},${l}`, g);
            } else if ('edDM'.includes(s)) {
                const p = toile(128, 224, (x, w, h) => {
                    x.fillStyle = { e: '#7d858a', d: '#4d2f1f', D: '#2c1712', M: '#3d6b62' }[s]; x.fillRect(0, 0, w, h);
                    x.strokeStyle = '#111'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4);
                    if (s === 'e' || s === 'M') { x.fillStyle = '#111'; x.fillRect(62, 0, 4, h); } else { x.fillStyle = '#c9a34a'; x.fillRect(104, 112, 12, 12); }
                    if (s === 'M') { x.fillStyle = '#ffe9a8'; x.fillRect(14, 30, 38, 70); x.fillRect(76, 30, 38, 70); }
                    if (s === 'D') { x.fillStyle = '#c9a34a'; x.font = 'bold 15px serif'; x.textAlign = 'center'; x.fillText('DIRECTION', 64, 60); }
                });
                this.objets.set(`${c},${l}`, this.facade(c, l, 1.25, 2.2, 1.1, matiere({ map: p, roughness: 0.5 })));
            }
        }
        this.groupe.add(...fusionner(morceaux));
    }

    tele(allumee) { this.ecranTele.emissiveIntensity = allumee ? 1.6 : 0; }
    prendre(id) { const o = this.brillants.get(id); if (o) o.visible = false; }
    eclairer(force, temps, joueur) {
        const proches = [];
        this.lampes.forEach((k, i) => {
            const f = k.active ? force * (i % 3 === 1 ? 0.8 + 0.2 * Math.sin(temps * 5 + Math.sin(temps * 2.3) * 3) : 1) : 0;
            k.tube.material.emissiveIntensity = f;
            if (f && joueur) proches.push({ k, f, d: Math.hypot(k.x - joueur.x, k.z - joueur.z) });
        });
        proches.sort((a, b) => a.d - b.d);
        const limite = Math.min(14, proches[4]?.d ?? 14); // fondu avant de changer de lampe
        this.sources.forEach((p, i) => {
            const q = proches[i];
            p.intensity = q ? 12 * q.f * Math.max(0, Math.min(1, (limite - q.d) / 2)) : 0;
            if (q) p.position.set(q.k.x, H - 0.35, q.k.z);
        });
    }
    /** Les collègues suivent la joueuse du regard. */
    regarder(joueur, temps) {
        for (const { g, dos, sansVisage } of this.collegues.values()) {
            if (!g.visible) continue;
            const { tete } = g.userData;
            let a = Math.atan2(joueur.x - g.position.x, joueur.z - g.position.z) - g.rotation.y;
            a = Math.atan2(Math.sin(a), Math.cos(a));
            const limite = sansVisage ? 2.4 : 1.1; // sans visage, le cou tourne beaucoup trop
            const vise = dos ? 0 : Math.max(-limite, Math.min(limite, a));
            tete.rotation.y += (vise - tete.rotation.y) * 0.05;
            tete.rotation.z = sansVisage ? 0.3 : 0;
            g.scale.y = 1 + Math.sin(temps * 1.6 + g.position.x) * 0.004;
        }
    }
    animer(temps) {
        const pouls = 0.35 + 0.2 * Math.sin(temps * 3.5);
        for (const { o, force } of this.surlignes) o.material.emissiveIntensity = pouls * force;
        this.grains.position.set(Math.sin(temps * 0.13) * 0.5, Math.sin(temps * 0.21) * 0.1, Math.cos(temps * 0.11) * 0.5);
        for (const o of this.brillants.values()) { o.rotation.y = temps * 1.5; o.position.y = 1 + Math.sin(temps * 2) * 0.07; }
    }
    detruire() {
        this.surligner([]);
        for (const g of this.objets.values()) if (!g.parent) g.traverse((o) => o.geometry?.dispose());
        this.groupe.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
        this.groupe.removeFromParent();
    }
}
