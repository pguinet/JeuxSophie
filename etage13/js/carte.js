// Plan d'un chapitre (module pur) : '#' mur, '.' sol, lettre = meuble.
export const TAILLE = 1.6;
export const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], O: [-1, 0] };
/** Décorations qui prennent de la place au sol. */
const POSES = ['etagere', 'commode', 'fauteuil', 'cartons', 'poubelle', 'panneau'];
export const versCase = (x, z) => ({ c: Math.round(x / TAILLE), l: Math.round(z / TAILLE) });
export const versMonde = (c, l) => ({ x: c * TAILLE, z: l * TAILLE });

export class Carte {
    constructor(plan) {
        this.plan = plan;
        this.largeur = plan[0].length;
        this.hauteur = plan.length;
        this.obstacles = [];
    }
    libre(c, l) { return this.plan[l]?.[c] === '.'; }
    *cases() {
        for (let l = 0; l < this.hauteur; l++) for (let c = 0; c < this.largeur; c++) yield { c, l, s: this.plan[l][c] };
    }
    voisines(c, l) {
        return Object.values(DIRS).map(([dc, dl]) => ({ c: c + dc, l: l + dl })).filter((k) => this.libre(k.c, k.l));
    }
    /** Cases atteignables à pied, avec la case précédente de chacune. */
    explorer(de) {
        const cle = (k) => k.l * this.largeur + k.c;
        const vu = new Map([[cle(de), { ...de, parent: null }]]);
        for (const n of vu.values()) { // une Map se parcourt dans l'ordre d'ajout
            for (const v of this.voisines(n.c, n.l)) if (!vu.has(cle(v))) vu.set(cle(v), { ...v, parent: n });
        }
        return { cases: [...vu.values()], trouver: (k) => vu.get(cle(k)) };
    }
    /** Vrai si aucun mur ni meuble ne coupe la vue entre deux points (en mètres). */
    voit(a, b) {
        const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2);
        for (let i = 1; i < n; i++) {
            const k = versCase(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n);
            if (!this.libre(k.c, k.l)) return false;
        }
        return true;
    }
    /** Case bien visible depuis `joueur`, entre min et max mètres : de préférence devant et loin. Null si aucune. */
    placeVisible(joueur, yaw, min = 4.6, max = 12) {
        let mieux = null;
        for (const k of this.explorer(versCase(joueur.x, joueur.z)).cases) {
            const p = versMonde(k.c, k.l), dx = p.x - joueur.x, dz = p.z - joueur.z, d = Math.hypot(dx, dz);
            if (d < min || d > max || !this.voit(joueur, p)) continue;
            const note = d / max + (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d;
            if (!mieux || note > mieux.note) mieux = { ...p, note };
        }
        return mieux && { x: mieux.x, z: mieux.z };
    }
    /** Case de passage étroit (une porte) : murs des deux côtés. */
    porte({ c, l }) {
        return this.libre(c, l) && ((!this.libre(c - 1, l) && !this.libre(c + 1, l)) || (!this.libre(c, l - 1) && !this.libre(c, l + 1)));
    }
    /** Liste de cases (départ exclu) ou null ; les derniers trajets sont gardés en mémoire. */
    chemin(de, vers) {
        this.memoire ??= new Map();
        const cle = `${de.c},${de.l},${vers.c},${vers.l}`;
        if (!this.memoire.has(cle)) {
            if (this.memoire.size > 80) this.memoire.clear();
            this.memoire.set(cle, this.calculerChemin(de, vers));
        }
        return this.memoire.get(cle);
    }
    calculerChemin(de, vers) {
        if (!this.libre(de.c, de.l) || !this.libre(vers.c, vers.l)) return null;
        let n = this.explorer(de).trouver(vers);
        if (!n) return null;
        const res = [];
        for (; n.parent; n = n.parent) res.unshift({ c: n.c, l: n.l });
        return res;
    }
    collision(x, z, rayon) {
        const { c, l } = versCase(x, z), demi = TAILLE / 2;
        for (let dl = -1; dl <= 1; dl++) for (let dc = -1; dc <= 1; dc++) {
            if (this.libre(c + dc, l + dl)) continue;
            const m = versMonde(c + dc, l + dl);
            const ex = x - Math.max(m.x - demi, Math.min(x, m.x + demi));
            const ez = z - Math.max(m.z - demi, Math.min(z, m.z + demi));
            const d = Math.hypot(ex, ez);
            if (d > 0 && d < rayon) { x += ex / d * (rayon - d); z += ez / d * (rayon - d); }
        }
        for (const o of this.obstacles) {
            const ex = x - o.x, ez = z - o.z, d = Math.hypot(ex, ez), mini = o.r + rayon;
            if (d > 0 && d < mini) { x += ex / d * (mini - d); z += ez / d * (mini - d); }
        }
        return { x, z };
    }
    /** Objets posés au pied des murs : on ne marche pas à travers (le monstre, lui, suit ses cases). */
    encombrer(deco) {
        for (const [genre, c, l, dir] of deco) {
            if (!POSES.includes(genre)) continue;
            const m = versMonde(c + DIRS[dir][0] * 0.33, l + DIRS[dir][1] * 0.33);
            this.obstacles.push({ ...m, r: 0.38 });
        }
    }
}
