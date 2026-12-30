// Les voitures, sculptées par le calcul : coque lissée, vitres et passages de roue découpés dans la matière.
import * as THREE from 'three';
import { MODELES, JANTES } from './catalogue.js';

export { MODELES, JANTES };

const bornes = (a, b, v) => Math.max(a, Math.min(b, v));
/** Interpolation monotone d'un profil (pas de bosse parasite entre deux points). */
function profil(points, k) {
    const x = points.map((p) => p[0]), y = points.map((p) => p[k]), n = x.length;
    const d = y.slice(1).map((v, i) => (v - y[i]) / (x[i + 1] - x[i]));
    const m = y.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
    return (v) => {
        if (v <= x[0]) return y[0];
        if (v >= x[n - 1]) return y[n - 1];
        let i = 0; while (v > x[i + 1]) i++;
        const h = x[i + 1] - x[i], t = (v - x[i]) / h, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h * m[i + 1];
    };
}
/** Surface à partir d'une grille de points. */
function nappe(n, m, point) {
    const pos = [], index = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) pos.push(...point(i / n, j / m));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index); g.computeVertexNormals();
    return g;
}
const boite = (w, h, d, r = 0.02) => { // boîte aux bords adoucis
    const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
    r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    const cran = (t, demi) => Math.sign(t) * (Math.abs(t) > 0.45 ? demi : Math.abs(t) > 0.1 ? demi - r : 0);
    for (let i = 0; i < p.count; i++) {
        v.set(cran(p.getX(i), w / 2), cran(p.getY(i), h / 2), cran(p.getZ(i), d / 2));
        c.set(bornes(r - w / 2, w / 2 - r, v.x), bornes(r - h / 2, h / 2 - r, v.y), bornes(r - d / 2, d / 2 - r, v.z));
        v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
};

/** Peinture : passages de roue découpés, vitres, joints de porte, bandes de course et finition nacrée. */
function peinture(def, couleur, bande) {
    const m = new THREE.MeshPhysicalMaterial({ color: couleur, metalness: 0.35, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide });
    const { base, toit, montants, haut } = def.cabine;
    m.userData.uniforms = {
        uRoues: { value: new THREE.Vector4(def.roues[0], def.roues[1], def.r, def.r * 1.17) }, uCab: { value: new THREE.Vector4(base[0], toit[0], toit[1], base[1]) },
        uMontant: { value: new THREE.Vector2(montants[0], haut) }, uBande: { value: new THREE.Color(bande ?? '#ffffff') }, uBandes: { value: bande ? 1 : 0 }, uL: { value: def.L }, uPhare: { value: new THREE.Vector4(0, 0, 0, 0) }, uFeux: { value: new THREE.Vector2(0, 0.35) },
    };
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, m.userData.uniforms);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 zone; varying vec2 vZone; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zone; vP = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vZone; varying vec3 vP; uniform vec4 uRoues, uCab; uniform vec2 uMontant; uniform vec3 uBande; uniform float uBandes, uL; uniform vec4 uPhare; uniform vec2 uFeux;
float trait(float d, float l) { float w = fwidth(d); return 1. - smoothstep(l, l + max(w, .002), abs(d)); }
float bord(float d) { return smoothstep(0., max(fwidth(d), .003), d); }`)
            .replace('#include <color_fragment>', `#include <color_fragment>
float verre = 0., joint = 0., optique = 0., feu = 0.;
if (uPhare.x > 0. && vZone.x < .5) { // phares effilés (devant) et bandeau de feux (derrière)
  float a = abs(vP.x) / uPhare.x, yc = uPhare.y + (a - .72) * .16, h = .052 * smoothstep(.36, .62, a);
  optique = step(uL * .5 - .6, vP.z) * bord(a - .4) * bord(h - abs(vP.y - yc));
  float yf = uPhare.z, hf = .034 + .02 * smoothstep(.55, .95, a);
  feu = step(vP.z, -uL * .5 + .42) * bord(hf - abs(vP.y - yf));
}
float d1 = length(vec2(vP.z - uRoues.x, vP.y - uRoues.z)), d2 = length(vec2(vP.z - uRoues.y, vP.y - uRoues.z));
if (vZone.x < .5) {
  if (min(d1, d2) < uRoues.w && abs(vP.x) > .45) discard;
  joint = trait(min(d1, d2) - uRoues.w - .012, .012) * .6;
  float cote = step(.55, abs(vP.x));
  float porteAv = uCab.z + .34 + (vP.y - .6) * .12, porteAr = uMontant.x - .1 - (.8 - vP.y) * .1;
  joint = max(joint, cote * step(.27, vP.y) * max(trait(vP.z - porteAv, .004), trait(vP.z - porteAr, .004)));
  joint = max(joint, cote * step(porteAr, vP.z) * step(vP.z, porteAv) * trait(vP.y - .275, .004));
  joint = max(joint, (1. - cote) * step(uCab.w, vP.z) * step(vP.z, uL * .5 - .2) * trait(abs(vP.x) - .6, .004));
  joint = max(joint, (1. - cote) * step(.5, vP.y) * trait(vP.z - uL * .5 + .2, .004));
} else {
  float av = bord(vP.z - uCab.z - .05) * bord(vZone.y - abs(vP.x) - .06) * bord(uCab.w - .04 - vP.z);
  float ar = bord(uCab.y - .07 - vP.z) * bord(vZone.y - abs(vP.x) - .1) * bord(vP.z - uCab.x - .06);
  float v = vZone.x - 1.;
  float zAv = mix(uCab.w - .16, uCab.z + .02, v), zAr = mix(uCab.x + .5, uCab.y - .02, v);
  float lat = bord(v - .1) * bord(.86 - v) * bord(zAv - vP.z) * bord(vP.z - zAr) * bord(abs(vP.x) - vZone.y + .13);
  lat *= 1. - trait(vP.z - uMontant.x, .035);
  verre = max(max(av, ar), lat);
}
float bandeau = uBandes * (1. - verre) * step(.5, vP.y) * bord(.34 - abs(vP.x)) * bord(abs(vP.x) - .07);
diffuseColor.rgb = mix(diffuseColor.rgb, uBande, bandeau);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .015, .018), verre);
diffuseColor.rgb *= 1. - .92 * joint * (1. - verre);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08, .09, .1), optique); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .004, .004), feu);`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float barre = optique * smoothstep(.034, .012, abs(vP.y - uPhare.y - (abs(vP.x) / max(uPhare.x, .01) - .72) * .16 - .012));
totalEmissiveRadiance += vec3(.85, .93, 1.) * (barre * (.25 + uPhare.w * 7.) + optique * uPhare.w * .6) + vec3(1., .015, .008) * feu * uFeux.y;`)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .06, max(verre, max(optique, feu)));')
            .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0., max(verre, max(optique, feu)));');
    };
    m.customProgramCacheKey = () => 'peinture';
    return m;
}

