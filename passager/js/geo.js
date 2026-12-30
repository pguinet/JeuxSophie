// La carte (module pur) : routes en courbes lissées, relief, recherche de la route la plus proche. x = est, z = sud, en mètres.
export const PAS = 4; // écart entre deux points de route
export const TAILLE = 850; // demi-côté de la carte
export const VILLE = { x0: -250, x1: 250, z0: 325, z1: 612, h: 4 };
const doux = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => a + (b - a) * t;

/** Hasard reproductible. */
export function hasardFixe(g) { return () => { g = (g * 16807) % 2147483647; return g / 2147483647; }; }
const grille = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function bruit(x, z) {
    const i = Math.floor(x), j = Math.floor(z), a = doux(0, 1, x - i), b = doux(0, 1, z - j);
    return mel(mel(grille(i, j), grille(i + 1, j), a), mel(grille(i, j + 1), grille(i + 1, j + 1), a), b);
}
const relief = (x, z) => bruit(x, z) * 0.55 + bruit(x * 2.1 + 7, z * 2.1) * 0.28 + bruit(x * 4.3, z * 4.3 + 3) * 0.17;

/** Échantillonne une courbe de Catmull-Rom [x, z, h] à pas constant. */
export function tracer(points, ferme) {
    const n = points.length, P = (i) => points[ferme ? (i + n) % n : Math.max(0, Math.min(n - 1, i))], fin = ferme ? n : n - 1, dense = [];
    for (let i = 0; i < fin; i++) {
        const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], m = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]));
        for (let k = 0; k < m; k++) {
            const f = k / m;
            dense.push([0, 1, 2].map((q) => b[q] + 0.5 * f * (c[q] - a[q] + f * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + f * (3 * (b[q] - c[q]) + d[q] - a[q])))));
        }
    }
    dense.push(ferme ? dense[0] : P(n - 1));
    let total = 0; const cumul = [0];
    for (let i = 1; i < dense.length; i++) cumul.push(total += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    const nb = Math.max(2, Math.round(total / PAS)), pts = [];
    for (let i = 0, j = 0; i < nb + (ferme ? 0 : 1); i++) {
        const s = i / nb * total;
        while (j < cumul.length - 2 && cumul[j + 1] < s) j++;
        const f = (s - cumul[j]) / (cumul[j + 1] - cumul[j] || 1);
        pts.push({ x: mel(dense[j][0], dense[j + 1][0], f), z: mel(dense[j][1], dense[j + 1][1], f), h: mel(dense[j][2], dense[j + 1][2], f) });
    }
    pts.forEach((p, i) => {
        const a = pts[ferme ? (i - 1 + pts.length) % pts.length : Math.max(0, i - 1)], b = pts[ferme ? (i + 1) % pts.length : Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z);
        p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.pente = (b.h - a.h) / l;
    });
    pts.forEach((p, i) => { // courbure, pour la vitesse des adversaires
        const b = pts[ferme ? (i + 1) % pts.length : Math.min(pts.length - 1, i + 1)];
        p.courbe = Math.asin(Math.max(-1, Math.min(1, p.tx * b.tz - p.tz * b.tx))) / PAS;
    });
    return { pts, ferme, longueur: total };
}

const BOUCLE = [
    [-225, 430, 4], [0, 430, 4], [225, 430, 4], [360, 425, 4.5], [480, 370, 7], [565, 260, 10], [600, 120, 15], [575, -30, 23], [490, -165, 34], [350, -255, 48], [190, -310, 60], [40, -385, 69],
    [-110, -390, 67], [-250, -335, 58], [-375, -235, 45], [-465, -95, 31], [-500, 60, 20], [-475, 215, 11], [-405, 345, 6], [-320, 415, 4.2],
];
const rue = (nom, points, plus = {}) => ({ nom, genre: 'ville', l: 5, ...tracer(points, false), ...plus });
/** Toutes les routes. `l` = demi-largeur ; `glissiere` : on ne peut pas en sortir. */
export const ROUTES = [
    { nom: 'La Grande Boucle', genre: 'boucle', l: 6, ...tracer(BOUCLE, true) },
    { nom: 'Route du Bois', genre: 'bois', l: 4.5, ...tracer([[-497, 40, 21], [-420, 10, 23], [-300, 30, 24], [-190, 5, 24], [-90, 40, 21], [-60, 130, 15], [-10, 220, 9], [0, 300, 4.5], [0, 350, 4]], false) },
    rue('Rue Haute', [[-220, 350, 4], [220, 350, 4]]), rue('Rue des Docks', [[-220, 510, 4], [220, 510, 4]]),
    rue('Promenade', [[-220, 590, 4], [0, 590, 4], [220, 590, 4], [300, 580, 4], [345, 545, 4], [385, 480, 4.6], [410, 412, 5.1]]),
    ...[-220, -110, 0, 110, 220].map((x, i) => rue(`Rue ${i + 1}`, [[x, 350, 4], [x, 590, 4]])),
    rue('Chemin du Phare', [[330, 560, 4], [400, 575, 5], [455, 590, 7]], { l: 4 }),
];
/** Partie couverte de la Grande Boucle (indices de points). */
const proche = (r, x, z) => r.pts.reduce((m, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(r.pts[m].x - x, r.pts[m].z - z) ? i : m), 0);
export const TUNNEL = { a: proche(ROUTES[0], -75, -391), b: proche(ROUTES[0], -262, -328) };
export const dansTunnel = (r, i) => r === ROUTES[0] && i >= TUNNEL.a && i <= TUNNEL.b;

