// Les meubles de chaque lettre du plan : vrais objets 3D + pièces fabriquées (écrans, tasses, papiers…).
import * as THREE from 'three';
import { TAILLE as T } from './carte.js';
import { mat, toile, boiteRonde, anneaux, hasardFixe } from './matieres.js';
import { geoAnse, geoTasse } from './objets.js';
import { poser } from './modeles.js';

const H = 2.7, PI = Math.PI;
/** Meubles tournés vers une case libre (les autres font toujours face au sud). */
export const ORIENTES = 'wajzxgcfk';

function peindreEcran(genre, h) {
    return toile(512, 320, (c, w, k) => {
        c.fillStyle = ['#123a5e', '#e9eef0', '#0c1613'][genre]; c.fillRect(0, 0, w, k);
        if (genre === 0) {
            c.fillStyle = '#f3f6f8'; c.fillRect(70, 40, 370, 230); c.fillStyle = '#285f8f'; c.fillRect(70, 40, 370, 26);
            c.fillStyle = '#33414a'; c.font = 'bold 25px sans-serif'; c.fillText('MOREL & FILS', 95, 108);
            c.fillStyle = '#8a979e'; for (let a = 0; a < 6; a++) c.fillRect(95, 130 + a * 21, 150 + h() * 170, 8);
            c.fillStyle = '#0a1d30'; c.fillRect(0, 296, w, 24);
        } else if (genre === 1) {
            c.fillStyle = '#2d6b4f'; c.fillRect(0, 0, w, 28);
            for (let a = 0; a < 13; a++) for (let b = 0; b < 7; b++) {
                c.strokeStyle = '#b9c4c6'; c.strokeRect(b * 73, 28 + a * 22, 73, 22);
                c.fillStyle = '#3a4a50'; if (h() < 0.7) c.fillRect(b * 73 + 8, 36 + a * 22, 20 + h() * 38, 6);
            }
        } else {
            c.fillStyle = '#53d98a'; c.font = '17px monospace';
            for (let a = 0; a < 13; a++) c.fillText(a === 8 ? '> CAMILLE ROUX : INTROUVABLE' : `> ${'0123456789ABCDEF'.repeat(3).slice(h() * 20, 24 + h() * 18)}`, 18, 28 + a * 22);
        }
    });
}
const clavier = () => toile(256, 96, (c, w, h) => {
    c.fillStyle = '#20242a'; c.fillRect(0, 0, w, h);
    for (let a = 0; a < 5; a++) for (let b = 0; b < 14; b++) { c.fillStyle = '#4a525b'; c.fillRect(6 + b * 17.6, 6 + a * 17.6, 14, 14); c.fillStyle = '#69737d'; c.fillRect(7 + b * 17.6, 7 + a * 17.6, 12, 10); }
});
const papier = (h) => toile(128, 180, (c, w, k) => {
    c.fillStyle = '#efece0'; c.fillRect(0, 0, w, k); c.fillStyle = '#333'; c.fillRect(12, 14, 60, 9);
    c.fillStyle = '#8a8a86'; for (let i = 0; i < 14; i++) c.fillRect(12, 36 + i * 9, 70 + h() * 34, 3);
});