/** Coque et cabine d'un modèle ; la hauteur du toit et les largeurs servent aussi à poser les accessoires. */
function carrosserie(def) {
    const [bas, epaule, dessus, large] = [1, 2, 3, 4].map((k) => profil(def.coque, k)), L = def.L / 2, W = def.W / 2;
    const zs = (t) => { const u = t * 2 - 1; return L * Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.35); }; // plus dense aux extrémités
    const coque = nappe(110, 56, (t, s) => {
        if (t === 0 || t === 1) return [0, (bas(zs(t)) + dessus(zs(t))) / 2, zs(t)]; // bouts fermés
        const z = zs(t < 0.02 ? 0.0001 : t > 0.98 ? 0.9999 : t), w = W * large(z), b = bas(z), e = epaule(z), d = dessus(z), a = s * 2 - 1, k = Math.abs(a), sg = Math.sign(a) || 1;
        // De la jupe (0) au milieu du capot (1), en passant par l'épaule.
        let x, y;
        const u = 1 - k;
        if (u < 0.1) { x = w * (0.8 + 0.16 * (u / 0.1)); y = b + 0.03 * (u / 0.1) ** 2; }
        else if (u < 0.55) { const f = (u - 0.1) / 0.45; x = w * (0.96 + 0.045 * Math.sin(f * Math.PI * 0.72) - 0.035 * f * f); y = b + 0.03 + (e - b - 0.03) * f; x -= 0.012 * Math.exp(-(((f - 0.72) / 0.05) ** 2)); }
        else { const f = (u - 0.55) / 0.45, q = Math.sin(f * Math.PI / 2); x = w * (0.985 * (1 - f) ** 0.72 + 0 * q); y = e + (d - e) * (1 - (1 - f) ** 2.6); }
        return [sg * x, y, z];
    });
    const { base, toit, haut, serre } = def.cabine;
    const ligne = (z) => { // hauteur du toit, de la base de la lunette à celle du pare-brise
        const pied = dessus(z) - 0.03;
        if (z < toit[0]) { const f = bornes(0, 1, (z - base[0]) / (toit[0] - base[0])); return pied + (haut - 0.035 - pied) * Math.sin(f * Math.PI / 2) ** 0.92; }
        if (z > toit[1]) { const f = bornes(0, 1, (base[1] - z) / (base[1] - toit[1])); return pied + (haut - 0.03 - pied) * Math.sin(f * Math.PI / 2) ** 0.88; }
        const f = (z - toit[0]) / (toit[1] - toit[0]); return haut - 0.033 + 0.033 * Math.sin(f * Math.PI);
    };
    const zones = [], cabine = nappe(80, 40, (t, s) => {
        const z = base[0] + (base[1] - base[0]) * t, y1 = ligne(z), y0 = epaule(z) + (dessus(z) - epaule(z)) * 0.55, a = s * 2 - 1, k = Math.abs(a), u = 1 - k;
        const bout = Math.min(1, Math.min(z - base[0], base[1] - z) / 0.28), w0 = W * large(z) * (0.9 - 0.1 * (1 - Math.sqrt(Math.max(0, bout)))), v = bornes(0, 1, (y1 - y0) / (haut - y0)), w1 = w0 + (W * serre * 0.92 - w0) * v;
        let x, y, f;
        if (u < 0.6) { f = u / 0.6; x = w0 + (w1 - w0) * f + 0.02 * Math.sin(f * Math.PI); y = y0 + (y1 - 0.05 * v - y0) * f; }
        else { f = (u - 0.6) / 0.4; x = w1 * (1 - f) ** 0.8; y = y1 - 0.05 * v + (0.05 * v) * (1 - (1 - f) ** 2.4); f = 1; }
        const demi = u < 0.6 ? w0 + (w1 - w0) * f : w1;
        zones.push(1 + Math.min(1, Math.max(0, (y - y0) / Math.max(0.02, y1 - y0))), demi);
        return [(Math.sign(a) || 1) * x, y, z];
    });
    coque.setAttribute('zone', new THREE.Float32BufferAttribute(new Float32Array(coque.attributes.position.count * 2), 2));
    cabine.setAttribute('zone', new THREE.Float32BufferAttribute(zones, 2));
    return { coque, cabine, bas, epaule, dessus, large, ligne };
}