/** Circuits de course : ligne à suivre, nombre de tours. */
export const CIRCUITS = {
    centre: { nom: 'Le Centre', tours: 2, ...tracer([[-60, 430, 4], [90, 430, 4], [200, 430, 4], [220, 450, 4], [220, 570, 4], [200, 590, 4], [20, 590, 4], [0, 570, 4], [0, 530, 4], [-20, 510, 4], [-90, 510, 4], [-110, 490, 4], [-110, 450, 4], [-95, 430, 4]], true) },
    boucle: { nom: 'La Grande Boucle', tours: 1, pts: ROUTES[0].pts, ferme: true, longueur: ROUTES[0].longueur },
    bois: { nom: 'Le Bois', tours: 1, ...tracer([[0, 400, 4], [0, 350, 4], [0, 300, 4.5], [-10, 220, 9], [-60, 130, 15], [-90, 40, 21], [-190, 5, 24], [-300, 30, 24], [-420, 10, 23], [-470, 26, 21.7], [-492, 48, 20.7], [-501, 80, 18.7], [-475, 215, 11], [-405, 345, 6], [-320, 415, 4.2], [-225, 430, 4], [-80, 430, 4], [-15, 428, 4]], true) },
};
export const LIEUX = {
    garage: { nom: 'Garage de Léo', x: -55, z: 443 }, phare: { nom: 'Phare', x: 462, z: 591 }, belvedere: { nom: 'Belvédère', x: 45, z: -372 }, port: { nom: 'Port', x: 110, z: 596 },
    cinema: { nom: 'Vieux drive-in', x: -190, z: 14 }, tunnel: { nom: 'Tunnel de Port-Sombre', x: -60, z: -390 }, depart: { nom: 'Entrée de la ville', x: -330, z: 408 },
};

const CASE = 24, index = new Map(), cle = (i, j) => i * 4096 + j;
ROUTES.forEach((r) => r.pts.forEach((p, i) => { const k = cle(Math.floor(p.x / CASE), Math.floor(p.z / CASE)); if (!index.has(k)) index.set(k, []); index.get(k).push([r, i]); }));
/** Route la plus proche (jusqu'à ~48 m) : { route, i, lat (+ à droite), d, h, tx, tz } ou null. */
export function routeProche(x, z, portee = 2) {
    const ci = Math.floor(x / CASE), cj = Math.floor(z / CASE);
    let mieux = null;
    for (let a = -portee; a <= portee; a++) for (let b = -portee; b <= portee; b++) for (const [r, i] of index.get(cle(ci + a, cj + b)) ?? []) {
        const p = r.pts[i], dx = x - p.x, dz = z - p.z, long = Math.max(-PAS / 2, Math.min(PAS / 2, dx * p.tx + dz * p.tz)), qx = dx - p.tx * long, qz = dz - p.tz * long, d = Math.hypot(qx, qz), note = d - r.l;
        if (!mieux || note < mieux.note) mieux = { note, route: r, i, d, lat: -dx * p.tz + dz * p.tx, h: p.h + p.pente * long, tx: p.tx, tz: p.tz };
    }
    return mieux;
}
/** Relief sans les routes. */
export function naturel(x, z) {
    const rho = Math.hypot(x / 760, (z - 10) / 705) + (relief(x / 160, z / 160) - 0.5) * 0.09;
    const mont = (cx, cz, h, s) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
    let h = 5 + relief(x / 120, z / 120) * 14 + mont(60, -430, 62, 210) + mont(-165, -375, 58, 95) + mont(-330, -200, 26, 150) + mont(300, -60, 38, 130) + mont(-200, 160, 20, 90);
    h += (relief(x / 45, z / 45) - 0.5) * Math.min(26, h * 0.35);
    const v = Math.max(VILLE.x0 - x, x - VILLE.x1, VILLE.z0 - z, z - VILLE.z1); // la ville est plate
    h = mel(VILLE.h - 0.12, h, doux(0, 70, v));
    return mel(h, -9, doux(0.86, 0.99, rho));
}
/** Hauteur du sol, routes comprises. */
export function hauteur(x, z) {
    const n = naturel(x, z), p = routeProche(x, z);
    if (!p || dansTunnel(p.route, p.i)) return n;
    return mel(p.h - 0.18, n, doux(p.route.l + 10.5, p.route.l + 40, p.d));
}
/** Sol sous une voiture : la chaussée si on y est, sinon le terrain. */
export function sol(x, z) {
    const p = routeProche(x, z, 1);
    if (!p) return { h: hauteur(x, z), route: null, p };
    const bord = p.d - p.route.l;
    if (bord < 0 || dansTunnel(p.route, p.i)) return { h: p.h + 0.03, route: p.route, p };
    return { h: mel(p.h + 0.03, Math.max(hauteur(x, z), -0.6), doux(0, 1.5, bord)), route: null, p };
}
/** Vrai là où une glissière borde la route (montagne, côte, tunnel). */
export function glissiere(r, i) {
    if (dansTunnel(r, i)) return true;
    const p = r.pts[i];
    return r.genre === 'boucle' && (p.z < -60 || p.x > 440) && Math.hypot(p.x - LIEUX.belvedere.x, p.z - LIEUX.belvedere.z) > 34;
}

