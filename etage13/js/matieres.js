// Matières, textures et outils de géométrie partagés par le décor et les personnages.
import * as THREE from 'three';

/** Hasard reproductible : le décor est le même à chaque visite. */
export function hasardFixe(graine) {
    let g = graine;
    return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
export function toile(w, h, peindre) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    peindre(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}
const cache = new Map();
/** Matière unie, partagée : deux pièces de même matière sont fusionnées ensemble. */
export function mat(color, roughness = 0.7, plus = null) {
    if (plus) return new THREE.MeshStandardMaterial({ color, roughness, ...plus });
    const cle = `${color}/${roughness}`;
    if (!cache.has(cle)) cache.set(cle, new THREE.MeshStandardMaterial({ color, roughness }));
    return cache.get(cle);
}
const chargeur = new THREE.TextureLoader();
/** Vraie matière photographiée ; les UV sont en mètres et le motif mesure `taille` mètres. */
export function photo(id, color, taille, plus = {}) {
    const lire = (genre) => {
        const t = chargeur.load(new URL(`../assets/matieres/${id}_${genre}.webp`, import.meta.url).href);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(1 / taille, 1 / taille);
        t.anisotropy = 8;
        if (genre === 'diff') t.colorSpace = THREE.SRGBColorSpace;
        return t;
    };
    return new THREE.MeshStandardMaterial({ color, map: lire('diff'), normalMap: lire('nor_gl'), roughnessMap: lire('arm'), vertexColors: true, ...plus });
}

/** Boîte aux arêtes arrondies (UV en mètres) : les bords accrochent la lumière. */
export function boiteRonde(w, h, d, r = 0.012) {
    r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    const geo = new THREE.BoxGeometry(3, 3, 3, 3, 3, 3), { position: p, normal: n, uv } = geo.attributes;
    const v = new THREE.Vector3(), c = new THREE.Vector3(), face = new THREE.Vector3();
    const cran = (t, demi) => Math.sign(t) * (Math.abs(t) > 1 ? demi : demi - r);
    for (let i = 0; i < p.count; i++) {
        v.set(cran(p.getX(i), w / 2), cran(p.getY(i), h / 2), cran(p.getZ(i), d / 2));
        face.fromBufferAttribute(n, i);
        c.set(Math.max(r - w / 2, Math.min(v.x, w / 2 - r)), Math.max(r - h / 2, Math.min(v.y, h / 2 - r)), Math.max(r - d / 2, Math.min(v.z, d / 2 - r)));
        v.sub(c).normalize();
        n.setXYZ(i, v.x, v.y, v.z);
        v.multiplyScalar(r).add(c);
        p.setXYZ(i, v.x, v.y, v.z);
        uv.setXY(i, Math.abs(face.x) > 0.5 ? v.z : v.x, Math.abs(face.y) > 0.5 ? v.z : v.y);
    }
    return geo;
}

/**
 * Volume défini par des anneaux [x, y, z, rayonX, rayonZ], de haut en bas. `plis` : ondulation du tissu.
 * UV : u fait le tour (0.5 = devant), v va de 1 (haut) à 0 (bas).
 */
export function anneaux(liste, { tour = 24, pas = 4, plis = 0, ferme = true } = {}) {
    const courbe = (k, t) => { // interpolation de Catmull-Rom entre anneaux
        const i = Math.min(liste.length - 2, Math.floor(t)), f = t - i, a = liste[Math.max(0, i - 1)][k], b = liste[i][k], c = liste[i + 1][k], d = liste[Math.min(liste.length - 1, i + 2)][k];
        return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    };
    const pos = [], uv = [], index = [], n = (liste.length - 1) * pas;
    for (let i = 0; i <= n; i++) {
        const [x, y, z, rx, rz] = [0, 1, 2, 3, 4].map((k) => courbe(k, i / pas));
        for (let j = 0; j <= tour; j++) {
            const a = j / tour * Math.PI * 2 + Math.PI; // couture dans le dos
            const g = 1 + plis * (Math.sin(a * 3 + y * 31) * 0.6 + Math.sin(a * 5 - y * 47 + x * 20) * 0.4);
            pos.push(x + Math.sin(a) * rx * g, y, z + Math.cos(a) * rz * g);
            uv.push(j / tour, 1 - i / n);
            if (i < n && j < tour) { const k = i * (tour + 1) + j, s = k + tour + 1; index.push(k, s, k + 1, k + 1, s, s + 1); }
        }
    }
    if (ferme) for (const [i, sens] of [[0, 1], [n, -1]]) {
        const [x, y, z] = [0, 1, 2].map((k) => courbe(k, i / pas)), centre = pos.length / 3, base = i * (tour + 1);
        pos.push(x, y, z); uv.push(0.5, 1 - i / n);
        for (let j = 0; j < tour; j++) index.push(centre, ...(sens > 0 ? [base + j, base + j + 1] : [base + j + 1, base + j]));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const nor = geo.attributes.normal; // efface la couture
    for (let i = 0; i <= n; i++) {
        const a = i * (tour + 1), b = a + tour, v = new THREE.Vector3().fromBufferAttribute(nor, a).add(new THREE.Vector3().fromBufferAttribute(nor, b)).normalize();
        nor.setXYZ(a, v.x, v.y, v.z); nor.setXYZ(b, v.x, v.y, v.z);
    }
    return geo;
}

/** Réunit des maillages en un seul par matière : beaucoup moins d'appels de dessin. */
export function fusionner(maillages) {
    const lots = new Map();
    for (const o of maillages) {
        const cle = `${o.material.uuid}/${o.castShadow}`;
        if (!lots.has(cle)) lots.set(cle, []);
        lots.get(cle).push(o);
    }
    return [...lots.values()].map((lot) => {
        const noms = [['position', 3], ['normal', 3], ['uv', 2]];
        if (lot[0].material.vertexColors) noms.push(['color', 3]);
        const sorties = noms.map(() => []), index = [];
        for (const o of lot) {
            const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), base = sorties[0].length / 3;
            noms.forEach(([nom], i) => { const a = geo.attributes[nom]; for (let k = 0; k < a.count; k++) for (let j = 0; j < noms[i][1]; j++) sorties[i].push(a.getComponent(k, j)); });
            for (const i of geo.index.array) index.push(base + i);
            geo.dispose();
        }
        const geo = new THREE.BufferGeometry();
        noms.forEach(([nom, taille], i) => geo.setAttribute(nom, new THREE.Float32BufferAttribute(sorties[i], taille)));
        geo.setIndex(index);
        const o = new THREE.Mesh(geo, lot[0].material);
        o.castShadow = lot[0].castShadow; o.receiveShadow = lot[0].receiveShadow;
        return o;
    });
}
/** Fusionne les maillages directement contenus dans un groupe (ses sous-groupes restent mobiles). */
export function compacter(groupe) {
    const enfants = groupe.children.filter((o) => o.isMesh);
    for (const o of enfants) { o.updateMatrix(); o.matrixWorld.copy(o.matrix); }
    groupe.remove(...enfants);
    groupe.add(...fusionner(enfants));
    for (const o of enfants) o.geometry.dispose();
}
