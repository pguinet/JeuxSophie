// Construit un chapitre : décor, meubles, personnages, lumières.
import * as THREE from 'three';
import { DIRS, TAILLE as T } from './carte.js';
import { mat, toile, boiteRonde, fusionner } from './matieres.js';
import { Decor, H } from './decor.js';
import { Mobilier, ORIENTES } from './mobilier.js';
import { creerCollegue } from './gens.js';
import { creerVapeur } from './objets.js';

export const CAP_MODELE = { S: 0, E: Math.PI / 2, N: Math.PI, O: -Math.PI / 2 };

export class Monde {
    constructor(scene, chapitre, carte) {
        this.groupe = new THREE.Group();
        scene.add(this.groupe);
        this.carte = carte; this.chapitre = chapitre;
        this.objets = new Map(); // « c,l » -> objet 3D, pour la surbrillance
        this.surlignes = [];
        const morceaux = []; // tout ce qui ne bouge jamais, fusionné à la fin
        this.decor = new Decor(chapitre, carte, morceaux);
        this.meubles(morceaux);
        this.decor.accrocher(chapitre.deco);
        this.lampes = chapitre.lumieres.map(([c, l]) => ({ x: c * T, z: l * T, ...this.decor.lampe(this.groupe, c * T, l * T, chapitre.couleur), active: !chapitre.eteint }));
        const fixes = fusionner(morceaux);
        this.groupe.add(...fixes, this.preparerProfondeur(fixes));
        this.scene = scene;
        // Trois vraies lumières seulement, prêtées aux lampes les plus proches.
        this.sources = Array.from({ length: 3 }, () => new THREE.PointLight(chapitre.couleur, 0, 9, 1.4));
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
        this.vapeurs = this.mobilier.fumants.map(({ g, x, y, z }) => { const v = creerVapeur(1.5); v.position.set(x, y, z).applyMatrix4(g.matrixWorld); this.groupe.add(v); return v; });
        this.poussiere();
        this.brillants = new Map();
        for (const [id, couleur] of Object.entries(chapitre.ramassables ?? {})) {
            const [c, l] = chapitre.objets[id];
            const o = new THREE.Mesh(boiteRonde(0.34, 0.14, 0.05, 0.02), mat(couleur, 0.25, { emissive: couleur, emissiveIntensity: 0.75, metalness: 0.4 }));
            o.position.set(c * T, 1, l * T);
            this.groupe.add(o);
            this.brillants.set(id, o);
        }
    }