/** Prochain virage sur une ligne de points, depuis `i` : { dist (m), sens (1 droite, -1 gauche), force (1 à 3), vitesse conseillée (m/s) } ou null. */
export function prochainVirage(pts, i, portee = 40) {
    const n = pts.length, c = (k) => pts[(i + k + n) % n].courbe;
    for (let k = 0; k < portee; k++) {
        if (Math.abs(c(k)) < 0.0065) continue;
        const sens = Math.sign(c(k)); let angle = 0, max = 0, q = k;
        for (; q < k + 30 && c(q) * sens > 0.003; q++) { angle += c(q) * sens * PAS; max = Math.max(max, c(q) * sens); }
        if (angle >= 0.3) return { dist: k * PAS, sens, force: max > 0.045 ? 3 : max > 0.022 ? 2 : 1, vitesse: Math.sqrt(12.5 / max) };
        k = q; // simple ondulation : on regarde plus loin
    }
    return null;
}

// ---------- GPS : plus court chemin par les routes ----------
const debut = []; { let n = 0; for (const r of ROUTES) { debut.push(n); n += r.pts.length; } debut.push(n); }
const NOEUDS = ROUTES.flatMap((r) => r.pts), LIENS = NOEUDS.map(() => []);
ROUTES.forEach((r, k) => r.pts.forEach((p, i) => {
    const a = debut[k] + i, j = i + 1 < r.pts.length ? i + 1 : r.ferme ? 0 : -1;
    if (j >= 0) { LIENS[a].push([debut[k] + j, PAS]); LIENS[debut[k] + j].push([a, PAS]); }
    ROUTES.forEach((q, m) => { if (m <= k) return; q.pts.forEach((e, n) => { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < 5) { LIENS[a].push([debut[m] + n, d + 1]); LIENS[debut[m] + n].push([a, d + 1]); } }); });
}));
/** Points de route à suivre pour aller de (x, z) à (cx, cz). */
export function itineraire(x, z, cx, cz) {
    const a = routeProche(x, z, 5), b = routeProche(cx, cz, 5);
    if (!a || !b) return [];
    const de = debut[ROUTES.indexOf(a.route)] + a.i, vers = debut[ROUTES.indexOf(b.route)] + b.i, dist = new Float32Array(NOEUDS.length).fill(Infinity), avant = new Int32Array(NOEUDS.length).fill(-1);
    // Dijkstra par seaux d'un mètre.
    const seaux = [[de]]; dist[de] = 0;
    for (let k = 0; k < seaux.length; k++) for (const n of seaux[k] ?? []) {
        if (n === vers) { const res = []; for (let q = n; q >= 0; q = avant[q]) res.unshift(NOEUDS[q]); return res; }
        if (Math.round(dist[n]) !== k) continue;
        for (const [m, d] of LIENS[n]) if (dist[n] + d < dist[m] - 1e-3) { dist[m] = dist[n] + d; avant[m] = n; (seaux[Math.round(dist[m])] ??= []).push(m); }
    }
    return [];
}