/** Une roue : pneu sculpté, jante au choix, disque de frein. Axe selon x, face visible vers +x. */
function creerRoue(def, jante, mats) {
    const g = new THREE.Group(), { r, large: l } = def, R = r * 0.68;
    const tour = (points, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), 40).rotateZ(-Math.PI / 2), m); g.add(o); return o; };
    tour([[R, -l / 2], [r * 0.93, -l / 2], [r * 0.985, -l * 0.4], [r, -l * 0.25], [r, -l * 0.06], [r * 0.975, -l * 0.04], [r * 0.975, l * 0.04], [r, l * 0.06], [r, l * 0.25], [r * 0.985, l * 0.4], [r * 0.93, l / 2], [r * 0.8, l * 0.53], [R, l / 2]], mats.pneu);
    tour([[R * 0.9, -l / 2], [R, -l * 0.45], [R * 0.93, 0], [R, l * 0.45], [R * 1.02, l * 0.5], [R * 0.95, l * 0.5], [R * 0.9, l * 0.3], [R * 0.86, -l / 2]], mats.jante);
    tour([[0.02, -0.01], [R * 0.72, -0.01], [R * 0.72, 0.012], [0.02, 0.012]], mats.disque);
    const etrier = new THREE.Mesh(boite(0.05, R * 0.5, 0.07, 0.015), mats.etrier); etrier.position.set(0.015, 0, -R * 0.62); g.add(etrier);
    tour([[0.0, l * 0.44], [R * 0.13, l * 0.43], [R * 0.2, l * 0.36], [R * 0.22, l * 0.2]], mats.jante);
    const nb = { 'etoile': 5, rayons: 12, turbine: 9, pleine: 6 }[jante] ?? 5;
    for (let i = 0; i < nb; i++) {
        const ep = { 'etoile': 0.055, rayons: 0.016, turbine: 0.045, pleine: 0.15 }[jante], b = new THREE.Mesh(boite(0.028, R * 0.86, ep, 0.01), mats.jante), pivot = new THREE.Group();
        b.position.set(l * 0.33, R * 0.53, 0); b.rotation.set(0, jante === 'turbine' ? 0.7 : 0, 0.13); pivot.rotation.x = i / nb * Math.PI * 2; pivot.add(b); g.add(pivot);
        if (jante === 'etoile') { b.scale.z = 0.62; b.position.z = -0.03; const c = b.clone(); c.position.z = 0.03; pivot.add(c); }
        const ecrou = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.02, 6).rotateZ(Math.PI / 2), mats.disque); ecrou.position.set(l * 0.41, R * 0.13, 0); pivot.add(ecrou);
    }
    return g;
}