    /** Dessine d'abord la seule profondeur du décor : ce qui est caché n'est ensuite jamais éclairé (gros gain). */
    preparerProfondeur(fixes) {
        const pos = [], index = [];
        for (const { geometry: g, material: m } of fixes) {
            if (m.transparent || m.alphaTest) continue;
            const base = pos.length / 3;
            for (const v of g.attributes.position.array) pos.push(v);
            for (const i of g.index.array) index.push(base + i);
        }
        const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(index);
        const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
        o.renderOrder = -1;
        return o;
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
        this.facade(c + dc, l + dl, 1.55, 0.78, 1.6, mat('#fff', 0.9, { map: tex, transparent: true }), dir);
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
        this.facade(c + dc, l + dl, 0.56, 0.7, 1.6, mat('#fff', 0.35, { map: tex }), dir);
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
                m.color.lerp(jaune, perso ? 0 : 0.35); m.emissive.copy(jaune);
                if (pose) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; }
                o.material = m;
                this.surlignes.push({ o, origine, force: perso ? 0.05 : 0.6 });
            });
        }
        this.lueur.intensity = 0;
        if (cases.length) { this.lueur.position.set(cases[0][0] * T, 1.9, cases[0][1] * T); this.lueur.intensity = this.empruntes.length ? 1.5 : 0.5; }
    }

    meubles(morceaux) {
        const m = this.mobilier = new Mobilier(this.chapitre.theme);
        for (const { c, l, s } of this.carte.cases()) {
            if (`_${s}` in m) {
                const g = new THREE.Group();
                g.position.set(c * T, 0, l * T);
                if (ORIENTES.includes(s)) {
                    const dir = ['S', 'N', 'E', 'O'].find((d) => this.carte.libre(c + DIRS[d][0], l + DIRS[d][1]));
                    if (dir) g.rotation.y = CAP_MODELE[dir];
                }
                m.monter(s, g); g.updateMatrixWorld(true);
                morceaux.push(...g.children);
                this.objets.set(`${c},${l}`, g);
            } else if ('edDM'.includes(s)) this.objets.set(`${c},${l}`, this.porte(c, l, s));
        }
    }
    /** Porte d'ascenseur (e), d'appartement (d), du patron (D) ou du métro (M), avec son encadrement. */
    porte(c, l, s) {
        const h = 2.2, metal = s === 'e' || s === 'M';
        const p = toile(384, 640, (x, w, k) => {
            const g = x.createLinearGradient(0, 0, w, 0), [a, b] = { e: ['#8b959a', '#5f696e'], d: ['#5d3a26', '#4a2d1d'], D: ['#3a1d16', '#2a1410'], M: ['#4a7f75', '#335c54'] }[s];
            g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, w, k);
            for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,255,255'},${Math.random() * (metal ? 0.05 : 0.09)})`; x.fillRect(Math.random() * w, metal ? Math.random() * k : 0, metal ? 60 : 1 + Math.random() * 2, metal ? 1 : k); }
            if (metal) { x.fillStyle = '#0b0c0e'; x.fillRect(w / 2 - 4, 0, 8, k); }
            else for (const [y, t] of [[50, 230], [330, 260]]) for (const z of [40, 210]) {
                x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(z, y, 134, t); x.fillStyle = 'rgba(255,220,180,.10)'; x.fillRect(z + 7, y + 9, 127, t - 9); x.fillStyle = b; x.fillRect(z + 9, y + 11, 116, t - 20);
            }
            if (s === 'M') for (const z of [40, 216]) { x.fillStyle = '#1a1a1a'; x.fillRect(z - 5, 75, 138, 220); const v = x.createLinearGradient(0, 80, 0, 290); v.addColorStop(0, '#fff0b8'); v.addColorStop(1, '#c9a860'); x.fillStyle = v; x.fillRect(z, 80, 128, 210); }
            if (s === 'D') { x.fillStyle = '#c9a34a'; x.fillRect(110, 290, 164, 34); x.fillStyle = '#2a1410'; x.font = 'bold 25px serif'; x.textAlign = 'center'; x.fillText('DIRECTION', 192, 316); }
        });
        const g = new THREE.Group(), cadre = mat(metal ? '#3b4348' : '#2f1c12', 0.4);
        const o = this.facade(c, l, 1.25, h, h / 2, mat('#fff', metal ? 0.35 : 0.5, { map: p }));
        g.position.copy(o.position).setY(0); g.rotation.copy(o.rotation); o.position.set(0, h / 2, 0.01); o.rotation.set(0, 0, 0); g.add(o);
        const b = (w, k, d, x, y, z, m) => { const q = new THREE.Mesh(boiteRonde(w, k, d), m); q.position.set(x, y, z); q.receiveShadow = true; g.add(q); return q; };
        for (const x of [-0.68, 0.68]) b(0.12, h + 0.06, 0.1, x, h / 2, 0.03, cadre);
        b(1.48, 0.12, 0.1, 0, h + 0.05, 0.03, cadre);
        const laiton = mat('#c9a34a', 0.25, { metalness: 0.7 });
        if (metal) {
            if (s === 'e') { b(0.4, 0.14, 0.03, 0, h + 0.24, 0.03, mat('#111', 0.4)); const e = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.1), mat('#000', 0.4, { emissive: '#ff5a3a', emissiveIntensity: 0.9, emissiveMap: toile(128, 40, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 128, 40); x.fillStyle = '#fff'; x.font = 'bold 36px monospace'; x.textAlign = 'center'; x.fillText('▲ 12', 64, 33); }) })); e.position.set(0, h + 0.24, 0.047); g.add(e); }
        } else { const q = new THREE.Mesh(new THREE.SphereGeometry(0.035, 18, 14), laiton); q.position.set(0.5, 1.02, 0.07); g.add(q); b(0.05, 0.16, 0.012, 0.5, 1.02, 0.02, laiton); }
        this.groupe.add(g);
        return g;
    }

    tele(allumee) { this.mobilier.ecranTele.emissiveIntensity = allumee ? 1.6 : 0; }
    prendre(id) { const o = this.brillants.get(id); if (o) o.visible = false; }
    eclairer(force, temps, joueur) {
        const proches = [];
        this.clarte = 0.25 + 0.75 * force; // la vapeur ne brille pas dans le noir
        this.scene.environmentIntensity = joueur ? this.chapitre.theme.reflets * (0.2 + 0.8 * force) : 0;
        this.lampes.forEach((k, i) => {
            const f = k.active ? force * (i % 3 === 1 ? 0.8 + 0.2 * Math.sin(temps * 5 + Math.sin(temps * 2.3) * 3) : 1) : 0;
            k.tube.material.emissiveIntensity = f * 2; k.halo.material.opacity = f;
            if (f && joueur) proches.push({ k, f, d: Math.hypot(k.x - joueur.x, k.z - joueur.z) });
        });
        proches.sort((a, b) => a.d - b.d);
        const limite = Math.min(14, proches[3]?.d ?? 14); // fondu avant de changer de lampe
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
        for (const v of this.vapeurs) v.userData.animer(temps, 0.7 * (this.clarte ?? 1));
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