export class Mobilier {
    constructor(theme) {
        this.h = hasardFixe(11); this.theme = theme; this.vieux = !!theme.vieux; this.n = 0;
        this.fumants = []; // là où monte de la vapeur
        this.cafe = mat('#24140b', 0.12, {});
        this.ecrans = [0, 1, 2].map((i) => new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.2, emissive: '#fff', emissiveIntensity: 0.75, emissiveMap: peindreEcran(i, this.h) }));
        this.eteint = mat('#0b0e11', 0.15);
        this.touches = mat('#fff', 0.6, { map: clavier() });
        this.feuille = mat('#fff', 0.9, { map: papier(this.h) });
        this.led = mat('#0b1a22', 0.3, { emissive: '#7fc4e8', emissiveIntensity: 0.8 });
        this.rouge = mat('#200', 0.3, { emissive: '#ff3a2a', emissiveIntensity: 1 });
        this.ecranTele = mat('#0a0a0c', 0.12, { emissive: '#a9c6e8', emissiveIntensity: 0 });
        this.verre = mat('#a9c4c0', 0.08, { transparent: true, opacity: 0.22 });
        this.miroir = mat('#7f959c', 0.06, { metalness: 0.9 });
        this.eau = mat('#8ec5e6', 0.08, { transparent: true, opacity: 0.55 });
        this.noir = mat('#1a1c20', 0.35); this.gris = mat('#3a3f46', 0.4); this.blanc = mat('#d9dcd8', 0.35); this.creme = mat('#c9c6b8', 0.5);
        this.chrome = mat('#aab2b6', 0.25, { metalness: 0.75 }); this.tole = mat('#5f7178', 0.45, { metalness: 0.35 });
        this.bois = mat('#5a3f2b', 0.55); this.boisClair = mat('#8a6a4a', 0.55); this.trou = mat('#0a0b0d', 0.9);
    }
    /** Ajoute dans `g` le meuble de lettre `s`. */
    monter(s, g) {
        this.g = g; this.n++;
        this[`_${s}`]();
        // Une surface posée ou transparente ne projette pas d'ombre.
        for (const o of g.children) if (o.material.transparent) o.castShadow = false;
    }
    piece(geo, m, x, y, z, ombre = true) {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z); o.castShadow = ombre; o.receiveShadow = true;
        this.g.add(o);
        return o;
    }
    b(w, h, d, x, y, z, m, r = 0.012) { return this.piece(boiteRonde(w, h, d, r), m, x, y, z, Math.max(w, h, d) > 0.3); }
    cyl(a, b, h, x, y, z, m, n = 20) { return this.piece(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z, h > 0.3); }
    plan(w, h, x, y, z, m) { return this.piece(new THREE.PlaneGeometry(w, h), m, x, y, z, false); }
    aplat(w, h, x, y, z, m, tour = 0) { const o = this.plan(w, h, x, y, z, m); o.rotation.set(-PI / 2, 0, tour); return o; }
    o(id, x, y, z, tour = 0, taille = 1, ombre = true) { poser(this.g, id, x, y, z, { tour, taille, ombre }); }
    tasse(x, y, z, couleur = ['#b5483c', '#e3ddcc', '#3f6f8f', '#d9a441'][this.n % 4]) {
        const m = mat(couleur, 0.25);
        this.piece(geoTasse(22), m, x, y, z, false); this.piece(geoAnse(), m, x, y, z, false);
        this.disque(0.0366, x, y + 0.078, z, this.cafe);
    }
    disque(r, x, y, z, m) { const o = this.piece(new THREE.CircleGeometry(r, 24), m, x, y, z, false); o.rotation.x = -PI / 2; return o; }
    /** Cafetière à filtre, chaude, avec sa verseuse en verre. */
    cafetiere(x, y, z) {
        const tour = (pts, m, dx = 0, dz = 0) => this.piece(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 36), m, x + dx, y, z + dz, false);
        this.b(0.26, 0.05, 0.34, x, y + 0.025, z, this.noir, 0.02); this.b(0.25, 0.4, 0.12, x, y + 0.23, z - 0.11, this.noir, 0.025); this.b(0.26, 0.13, 0.32, x, y + 0.405, z, this.noir, 0.03);
        this.b(0.262, 0.012, 0.322, x, y + 0.345, z, this.chrome, 0.004); this.b(0.18, 0.006, 0.02, x, y + 0.473, z + 0.03, this.gris, 0.002);
        tour([[0.075, 0.05], [0.08, 0.052], [0.08, 0.058], [0, 0.059]], this.chrome, 0, 0.05); // plaque chauffante
        tour([[0.05, 0.34], [0.045, 0.3], [0.014, 0.285], [0, 0.285]], this.noir, 0, 0.05); // porte-filtre
        tour([[0, 0.062], [0.062, 0.062], [0.07, 0.075], [0.073, 0.12], [0.071, 0.15], [0, 0.15]], this.cafe, 0, 0.05);
        tour([[0.064, 0.06], [0.073, 0.074], [0.077, 0.12], [0.074, 0.165], [0.056, 0.2], [0.053, 0.225], [0.058, 0.24]], mat('#cfe0e0', 0.04, { transparent: true, opacity: 0.25, side: THREE.DoubleSide }), 0, 0.05);
        tour([[0.0555, 0.206], [0.059, 0.208], [0.0565, 0.224], [0.0535, 0.224]], this.chrome, 0, 0.05); tour([[0, 0.252], [0.05, 0.25], [0.058, 0.242], [0.058, 0.236]], this.noir, 0, 0.05);
        const anse = new THREE.CatmullRomCurve3([[0.06, 0.22], [0.115, 0.225], [0.125, 0.19], [0.115, 0.11], [0.078, 0.1]].map(([a, b]) => new THREE.Vector3(a * 0.75, b, a * 0.66)));
        this.piece(new THREE.TubeGeometry(anse, 24, 0.009, 10), this.noir, x, y, z + 0.05, false);
        this.b(0.022, 0.03, 0.012, x - 0.085, y + 0.4, z + 0.161, this.rouge, 0.004); this.b(0.08, 0.034, 0.008, x + 0.05, y + 0.4, z + 0.16, this.led, 0.004);
        this.fumants.push({ g: this.g, x, y: y + 0.24, z: z + 0.06 });
    }
    papiers(x, y, z, n = 3) { for (let i = 0; i < n; i++) this.aplat(0.2, 0.28, x + this.h() * 0.06, y + 0.003 + i * 0.002, z + this.h() * 0.08, this.feuille, this.h() * 1.2 - 0.6); }
    ecran(x, y, z, tour, m) {
        const e = new THREE.Group(), g = this.g; this.g = e;
        this.b(0.62, 0.39, 0.03, 0, 0.34, 0, this.noir); this.plan(0.58, 0.35, 0, 0.342, 0.0165, m);
        this.b(0.05, 0.2, 0.03, 0, 0.1, -0.03, this.gris); this.cyl(0.13, 0.14, 0.015, 0, 0.008, -0.01, this.gris);
        for (let a = 0; a < 2; a++) this.plan(0.07, 0.07, -0.24 + a * 0.42, 0.155, 0.018, mat(['#ffe36b', '#ff9fb2', '#9be08a'][(this.n + a) % 3], 0.9)).rotation.z = this.h() * 0.3 - 0.15;
        this.g = g;
        e.position.set(x, y, z); e.rotation.y = tour; e.updateMatrixWorld(true);
        for (const o of [...e.children]) { o.applyMatrix4(e.matrix); g.add(o); }
    }
    pieds(l, p, h, m = this.gris) { for (const x of [-l / 2, l / 2]) for (const z of [-p / 2, p / 2]) this.cyl(0.02, 0.016, h, x, h / 2, z, m, 10); }

    _b() { // bureau
        const h = 0.75, i = this.n, r = this.h;
        this.o('metal_office_desk', 0, 0, 0, PI, [0.76, 0.95, 0.92]);
        this.ecran(-0.08, h, -0.16, (r() - 0.5) * 0.25, this.vieux && i % 3 ? this.eteint : this.ecrans[i % 3]);
        this.b(0.44, 0.018, 0.16, -0.06, h + 0.01, 0.18, this.noir, 0.005); this.aplat(0.43, 0.15, -0.06, h + 0.0195, 0.18, this.touches);
        this.piece(new THREE.SphereGeometry(0.04, 16, 8, 0, 7, 0, PI / 2).scale(0.75, 0.6, 1.2), this.noir, 0.25, h, 0.2, false);
        this.papiers(0.48, h, 0.08); this.tasse(0.4, h, -0.2);
        if (i % 2) this.o(i % 4 === 1 ? 'potted_plant_04' : 'binder_notebook', -0.55, h, -0.1, r() * 3, 1.05, false); else this.o('office_notepads', -0.52, h, 0.08, 0.3, 0.8, false);
        if (i % 3 === 1) this.o('desk_lamp_arm_01', -0.52, h + 0.05, -0.25, 0.8, 0.62);
        // Téléphone
        this.b(0.17, 0.05, 0.2, 0.58, h + 0.028, -0.22, this.noir, 0.015); this.b(0.055, 0.04, 0.21, 0.53, h + 0.07, -0.22, this.gris, 0.018);
        this.o('SchoolChair_01', (r() - 0.5) * 0.3, 0, 0.62, PI + (r() - 0.5) * 0.9, 0.95);
        if (this.vieux && i % 2) this.o('cardboard_box_01', 0.5, h + 0.15, 0.05, 0.4, 0.8);
    }
    _k() { // coin café
        this.b(1.5, 0.86, 0.62, 0, 0.45, -0.42, this.blanc); this.b(1.56, 0.04, 0.68, 0, 0.9, -0.41, this.bois);
        for (const x of [-0.5, 0, 0.5]) { this.b(0.46, 0.66, 0.02, x, 0.47, -0.1, mat('#6e8288', 0.45)); this.b(0.14, 0.015, 0.03, x, 0.74, -0.08, this.chrome); }
        this.cafetiere(-0.42, 0.92, -0.42);
        // Sucrier, touillettes, serviettes et mot de Samir
        this.piece(new THREE.LatheGeometry([[0, 0], [0.04, 0], [0.046, 0.01], [0.046, 0.075], [0.04, 0.085], [0.012, 0.095], [0.008, 0.108], [0, 0.11]].map(([a, b]) => new THREE.Vector2(a, b)), 28), this.blanc, -0.17, 0.92, -0.52, false);
        this.piece(new THREE.CylinderGeometry(0.032, 0.028, 0.08, 24, 1, true), mat('#6e8288', 0.3, { side: THREE.DoubleSide }), -0.14, 0.96, -0.32, false);
        for (let i = 0; i < 9; i++) { const o = this.b(0.006, 0.13, 0.0015, -0.14 + this.h() * 0.03 - 0.015, 0.995, -0.32 + this.h() * 0.03 - 0.015, this.boisClair, 0.0006); o.rotation.set(this.h() * 0.4 - 0.2, this.h() * 3, this.h() * 0.4 - 0.2); }
        for (let i = 0; i < 6; i++) this.b(0.12, 0.004, 0.12, 0.4, 0.923 + i * 0.0045, -0.24, this.creme, 0.001).rotation.y = this.h() * 0.12;
        this.plan(0.19, 0.15, -0.12, 1.3, -0.755, mat('#fff', 0.9, { map: toile(380, 300, (c) => { c.fillStyle = '#ffe36b'; c.fillRect(0, 0, 380, 300); c.fillStyle = '#2a2a3a'; c.font = '36px "Comic Sans MS", cursive'; ['Café à volonté !', 'Lavez vos tasses.', '(Celle de Camille', 'reste ici.)', '— Samir'].forEach((l, i) => c.fillText(l, 26, 62 + i * 50)); }) }));
        for (const [i, x] of [0.02, 0.14, 0.27].entries()) { this.n = i; this.tasse(x, 0.92, -0.35 - (i % 2) * 0.12); }
        this.o('pot_enamel_01', 0.55, 0.92, -0.45, 0.4, 0.9);
        this.b(1.5, 0.55, 0.3, 0, 1.9, -0.62, this.blanc); for (const x of [-0.5, 0, 0.5]) this.b(0.47, 0.5, 0.02, x, 1.9, -0.46, mat('#6e8288', 0.45));
    }
    _f() { // fontaine à eau
        this.b(0.36, 0.95, 0.36, 0, 0.48, -0.45, this.blanc, 0.03); this.b(0.24, 0.2, 0.02, 0, 0.72, -0.265, this.gris);
        this.piece(anneaux([[0, 1.42, -0.45, 0.13, 0.13], [0, 1.36, -0.45, 0.145, 0.145], [0, 1.2, -0.45, 0.14, 0.14], [0, 1.06, -0.45, 0.145, 0.145], [0, 0.98, -0.45, 0.06, 0.06]]), this.eau, 0, 0, 0);
        for (const [x, m] of [[-0.05, this.led], [0.05, this.rouge]]) this.b(0.03, 0.03, 0.04, x, 0.8, -0.25, m, 0.005);
        this.o('trashbag', 0.45, 0, -0.45, 1, 0.8);
    }
    _a() { // archives : deux classeurs métalliques, dossiers et cartons dessus
        for (const x of [-0.3, 0.3]) {
            this.b(0.58, 1.36, 0.66, x, 0.69, -0.1, this.tole);
            for (let i = 0; i < 4; i++) {
                const y = 0.2 + i * 0.33, sort = this.h() < 0.2 ? 0.12 : 0;
                this.b(0.52, 0.3, 0.04 + sort, x, y, 0.24 + sort / 2, mat('#73868d', 0.4)); this.b(0.16, 0.02, 0.03, x, y + 0.03, 0.275 + sort, this.chrome, 0.006);
                this.plan(0.14, 0.05, x, y + 0.09, 0.262 + sort, this.feuille);
            }
        }
        if (this.n % 2) this.o('cardboard_box_01', -0.28, 1.55, -0.1, 0.2 + this.h(), 1);
        for (let i = 0; i < 7; i++) this.b(0.045, 0.28, 0.24, 0.12 + i * 0.05, 1.51, -0.12, mat(['#7a2f2c', '#2f4f6a', '#4a5a3a', '#8a7a4a'][Math.floor(this.h() * 4)], 0.7), 0.004);
    }
    _c() { // photocopieuse
        this.b(1, 0.62, 0.68, 0, 0.36, -0.1, this.creme, 0.03); for (const y of [0.22, 0.45]) { this.b(0.86, 0.19, 0.03, 0, y, 0.25, this.blanc); this.b(0.2, 0.02, 0.03, 0, y + 0.04, 0.27, this.gris); }
        this.b(0.94, 0.2, 0.6, 0, 0.78, -0.13, this.gris); this.b(1.02, 0.1, 0.7, 0, 0.93, -0.1, this.creme, 0.03); this.b(0.98, 0.07, 0.58, 0, 1.02, -0.15, this.blanc, 0.02);
        const p = this.b(0.34, 0.03, 0.16, 0.3, 1, 0.25, this.noir); p.rotation.x = 0.35; this.aplat(0.14, 0.08, 0.24, 1.022, 0.25, this.led).rotation.x += 0.35;
        this.b(0.4, 0.02, 0.5, -0.65, 0.78, -0.1, this.gris).rotation.z = -0.25; this.papiers(-0.66, 0.8, -0.12, 2);
        for (let i = 0; i < 3; i++) this.b(0.22, 0.05, 0.3, 0.68, 0.03 + i * 0.052, -0.2, this.feuille, 0.004);
    }
    _t() { // table et chaises
        this.b(1.3, 0.04, 0.8, 0, 0.74, 0, this.vieux ? this.bois : this.boisClair, 0.018); this.pieds(1.15, 0.65, 0.72, this.chrome);
        this.o('SchoolChair_01', -0.35, 0, -0.55, 0.3, 0.95); this.o('SchoolChair_01', 0.35, 0, 0.55, PI - 0.4, 0.95);
        this.tasse(-0.2, 0.76, 0.1, '#b5483c'); this.tasse(0.3, 0.76, -0.12, '#e3ddcc'); this.papiers(0, 0.76, 0, 2);
        if (this.vieux) this.fumants.push({ g: this.g, x: 0.3, y: 0.84, z: -0.12 }); // encore chaud…
    }
    _p() { this.o('potted_plant_02', 0, 0.16, 0, this.n, 1.55); }
    _l() { // lit
        this.o('GothicBed_01', -0.03, 0, 0.02, 0, [0.9, 0.85, 0.78]);
    }
    _w() { // placard où se cacher
        const m = this.theme.maison ? this.bois : this.tole, clair = this.theme.maison ? this.boisClair : mat('#73868d', 0.4);
        this.b(1.24, 2.05, 0.8, 0, 1.04, -0.12, m); this.b(1.32, 0.06, 0.88, 0, 2.09, -0.12, clair); this.b(1.28, 0.08, 0.84, 0, 0.04, -0.12, this.noir);
        for (const x of [-0.305, 0.305]) {
            this.b(0.58, 1.86, 0.03, x, 1.07, 0.29, clair);
            for (let i = 0; i < 9; i++) this.b(0.4, 0.02, 0.012, x, 1.5 + i * 0.045, 0.307, this.trou, 0.004);
            this.b(0.42, 0.7, 0.012, x, 0.72, 0.306, m); this.b(0.025, 0.2, 0.04, x - Math.sign(x) * 0.24, 1.1, 0.32, this.chrome);
        }
        if (this.n % 2) this.o('cardboard_box_01', 0.25, 2.3, -0.15, 0.4, 1);
    }
    _m() { // lavabo et miroir
        this.b(0.95, 0.5, 0.5, 0, 0.5, -0.52, this.blanc); this.b(1, 0.05, 0.56, 0, 0.78, -0.5, this.creme, 0.02);
        this.piece(anneaux([[0, 0.9, -0.46, 0.25, 0.19], [0, 0.85, -0.46, 0.24, 0.18], [0, 0.78, -0.46, 0.15, 0.11]], { ferme: false }), mat('#eef0ee', 0.12, { side: THREE.DoubleSide }), 0, 0, 0);
        this.cyl(0.015, 0.018, 0.2, 0, 0.92, -0.69, this.chrome); this.b(0.025, 0.02, 0.14, 0, 1.02, -0.63, this.chrome);
        this.plan(0.72, 0.92, 0, 1.6, -0.765, this.miroir); for (const x of [-0.38, 0.38]) this.b(0.04, 1, 0.03, x, 1.6, -0.765, this.bois); for (const y of [1.12, 2.08]) this.b(0.8, 0.04, 0.03, 0, y, -0.765, this.bois);
        this.cyl(0.035, 0.03, 0.1, 0.36, 0.85, -0.55, mat('#8fb6c4', 0.2)); for (const [x, c] of [[0.35, '#c8463c'], [0.375, '#3c78c8']]) this.b(0.01, 0.17, 0.012, x, 0.92, -0.55, mat(c, 0.4), 0.003).rotation.z = (x - 0.362) * -14;
        this.b(0.5, 0.42, 0.03, -0.55, 1.4, -0.76, mat('#7d9aa0', 0.95), 0.012).scale.x = 0.5;
    }
    _v() { // toilettes
        this.piece(anneaux([[0, 0.42, -0.25, 0.2, 0.26], [0, 0.36, -0.26, 0.19, 0.25], [0, 0.2, -0.32, 0.12, 0.17], [0, 0, -0.32, 0.14, 0.2]]), this.blanc, 0, 0, 0);
        this.piece(anneaux([[0, 0.46, -0.25, 0.19, 0.25], [0, 0.43, -0.25, 0.21, 0.27]], { pas: 3 }), this.creme, 0, 0, 0);
        this.b(0.44, 0.38, 0.18, 0, 0.62, -0.63, this.blanc, 0.04); this.b(0.47, 0.04, 0.21, 0, 0.83, -0.63, this.blanc, 0.015); this.cyl(0.025, 0.025, 0.02, 0, 0.86, -0.63, this.chrome);
        this.cyl(0.055, 0.055, 0.1, 0.5, 0.75, -0.72, this.feuille).rotation.z = PI / 2;
    }
    _y() { // réfrigérateur
        const m = mat('#b9c7c0', 0.28);
        this.b(0.8, 1.82, 0.68, 0, 0.95, -0.4, m, 0.05); this.b(0.78, 1.15, 0.05, 0, 0.66, -0.045, m, 0.025); this.b(0.78, 0.54, 0.05, 0, 1.54, -0.045, m, 0.025);
        for (const [y, h] of [[0.98, 0.35], [1.42, 0.22]]) this.b(0.025, h, 0.045, 0.32, y, 0.005, this.chrome, 0.01);
        for (let i = 0; i < 5; i++) this.plan(0.1 + this.h() * 0.06, 0.1, -0.25 + i * 0.11, 0.95 + this.h() * 0.75, -0.0185, i % 2 ? this.feuille : mat(['#ffe36b', '#ff9fb2'][i % 4 / 2], 0.9)).rotation.z = this.h() * 0.4 - 0.2;
    }
    _i() { // plan de travail et micro-ondes
        this.b(T, 0.84, 0.62, 0, 0.44, -0.46, mat('#6e8288', 0.45)); this.b(T, 0.045, 0.7, 0, 0.88, -0.44, this.bois);
        for (const x of [-0.4, 0.4]) { this.b(0.74, 0.62, 0.02, x, 0.42, -0.14, mat('#7f959b', 0.45)); this.b(0.16, 0.015, 0.03, x, 0.68, -0.12, this.chrome); }
        this.o('vintage_microwave', -0.2, 0.9, -0.45, 0, 0.78); this.cafetiere(0.5, 0.9, -0.44);
        this.b(T, 0.55, 0.3, 0, 1.95, -0.63, mat('#6e8288', 0.45)); for (const x of [-0.4, 0.4]) this.b(0.74, 0.5, 0.02, x, 1.95, -0.47, mat('#7f959b', 0.45));
        this.cyl(0.11, 0.1, 0.012, 0.34, 0.91, -0.22, this.blanc);
    }
    _n() { // télévision
        this.b(1.35, 0.45, 0.42, 0, 0.27, -0.5, this.bois); this.pieds(1.2, 0.3, 0.06, this.noir); for (const o of this.g.children.slice(-4)) o.position.z -= 0.5;
        for (const x of [-0.33, 0.33]) this.b(0.6, 0.34, 0.02, x, 0.28, -0.285, this.boisClair);
        this.o('Television_01', 0, 0.495, -0.45, 0, 1.25);
        // L'écran du modèle est à gauche des boutons.
        this.plan(0.46, 0.38, -0.085, 0.8, -0.175, this.ecranTele);
        this.o('mantel_clock_01', -0.55, 0.53, -0.5, 0.2, 0.9); this.o('potted_plant_04', 0.56, 0.495, -0.48, 1, 1);
    }
    _s() { // canapé, dossier au sud
        this.o('sofa_02', 0, 0, 0.12, PI, [0.95, 1.05, 1.05]);
        this.b(0.4, 0.36, 0.12, -0.42, 0.6, 0.14, mat('#6f3b40', 0.95), 0.06).rotation.set(0.25, 0, 0.12);
        this.b(0.38, 0.34, 0.12, 0.45, 0.6, 0.15, mat('#3f5a63', 0.95), 0.06).rotation.set(0.25, 0.1, -0.15);
    }
    _q() { // débarras
        this.o('steel_frame_shelves_01', 0, 0, -0.45, 0, 0.09);
        for (const [x, y] of [[-0.25, 0.25], [0.2, 0.25], [-0.1, 1.05], [0.25, 1.05]]) this.o('cardboard_box_01', x, y, -0.45, this.h() * 0.4 - 0.2, 0.8);
        this.o('cardboard_box_01', -0.35, 0.27, 0.15, 0.5, 1.45); this.o('trashbag', 0.35, 0, 0.2, 2, 1); this.o('boombox', -0.35, 0.5, 0.15, 0.3, 0.7);
    }
    _x() { // tableau électrique
        if (!this.theme.maison) { this.b(1.3, 2.3, 0.08, 0, 1.15, -0.79, this.tole); for (const x of [-0.6, 0.6]) this.b(0.07, H, 0.1, x, H / 2, -0.77, this.gris); } // panneau porteur, sur le quai
        this.o('power_box_01', -0.1, 1.45, -0.7, 0, 1.75); for (const x of [-0.2, 0, 0.18]) this.cyl(0.022, 0.022, H - 1.85, x, (H + 1.85) / 2, -0.74, this.gris, 10);
        this.cyl(0.022, 0.022, 1, 0, 0.5, -0.74, this.gris, 10); this.b(0.06, 0.06, 0.04, 0.4, 1.5, -0.74, this.rouge, 0.01);
        this.o('utility_box_01', 0, 0, -0.45, 0, 0.85);
    }
    _g() { // guichet
        this.b(T, 1, 0.6, 0, 0.5, 0, this.bois); this.b(T + 0.02, 0.05, 0.78, 0, 1.03, 0.02, this.boisClair); for (const x of [-0.4, 0.4]) this.b(0.68, 0.7, 0.03, x, 0.5, 0.3, this.boisClair);
        this.plan(T, 1.1, 0, 1.6, 0.2, this.verre); for (const x of [-0.78, 0.78]) this.b(0.05, 1.25, 0.06, x, 1.65, 0.2, this.chrome); this.b(T, 0.3, 0.12, 0, 2.3, 0.2, this.noir);
        this.plan(1.2, 0.2, 0, 2.3, 0.265, mat('#111', 0.4, { emissive: '#ffd48a', emissiveIntensity: 0.9, emissiveMap: toile(384, 64, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 384, 64); c.fillStyle = '#fff'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.fillText('BILLETS', 192, 49); }) }));
        this.papiers(0.3, 1.055, 0.15, 2);
    }
    _z() { // casiers numérotés
        this.b(1.52, 2.05, 0.6, 0, 1.03, -0.1, this.tole);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
            const x = -0.5 + i * 0.5, y = 0.37 + j * 0.66;
            this.b(0.47, 0.62, 0.03, x, y, 0.2, mat(this.h() < 0.25 ? '#4c6a72' : '#7c9096', 0.42)); for (let k = 0; k < 4; k++) this.b(0.24, 0.012, 0.01, x, y + 0.14 + k * 0.03, 0.216, this.trou, 0.003);
            this.b(0.025, 0.08, 0.03, x + 0.17, y - 0.03, 0.225, this.chrome); this.plan(0.09, 0.05, x - 0.12, y - 0.02, 0.2165, this.feuille);
        }
        this.o('cardboard_box_01', -0.3, 2.23, -0.1, 0.3, 0.95);
    }
    _j() { // distributeur de boissons
        this.b(0.96, 1.86, 0.74, 0, 0.95, -0.02, mat('#8c2f2c', 0.32), 0.03); this.b(0.62, 1.2, 0.02, -0.12, 1.16, 0.35, this.trou);
        for (let j = 0; j < 4; j++) {
            this.b(0.58, 0.012, 0.03, -0.12, 0.66 + j * 0.28, 0.36, this.chrome, 0.004);
            for (let i = 0; i < 6; i++) if (this.h() < 0.8) this.cyl(0.032, 0.032, 0.12, -0.35 + i * 0.09, 0.73 + j * 0.28, 0.375, mat(['#d9a441', '#3c78c8', '#5a9a5a', '#c8463c'][(i + j) % 4], 0.25), 12);
        }
        this.plan(0.62, 1.2, -0.12, 1.16, 0.415, this.verre); this.b(0.9, 0.16, 0.02, 0, 1.79, 0.36, this.led); this.b(0.14, 0.24, 0.02, 0.35, 1.3, 0.36, this.noir); this.b(0.1, 0.05, 0.02, 0.35, 1.36, 0.372, this.led, 0.004);
        this.b(0.6, 0.16, 0.02, -0.12, 0.34, 0.36, this.noir);
    }
    _o() { // pilier de métro
        const m = mat('#a9b3ad', 0.35);
        this.piece(anneaux([[0, H, 0, 0.36, 0.36], [0, H - 0.1, 0, 0.36, 0.36], [0, H - 0.2, 0, 0.27, 0.27], [0, 1.3, 0, 0.27, 0.27], [0, 0.25, 0, 0.27, 0.27], [0, 0.15, 0, 0.35, 0.35], [0, 0, 0, 0.35, 0.35]], { tour: 28 }), m, 0, 0, 0);
        for (const y of [0.95, 1.75]) this.cyl(0.285, 0.285, 0.05, 0, y, 0, mat('#2f5d57', 0.3), 28);
    }
    _r() { this.o('painted_wooden_bench', 0, 0, -0.1, 0, [1.2, 1, 1]); this.o('metal_trash_can', 0.6, 0.03, 0.35, this.n, 0.55); }
    _T() { // voies
        this.b(T, 0.04, T, 0, 0.02, 0, this.trou, 0.002);
        for (const x of [-0.6, -0.2, 0.2, 0.6]) this.b(0.2, 0.06, 1.3, x, 0.05, 0, this.bois);
        for (const z of [-0.4, 0.4]) { this.b(T, 0.09, 0.05, 0, 0.12, z, this.chrome, 0.01); this.b(T, 0.02, 0.12, 0, 0.09, z, this.gris, 0.005); }
        this.b(T, 0.05, 0.12, 0, 0.05, -0.74, mat('#d9b23c', 0.6));
    }
}