/** Regroupe les maillages fixes d'un groupe par matière. */
function reunir(g) {
    g.updateMatrixWorld(true);
    const inv = g.matrixWorld.clone().invert(), lots = new Map();
    g.traverse((o) => { if (o.isMesh) { if (!lots.has(o.material)) lots.set(o.material, []); lots.get(o.material).push(o); } });
    const sortie = [];
    for (const [m, liste] of lots) {
        const pos = [], nor = [], index = [], zone = [], avecZone = !!liste[0].geometry.attributes.zone;
        for (const o of liste) {
            const q = o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv), b = pos.length / 3;
            for (const v of q.attributes.position.array) pos.push(v);
            for (const v of q.attributes.normal.array) nor.push(v);
            if (avecZone) for (const v of q.attributes.zone.array) zone.push(v);
            for (const i of q.index.array) index.push(b + i);
        }
        const q = new THREE.BufferGeometry();
        q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        if (avecZone) q.setAttribute('zone', new THREE.Float32BufferAttribute(zone, 2));
        q.setIndex(index);
        const o = new THREE.Mesh(q, m); o.castShadow = true; sortie.push(o);
    }
    g.clear(); g.add(...sortie);
    return g;
}
function plaque(texte) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 56;
    const c = cv.getContext('2d'); c.fillStyle = '#e9e9e4'; c.fillRect(0, 0, 256, 56); c.fillStyle = '#1c3f94'; c.fillRect(0, 0, 26, 56); c.fillRect(230, 0, 26, 56);
    c.fillStyle = '#111'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.fillText(texte, 128, 43, 190);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
}

let ombre = null;
function matOmbre() {
    if (ombre) return ombre;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.filter = 'blur(13px)'; c.fillStyle = '#000'; c.fillRect(30, 26, 68, 76);
    ombre = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    return ombre;
}

