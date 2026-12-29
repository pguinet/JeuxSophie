// Plan de la maison (module pur, testé sous Node).
// '#' = mur, '.' = sol, une lettre = un meuble (bloque le passage).
export const TAILLE = 1.6; // côté d'une case, en mètres
export const PLAN = [
    '###################',
    '#LL..T#.SS.H#J..LL#',
    '#.....#..T..#.....#',
    '#...........#.....#',
    '#.....#.....#.....#',
    '###.#####.###.###.#',
    '#.................#',
    '#.................#',
    '#.###.###.#####.###',
    '#.....#B....#.....#',
    '#..T..#B..........#',
    '#.....#B.B..#..T..#',
    '#KPP..#B...B#C...J#',
    '###################',
];
export const LARGEUR = PLAN[0].length;
export const HAUTEUR = PLAN.length;
export const DEPART = { c: 3, l: 3 };
export const FEUILLE_FIN = { c: 4, l: 1 };

// Dessins accrochés aux murs : case + direction du mur.
export const DESSINS = [
    { c: 1, l: 3, dir: 'O' }, { c: 7, l: 1, dir: 'O' }, { c: 11, l: 4, dir: 'E' },
    { c: 14, l: 1, dir: 'N' }, { c: 6, l: 6, dir: 'N' }, { c: 11, l: 6, dir: 'N' },
    { c: 11, l: 7, dir: 'S' }, { c: 3, l: 7, dir: 'S' }, { c: 1, l: 10, dir: 'O' },
    { c: 10, l: 9, dir: 'N' }, { c: 17, l: 10, dir: 'E' },
];
export const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], O: [-1, 0] };

export const libre = (c, l) => PLAN[l]?.[c] === '.';
export const versCase = (x, z) => ({ c: Math.round(x / TAILLE), l: Math.round(z / TAILLE) });
export const versMonde = ({ c, l }) => ({ x: c * TAILLE, z: l * TAILLE });

export function casesLibres() {
    const res = [];
    for (let l = 0; l < HAUTEUR; l++) for (let c = 0; c < LARGEUR; c++) if (libre(c, l)) res.push({ c, l });
    return res;
}

/** Chemin le plus court (liste de cases, départ exclu), ou null si impossible. */
export function chemin(de, vers) {
    if (!libre(de.c, de.l) || !libre(vers.c, vers.l)) return null;
    const cle = (c, l) => l * LARGEUR + c;
    const parent = new Map([[cle(de.c, de.l), null]]);
    const file = [de];
    for (let i = 0; i < file.length; i++) {
        const n = file[i];
        if (n.c === vers.c && n.l === vers.l) {
            const res = [];
            for (let p = n; parent.get(cle(p.c, p.l)); p = parent.get(cle(p.c, p.l))) res.unshift(p);
            return res;
        }
        for (const [dc, dl] of Object.values(DIRS)) {
            const c = n.c + dc, l = n.l + dl;
            if (libre(c, l) && !parent.has(cle(c, l))) { parent.set(cle(c, l), n); file.push({ c, l }); }
        }
    }
    return null;
}

/** Repousse un cercle hors des murs et des meubles. */
export function collision(x, z, rayon) {
    const { c, l } = versCase(x, z);
    const demi = TAILLE / 2;
    for (let dl = -1; dl <= 1; dl++) for (let dc = -1; dc <= 1; dc++) {
        if (libre(c + dc, l + dl)) continue;
        const cx = (c + dc) * TAILLE, cz = (l + dl) * TAILLE;
        const px = Math.max(cx - demi, Math.min(x, cx + demi));
        const pz = Math.max(cz - demi, Math.min(z, cz + demi));
        const ex = x - px, ez = z - pz, d = Math.hypot(ex, ez);
        if (d > 0 && d < rayon) { x = px + ex / d * rayon; z = pz + ez / d * rayon; }
    }
    return { x, z };
}
