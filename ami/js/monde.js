// La maison en 3D : murs, meubles, dessins au mur, pages, encre.
import * as THREE from 'three';
import { TAILLE as T, PLAN, LARGEUR, HAUTEUR, DESSINS, DIRS, versMonde } from './carte.js';
import { tracer } from './dessin.js';

const H = 2.7; // hauteur des murs

function toile(w, h, peindre) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    peindre(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}
function salir(ctx, w, h, n) {
    for (let i = 0; i < n; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * w * 0.16;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(15,10,5,${Math.random() * 0.22})`); g.addColorStop(1, 'rgba(15,10,5,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
}
const papierPeint = () => toile(256, 432, (c, w, h) => {
    c.fillStyle = '#6f7768'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#626b5d'; for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 32, h);
    c.strokeStyle = '#8d9079'; c.lineWidth = 2;
    for (let y = 30; y < h * 0.66; y += 54) for (let x = 16; x < w; x += 32) {
        c.beginPath(); c.arc(x, y, 6, 0, 7); c.moveTo(x, y + 6); c.lineTo(x, y + 20); c.stroke();
    }
    c.fillStyle = '#463425'; c.fillRect(0, h * 0.68, w, h);
    c.fillStyle = '#2f2218'; for (let x = 0; x < w; x += 43) c.fillRect(x, h * 0.7, 3, h);
    c.fillRect(0, h * 0.68, w, 6); c.fillRect(0, h * 0.95, w, 3);
    salir(c, w, h, 26);
});
const parquet = () => toile(256, 256, (c, w, h) => {
    for (let i = 0; i < 6; i++) {
        c.fillStyle = `hsl(26 ${28 + i * 2}% ${18 + (i * 7) % 6}%)`; c.fillRect(0, i * 43, w, 41);
        c.fillStyle = '#120b06'; c.fillRect((i * 97) % w, i * 43, 3, 43);
    }
    salir(c, w, h, 18);
});

export class Monde {
    constructor(scene) {
        this.scene = scene;
        this.bois = new THREE.MeshStandardMaterial({ color: '#4c3423', roughness: 0.85 });
        this.tissu = new THREE.MeshStandardMaterial({ color: '#5d2f35', roughness: 1 });
        this.clair = new THREE.MeshStandardMaterial({ color: '#9b9786', roughness: 0.7 });
        this.noir = new THREE.MeshStandardMaterial({ color: '#17131a', roughness: 0.6 });
        this.construireMurs();
        this.construireMeubles();
        this.construireDessins();
        this.traces = [];
        this.page = this.feuille('#efe6c8');
        this.page.visible = false;
        this.lueur = new THREE.PointLight('#ffd890', 0, 3.5);
        this.page.add(this.lueur);
    }

    construireMurs() {
        const mur = new THREE.InstancedMesh(new THREE.BoxGeometry(T, H, T),
            new THREE.MeshStandardMaterial({ map: papierPeint(), roughness: 0.95 }), LARGEUR * HAUTEUR);
        const m = new THREE.Matrix4();
        let n = 0;
        PLAN.forEach((ligne, l) => [...ligne].forEach((s, c) => {
            if (s === '#') mur.setMatrixAt(n++, m.makeTranslation(c * T, H / 2, l * T));
        }));
        mur.count = n;
        mur.castShadow = mur.receiveShadow = true;
        mur.frustumCulled = false;
        const tex = parquet();
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(LARGEUR, HAUTEUR);
        const plan = new THREE.PlaneGeometry(LARGEUR * T, HAUTEUR * T);
        const sol = new THREE.Mesh(plan, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }));
        sol.rotation.x = -Math.PI / 2;
        sol.receiveShadow = true;
        const plafond = new THREE.Mesh(plan, new THREE.MeshStandardMaterial({ color: '#3c3a36', roughness: 1 }));
        plafond.rotation.x = Math.PI / 2; plafond.position.y = H;
        for (const p of [sol, plafond]) { p.position.x = (LARGEUR - 1) * T / 2; p.position.z = (HAUTEUR - 1) * T / 2; }
        this.scene.add(mur, sol, plafond);
    }

    bloc(groupe, w, h, d, x, y, z, mat) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        b.position.set(x, y, z);
        b.castShadow = b.receiveShadow = true;
        groupe.add(b);
        return b;
    }

    construireMeubles() {
        const { bois, tissu, clair, noir } = this;
        const jouet = ['#a33', '#36a', '#b93', '#484'].map((color) => new THREE.MeshStandardMaterial({ color }));
        const modeles = {
            L: (g) => { this.bloc(g, T, 0.35, 1.3, 0, 0.25, 0, bois); this.bloc(g, T, 0.2, 1.25, 0, 0.5, 0, tissu); this.bloc(g, 0.5, 0.14, 0.9, 0, 0.66, -0.05, clair); },
            T: (g) => {
                this.bloc(g, 1.35, 0.07, 1.1, 0, 0.75, 0, bois);
                for (const x of [-0.6, 0.6]) for (const z of [-0.47, 0.47]) this.bloc(g, 0.08, 0.75, 0.08, x, 0.37, z, bois);
            },
            S: (g) => { this.bloc(g, T, 0.45, 0.9, 0, 0.23, -0.2, tissu); this.bloc(g, T, 0.6, 0.25, 0, 0.7, -0.6, tissu); },
            H: (g) => {
                this.bloc(g, 0.6, 2.1, 0.45, 0, 1.05, -0.5, bois);
                const cadran = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), clair);
                cadran.position.set(0, 1.75, -0.27); g.add(cadran);
                this.bloc(g, 0.02, 0.15, 0.01, 0, 1.82, -0.26, noir); // minuit
            },
            J: (g) => {
                this.bloc(g, 1.1, 0.5, 0.7, 0, 0.25, 0, bois);
                jouet.forEach((mat, i) => { this.bloc(g, 0.22, 0.22, 0.22, -0.4 + i * 0.26, 0.61, (i % 2) * 0.2 - 0.1, mat).rotation.y = i; });
            },
            C: (g) => { // cheval à bascule
                this.bloc(g, 0.3, 0.35, 0.9, 0, 0.75, 0, clair); this.bloc(g, 0.2, 0.6, 0.22, 0, 1.1, -0.45, clair);
                this.bloc(g, 0.18, 0.2, 0.45, 0, 1.35, -0.6, clair);
                for (const x of [-0.18, 0.18]) { this.bloc(g, 0.07, 0.6, 0.07, x, 0.35, -0.3, bois); this.bloc(g, 0.07, 0.6, 0.07, x, 0.35, 0.3, bois); this.bloc(g, 0.07, 0.07, 1.3, x, 0.05, 0, tissu); }
                this.cheval = g;
            },
            K: (g) => { this.bloc(g, 0.95, 1.9, 0.9, 0, 0.95, 0.2, clair); this.bloc(g, 0.04, 0.5, 0.05, 0.35, 1.2, -0.28, noir); },
            P: (g) => { this.bloc(g, T, 0.85, 0.9, 0, 0.43, 0.3, bois); this.bloc(g, T, 0.06, 1, 0, 0.88, 0.28, clair); },
            B: (g) => {
                this.bloc(g, 0.5, 2.2, T, 0, 1.1, 0, bois);
                for (let y = 0; y < 5; y++) for (let i = 0; i < 7; i++) {
                    this.bloc(g, 0.56, 0.26 + (i * 5 + y) % 3 * 0.03, 0.15, 0, 0.26 + y * 0.42, -0.66 + i * 0.21, [tissu, noir, ...jouet][(i * 3 + y * 2) % 6]).castShadow = false;
                }
            },
        };
        PLAN.forEach((ligne, l) => [...ligne].forEach((s, c) => {
            if (!modeles[s]) return;
            const g = new THREE.Group();
            g.position.set(c * T, 0, l * T);
            modeles[s](g);
            this.scene.add(g);
        }));
    }

    /** Tous les dessins au mur partagent la même texture : un plan vivant de la maison. */
    construireDessins() {
        this.planCv = document.createElement('canvas');
        this.planCv.width = 760; this.planCv.height = 560;
        this.planTex = new THREE.CanvasTexture(this.planCv);
        this.planTex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshStandardMaterial({ map: this.planTex, color: '#6b6b6b', emissiveMap: this.planTex, emissive: '#ffffff', emissiveIntensity: 0.07, roughness: 1 });
        for (const d of DESSINS) {
            const [dx, dz] = DIRS[d.dir];
            const p = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1), mat);
            p.position.set(d.c * T + dx * (T / 2 - 0.02), 1.5, d.l * T + dz * (T / 2 - 0.02));
            p.rotation.set(0, Math.atan2(-dx, -dz), 0);
            p.rotateZ((Math.random() - 0.5) * 0.09);
            this.scene.add(p);
        }
    }

    majPlan(joueur, ami, traits) {
        const ctx = this.planCv.getContext('2d'), k = 40;
        ctx.fillStyle = '#ddd3b6'; ctx.fillRect(0, 0, 760, 560);
        const tr = () => (Math.random() - 0.5) * 4;
        ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 3;
        PLAN.forEach((ligne, l) => [...ligne].forEach((s, c) => {
            if (s !== '#') return;
            ctx.beginPath(); // gribouillis : le mur est rempli au crayon
            for (let i = 0; i < 5; i++) ctx.lineTo(c * k + (i % 2 ? k : 0) + tr(), l * k + i * k / 4 + tr());
            ctx.stroke();
        }));
        const px = joueur.x / T * k + k / 2, py = joueur.z / T * k + k / 2;
        ctx.strokeStyle = '#2358b0'; ctx.fillStyle = '#2358b0'; ctx.lineWidth = 4;
        ctx.save(); ctx.translate(px, py); ctx.scale(1.7, 1.7); ctx.translate(-px, -py);
        ctx.beginPath(); ctx.arc(px, py - 14, 8, 0, 7);
        ctx.moveTo(px, py - 6); ctx.lineTo(px, py + 10);
        ctx.moveTo(px - 10, py); ctx.lineTo(px + 10, py);
        ctx.moveTo(px - 8, py + 22); ctx.lineTo(px, py + 10); ctx.lineTo(px + 8, py + 22); ctx.stroke();
        ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.fillText('moi', px + 12, py - 12);
        ctx.restore();
        if (ami) {
            const ax = ami.x / T * k + k / 2, ay = ami.z / T * k + k / 2;
            ctx.strokeStyle = 'rgba(165,20,15,.9)'; ctx.lineWidth = 5; ctx.beginPath();
            for (let i = 0; i < 26; i++) ctx.lineTo(ax + Math.cos(i * 2.4) * (46 + tr() * 3), ay + Math.sin(i * 2.4) * (58 + tr() * 3));
            ctx.stroke();
            ctx.fillStyle = '#ddd3b6'; ctx.fillRect(ax - 33, ay - 45, 66, 90);
            tracer(ctx, traits, ax - 33, ay - 45, 66, 90, { epais: 3, tremble: 0.03 });
        }
        this.planTex.needsUpdate = true;
    }

    feuille(couleur) {
        const tex = toile(128, 170, (c, w, h) => {
            c.fillStyle = couleur; c.fillRect(0, 0, w, h);
            c.fillStyle = '#5a4d42'; for (let y = 22; y < h - 15; y += 14) c.fillRect(14, y, 60 + (y * 7) % 40, 3);
        });
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56),
            new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: 0.35, side: THREE.DoubleSide }));
        this.scene.add(f);
        return f;
    }

    poserPage(cellule) {
        const p = versMonde(cellule);
        this.page.position.set(p.x, 1.05, p.z);
        this.page.visible = true;
        this.lueur.intensity = 1.6;
    }
    cacherPage() { this.page.visible = false; this.lueur.intensity = 0; }

    /** Le compte de l'ami s'écrit sur les murs, à l'encre. */
    ecrireNombre(n) {
        const tex = toile(256, 160, (c) => {
            c.font = 'bold 120px "Comic Sans MS", cursive'; c.textAlign = 'center'; c.fillStyle = '#120a0c';
            c.fillText(n, 128, 105);
            for (let i = 0; i < 9; i++) c.fillRect(60 + Math.random() * 136, 90, 2 + Math.random() * 3, 10 + Math.random() * 55);
        });
        const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
        const murs = [];
        PLAN.forEach((ligne, l) => [...ligne].forEach((s, c) => {
            if (s !== '.') return;
            for (const [dir, [dx, dz]] of Object.entries(DIRS)) {
                if (PLAN[l + dz][c + dx] === '#' && !DESSINS.some((d) => d.c === c && d.l === l && d.dir === dir)) murs.push([c, l, dx, dz]);
            }
        }));
        for (let i = 0; i < 9; i++) {
            const [c, l, dx, dz] = murs[Math.floor(Math.random() * murs.length)];
            const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), mat);
            p.position.set(c * T + dx * (T / 2 - 0.012), 1 + Math.random() * 1.1, l * T + dz * (T / 2 - 0.012));
            p.rotation.y = Math.atan2(-dx, -dz);
            p.rotateZ((Math.random() - 0.5) * 0.5);
            this.scene.add(p);
        }
    }

    /** Empreinte d'encre laissée au sol, effacée quand il y en a trop. */
    trace(x, z, angle, gauche) {
        this.matTrace ??= new THREE.MeshStandardMaterial({ color: '#08060a', roughness: 0.15 });
        this.geoTrace ??= new THREE.CircleGeometry(0.1, 10).rotateX(-Math.PI / 2).scale(0.8, 1, 1.7);
        const m = this.traces.length < 40 ? new THREE.Mesh(this.geoTrace, this.matTrace) : this.traces.shift();
        const cote = gauche ? 0.17 : -0.17;
        m.position.set(x + Math.cos(angle) * cote, 0.012, z - Math.sin(angle) * cote);
        m.rotation.y = angle;
        this.scene.add(m);
        this.traces.push(m);
    }

    animer(temps, camera) {
        if (this.page.visible) {
            this.page.position.y = 1.05 + Math.sin(temps * 1.6) * 0.06;
            this.page.rotation.y = Math.atan2(camera.position.x - this.page.position.x, camera.position.z - this.page.position.z);
        }
        if (this.cheval) this.cheval.rotation.x = Math.sin(temps * 1.3) * 0.09; // il se balance tout seul
    }
}