/** Construit une voiture. `look` : { couleur, bande, jante, aileron, neon, plaque }. */
export function creerVoiture(id, look = {}) {
    const def = MODELES[id], g = new THREE.Group(), fixe = new THREE.Group(), c = carrosserie(def), L = def.L / 2, W = def.W / 2;
    const std = (color, roughness, metalness = 0, plus = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...plus });
    const mats = {
        peinture: peinture(def, look.couleur ?? '#c8232c', look.bande), noir: std('#0b0c0e', 0.55), chrome: std('#c9ced2', 0.15, 1), peintureUnie: std(look.couleur ?? '#c8232c', 0.3, 0.35), pneu: std('#101113', 0.88),
        jante: std(look.coulJante ?? '#b9bec4', 0.25, 0.9), disque: std('#6e7378', 0.35, 0.9), etrier: std('#b3202a', 0.4),
        phare: std('#e8eef5', 0.08, 0.1, { emissive: '#dfeaff', emissiveIntensity: 0 }), stop: std('#4a0508', 0.12, 0, { emissive: '#ff0a06', emissiveIntensity: 0.4 }), cligno: std('#b56a12', 0.2, 0, { emissive: '#ff8a1a', emissiveIntensity: 0.15 }),
    };
    const poser = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); fixe.add(o); return o; };
    poser(c.coque, mats.peinture, 0, 0, 0); poser(c.cabine, mats.peinture, 0, 0, 0);
    // Dessous, puits de roue, bas de caisse
    poser(boite(def.W * 0.8, 0.12, def.L * 0.84), mats.noir, 0, c.bas(0) + 0.05, 0);
    for (const z of def.roues) for (const s of [-1, 1]) {
        poser(new THREE.CylinderGeometry(def.r * 1.2, def.r * 1.2, 0.42, 32, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#060607', roughness: 1, side: THREE.DoubleSide }), s * (W - 0.3), def.r, z);
    }
    for (const s of [-1, 1]) poser(boite(0.07, 0.09, def.roues[1] - def.roues[0] - def.r * 2.5), mats.noir, s * (W * 0.94), c.bas(0) + 0.035, (def.roues[0] + def.roues[1]) / 2);
    // Avant : calandre, phares, bouclier
    const av = (dz) => L - dz, yAv = (c.epaule(av(0.1)) + c.bas(av(0.1))) / 2 + 0.02, lAv = W * c.large(av(0.12));
    const courbe = (largeur, haut, m, y, z, n = 14, fleche = 0.12, prof = 0.05) => { // bande bombée qui suit le pare-chocs
        const f = Math.sign(z), o = nappe(n, 4, (t, s) => { const x = (t * 2 - 1) * largeur, k = s * 2 - 1; return [x * f, y + k * haut / 2, z - f * fleche * (Math.abs(x) / W) ** 3 + f * prof * (1 - k ** 4) * (1 - Math.abs(t * 2 - 1) ** 6)]; }); return poser(o, m, 0, 0, 0);
    };
    const vieux = def.phare === 'double', u = mats.peinture.userData.uniforms;
    courbe(lAv * (vieux ? 0.86 : 0.62), vieux ? 0.2 : 0.13, mats.noir, yAv + (vieux ? 0.06 : -0.05), av(vieux ? -0.02 : 0.09), 16, vieux ? 0.05 : 0.22);
    if (vieux) { for (let i = -2; i <= 2; i++) courbe(lAv * 0.84, 0.008, mats.chrome, yAv + 0.06 + i * 0.036, av(-0.045), 16, 0.05, 0.02); courbe(lAv * 0.99, 0.085, mats.chrome, c.bas(av(0.1)) + 0.13, av(-0.03), 20, 0.12, 0.05); courbe(lAv * 0.99, 0.085, mats.chrome, c.bas(-av(0.1)) + 0.13, -av(-0.03), 20, 0.12, 0.05); }
    courbe(lAv * 0.85, 0.05, mats.noir, c.bas(av(0.15)) + 0.05, av(0.02), 16, 0.3, 0.06);
    const yPh = c.epaule(av(0.16)) - (vieux ? 0.06 : 0.02);
    for (const s of [-1, 1]) {
        if (def.phare !== 'fin') for (const [dx, r] of vieux ? [[0.88, 0.078], [0.66, 0.078]] : [[0.72, 0.115]]) {
            const z = av(vieux ? -0.03 : 0.1);
            poser(new THREE.SphereGeometry(r, 24, 14).scale(1, 1, 0.45), mats.phare, s * lAv * dx, yPh - (vieux ? 0 : 0.03), z); poser(new THREE.TorusGeometry(r * 1.05, 0.012, 10, 28), mats.chrome, s * lAv * dx, yPh - (vieux ? 0 : 0.03), z + 0.005);
        }
        poser(boite(0.13, 0.035, 0.04), mats.cligno, s * lAv * 0.7, c.bas(av(0.1)) + (vieux ? 0.24 : 0.13), av(vieux ? -0.02 : 0.1));
        // Rétroviseurs, poignées
        const zR = def.cabine.base[1] - 0.42, xR = W * c.large(zR) * 0.93, yR = c.epaule(zR) + 0.12;
        poser(boite(0.17, 0.11, 0.1, 0.045), mats.peintureUnie, s * (xR + 0.1), yR, zR); poser(boite(0.13, 0.08, 0.01), mats.chrome, s * (xR + 0.1), yR, zR - 0.05); poser(boite(0.08, 0.025, 0.04), mats.noir, s * (xR - 0.02), yR - 0.05, zR);
        const zP = def.cabine.montants[0] + 0.08; poser(boite(0.022, 0.024, 0.15), vieux ? mats.chrome : mats.noir, s * W * c.large(zP) * 0.985, c.epaule(zP) - 0.09, zP);
    }
    // Arrière : bandeau de feux, plaque, échappements
    const yF = c.epaule(-av(0.12)) - 0.06, lAr = W * c.large(-av(0.1));
    if (vieux) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) poser(boite(0.14, 0.1, 0.05, 0.015), mats.stop, s * lAr * (0.86 - i * 0.18), yF, -av(-0.01));
    courbe(lAr * 0.72, 0.13, mats.noir, c.bas(-av(0.2)) + 0.09, -av(0.06), 16, 0.12, 0.05);
    for (const s of [-1, 1]) poser(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 20, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9aa0a5', metalness: 1, roughness: 0.2, side: THREE.DoubleSide }), s * lAr * 0.55, c.bas(-av(0.2)) + 0.07, -av(-0.02));
    // Essuie-glaces, antenne
    const zE = def.cabine.base[1] - 0.05; for (const x of [-0.35, 0.2]) poser(boite(0.5, 0.012, 0.012), mats.noir, x, c.dessus(zE) + 0.025, zE - 0.03, 0, 0.14, 0.05);
    if (look.aileron) { const z = -av(0.22), y = c.dessus(z); for (const s of [-1, 1]) poser(boite(0.03, 0.22, 0.16), mats.noir, s * W * 0.62, y + 0.1, z); poser(boite(def.W * 0.9, 0.028, 0.27), mats.peintureUnie, 0, y + 0.22, z - 0.03, 0.12); }
    if (!vieux) u.uPhare.value.set(def.phare === 'fin' ? lAv : 0.0001, c.epaule(av(0.2)) - 0.045, yF, 0);
    reunir(fixe); g.add(fixe);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.11), plaque(look.plaque ?? 'SOPHIE')); p.position.set(0, s > 0 ? c.bas(av(0.1)) + 0.13 : yF - 0.17, s * (L + (vieux ? 0.085 : 0.035))); p.rotation.y = s > 0 ? 0 : Math.PI; g.add(p); }
    // Ombre douce sous la voiture : elle reste collée au sol même sans soleil.
    const flou = new THREE.Mesh(new THREE.PlaneGeometry(def.W * 1.45, def.L * 1.22).rotateX(-Math.PI / 2), matOmbre()); flou.position.y = 0.035; flou.renderOrder = 1; g.add(flou);
    const roues = [];
    for (const [i, z] of def.roues.entries()) for (const s of [-1, 1]) {
        const pivot = new THREE.Group(), axe = new THREE.Group(), roue = reunir(creerRoue(def, look.jante ?? JANTES[0], mats));
        if (s < 0) roue.rotation.y = Math.PI;
        axe.add(roue); pivot.add(axe); pivot.position.set(s * (W - def.large / 2 - 0.01), def.r, z); g.add(pivot);
        roues.push({ pivot, axe, avant: i === 1 });
    }
    /** Allume phares et feux ; `frein` renforce les feux arrière. */
    const eclairer = (phares, frein) => {
        mats.phare.emissiveIntensity = phares * 6; u.uPhare.value.w = phares;
        mats.stop.emissiveIntensity = u.uFeux.value.y = phares * 0.7 + (frein ? 3 : 0.12);
    };
    g.userData = { def, mats, roues, eclairer, hauteur: def.cabine.haut, phares: [new THREE.Vector3(lAv * 0.7, yPh, L), new THREE.Vector3(-lAv * 0.7, yPh, L)], feux: [new THREE.Vector3(lAr * 0.7, yF, -L), new THREE.Vector3(-lAr * 0.7, yF, -L)] };
    return g;
}
