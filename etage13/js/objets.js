// Les objets du sac en 3D (taille réelle, en mètres), la tasse fumante et la main qui la tient.
import * as THREE from 'three';
import { anneaux, boiteRonde, compacter, hasardFixe, mat, toile } from './matieres.js';

const PI = Math.PI, V = (x, y) => new THREE.Vector2(x, y);
const RAYON = 0.041, HAUT = 0.095, FOND = 0.008;
const PROFIL = [[0, 0], [0.029, 0], [0.031, 0.002], [0.032, 0.005], [0.036, 0.01], [0.0395, 0.02], [RAYON, 0.035], [RAYON, 0.088], [0.0405, 0.0935], [0.039, HAUT], [0.0375, 0.0935], [0.0368, 0.088], [0.0365, 0.035], [0.034, 0.016], [0.028, 0.009], [0, FOND]];

/** Tasse en céramique : bord arrondi, vraie épaisseur. */
export const geoTasse = (tour = 40) => new THREE.LatheGeometry(PROFIL.map(([x, y]) => V(x, y)), tour);
export const geoAnse = () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.037, 0.078], [0.056, 0.08], [0.067, 0.066], [0.066, 0.042], [0.053, 0.024], [0.036, 0.022]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 24, 0.0055, 10);

let bouffee = null;
const texBouffee = () => bouffee ??= toile(128, 128, (c) => {
    const h = hasardFixe(5);
    for (let i = 0; i < 26; i++) {
        const a = h() * 7, d = h() * 26, r = 12 + h() * 22, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    }
});
/** Vapeur : des volutes qui montent, s'étirent et se dissipent. */
export function creerVapeur(taille = 1, n = 7) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: texBouffee(), transparent: true, depthWrite: false, opacity: 0 })));
    g.userData.animer = (temps, force = 1) => g.children.forEach((s, i) => {
        const t = (temps * 0.32 + i / n) % 1, a = i * 2.4;
        s.position.set((Math.sin(a + t * 4 + temps * 0.5) * 0.013 * (0.4 + t)) * taille, t * 0.13 * taille, Math.cos(a) * 0.01 * taille);
        s.scale.set((0.028 + t * 0.045) * taille, (0.045 + t * 0.075) * taille, 1);
        s.material.rotation = Math.sin(a + t * 2) * 0.6;
        s.material.opacity = Math.sin(PI * Math.min(1, t * 1.15)) ** 1.5 * 0.5 * force;
    });
    return g;
}
const texCafe = () => toile(256, 256, (c) => {
    const h = hasardFixe(9), g = c.createRadialGradient(128, 128, 10, 128, 128, 128);
    g.addColorStop(0, '#2a1409'); g.addColorStop(0.72, '#321809'); g.addColorStop(0.9, '#7a4a22'); g.addColorStop(1, '#b07a42');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { // petites bulles de mousse près du bord
        const a = h() * 7, d = 88 + h() * 34, r = 1 + h() * 4;
        c.beginPath(); c.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r, 0, 7); c.fillStyle = 'rgba(196,146,90,.45)'; c.fill(); c.strokeStyle = 'rgba(240,205,160,.5)'; c.lineWidth = 0.8; c.stroke();
    }
});
const texFond = (texte) => toile(256, 256, (c) => {
    c.fillStyle = '#e4ddcb'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(80,40,15,.55)'; c.lineWidth = 9; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke();
    c.fillStyle = '#2a120a'; c.textAlign = 'center';
    const mots = texte.split(' '), lignes = [];
    for (const m of mots) { if (lignes.length && (lignes.at(-1) + m).length < 9) lignes[lignes.length - 1] += ` ${m}`; else lignes.push(m); }
    const t = Math.min(46, 170 / lignes.length);
    c.font = `bold ${t}px "Comic Sans MS", cursive`;
    lignes.forEach((l, i) => c.fillText(l, 128, 128 + (i - (lignes.length - 1) / 2) * t * 1.05 + t * 0.33, 190));
});

/** Tasse de café dont le niveau change (`userData.niveau(0 à 1)`), avec sa vapeur. */
export function creerTasse(fond = 'MOREL & FILS') {
    const g = new THREE.Group(), email = new THREE.MeshPhysicalMaterial({ color: '#8e2f28', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12, emissive: '#8e2f28', emissiveIntensity: 0.05 });
    g.add(new THREE.Mesh(geoTasse(56), email), new THREE.Mesh(geoAnse(), email));
    const logo = new THREE.Mesh(new THREE.CylinderGeometry(RAYON + 0.0003, RAYON + 0.0003, 0.036, 32, 1, true, -0.85, 1.7), mat('#fff', 0.4, { transparent: true, map: toile(512, 220, (c) => {
        c.fillStyle = '#efe6d2'; c.textAlign = 'center'; c.font = 'bold 74px Georgia, serif'; c.fillText('MOREL', 256, 86); c.font = 'italic 50px Georgia, serif'; c.fillText('& Fils', 256, 146);
        c.fillRect(120, 172, 272, 4); c.font = '26px Georgia, serif'; c.fillText('DEPUIS 1962', 256, 208);
    }) }));
    logo.position.y = 0.056;
    const texte = new THREE.Mesh(new THREE.CircleGeometry(0.0285, 32), mat('#fff', 0.5, { map: texFond(fond) }));
    texte.rotation.x = -PI / 2; texte.position.y = FOND + 0.0022;
    const cafe = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshPhysicalMaterial({ map: texCafe(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }));
    cafe.rotation.x = -PI / 2;
    const vapeur = creerVapeur();
    g.add(logo, texte, cafe, vapeur);
    g.userData.niveau = (n) => {
        const y = 0.013 + n * 0.07;
        cafe.visible = n > 0.01; cafe.position.y = y; vapeur.position.y = y;
        cafe.scale.setScalar(y > 0.035 ? 0.0367 : 0.0305 + (y - 0.013) / 0.022 * 0.006);
    };
    g.userData.animer = (temps, force) => vapeur.userData.animer(temps, cafe.visible ? force : 0);
    g.userData.niveau(1);
    return g;
}

/** Verseuse penchée au-dessus de la tasse, tenue par `poing`. Son bec est à l'origine. */
export function creerVerseuse(poing) {
    const g = new THREE.Group(), v = new THREE.Group(), noir = mat('#1b1d21', 0.3, {}), p = (geo, m) => { const o = new THREE.Mesh(geo, m); v.add(o); return o; };
    const tour = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => V(x, y)), 44);
    p(tour([[0, 0.002], [0.056, 0.002], [0.066, 0.012], [0.069, 0.05], [0.066, 0.075], [0, 0.075]]), new THREE.MeshStandardMaterial({ color: '#2a1409', roughness: 0.08 }));
    p(tour([[0, 0], [0.058, 0], [0.069, 0.012], [0.073, 0.055], [0.069, 0.1], [0.052, 0.135], [0.049, 0.155], [0.054, 0.168]]), mat('#d5e6e6', 0.03, { transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }));
    p(tour([[0.0515, 0.14], [0.055, 0.142], [0.0525, 0.158], [0.0495, 0.158]]), mat('#c3c8cc', 0.2, { metalness: 0.8 }));
    p(tour([[0, 0.178], [0.044, 0.176], [0.05, 0.17], [0.05, 0.163]]), noir);
    p(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.05, 0.15], [0.105, 0.152], [0.118, 0.125], [0.112, 0.06], [0.07, 0.045]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 30, 0.0085, 12), noir);
    poing.position.set(0.116, 0.095, 0); poing.rotation.x = PI / 2; poing.rotateZ(PI);
    // La manche continue jusqu'au bord de l'écran
    const suite = new THREE.Mesh(anneaux([[0, -0.27, 0, 0.053, 0.053], [0, -0.45, 0, 0.062, 0.062], [0, -0.9, 0, 0.08, 0.08]], { tour: 24, plis: 0.03 }), poing.children.find((o) => o.material.map).material);
    suite.position.set(0.03, -0.03, 0.045); suite.rotation.x = -1.15; poing.add(suite);
    v.add(poing);
    v.position.set(0.054, -0.168, 0); // le bec à l'origine, puis on penche autour de lui
    g.add(v); g.rotation.z = 1.05;
    g.traverse((o) => { o.castShadow = false; });
    return new THREE.Group().add(g);
}

/** Main gauche refermée sur la tasse (posée à l'origine), avec sa manche. */
export function creerMainTasse(tasse) {
    const g = new THREE.Group(), chair = mat('#dcb191', 0.58, { emissive: '#dcb191', emissiveIntensity: 0.04 }), ongle = mat('#ecc9b4', 0.3, {});
    const p = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    const R = RAYON + 0.009;
    // Un doigt = tube qui s'affine, enroulé autour de la tasse (angle 0 = gauche, positif = vers le fond).
    const doigt = (y, de, a, r, monte = 0) => {
        const pts = Array.from({ length: 9 }, (_, i) => { const t = i / 8, k = de + (a - de) * t, e = R + 0.009 * (1 - t) ** 3 + Math.abs(Math.sin(t * PI * 2.5)) * 0.0012; return new THREE.Vector3(-Math.cos(k) * e, y + monte * t, -Math.sin(k) * e); });
        const courbe = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(courbe, 30, r, 12), pos = geo.attributes.position;
        for (let i = 0; i <= 30; i++) { // plus fin vers le bout, un peu plus épais aux articulations
            const c = courbe.getPointAt(i / 30), k = 1 - 0.24 * i / 30 + 0.07 * Math.exp(-(((i - 13) / 3) ** 2));
            for (let j = 0; j <= 12; j++) { const q = i * 13 + j; pos.setXYZ(q, c.x + (pos.getX(q) - c.x) * k, c.y + (pos.getY(q) - c.y) * k, c.z + (pos.getZ(q) - c.z) * k); }
        }
        geo.computeVertexNormals();
        p(geo, chair, 0, 0, 0);
        const bout = courbe.getPointAt(1), o = p(new THREE.SphereGeometry(r * 0.77, 16, 12), chair, bout.x, bout.y, bout.z);
        const n = p(new THREE.SphereGeometry(1, 14, 10).scale(r * 0.42, r * 0.5, r * 0.18), ongle, bout.x * (1 + r * 0.62 / R), bout.y, bout.z * (1 + r * 0.62 / R));
        n.rotation.y = Math.atan2(bout.x, bout.z);
        return o;
    };
    [[0.074, 2.35, 0.0088], [0.056, 2.55, 0.0092], [0.0385, 2.45, 0.0088], [0.0225, 2.15, 0.0077]].forEach(([y, a, r]) => doigt(y, 0.25, a, r));
    doigt(0.05, -0.3, -1.35, 0.0105, 0.016); // le pouce, côté joueuse
    // Paume, poignet et manche tricotée qui descend vers la joueuse
    const paume = p(new THREE.SphereGeometry(1, 28, 20).scale(0.0165, 0.036, 0.031), chair, -0.0605, 0.047, 0.004); paume.rotation.z = 0.12;
    p(new THREE.SphereGeometry(1, 20, 14).scale(0.014, 0.021, 0.019), chair, -0.052, 0.045, 0.022);
    const bras = new THREE.Group(), tricot = mat('#fff', 0.95, { map: toile(256, 256, (c) => {
        c.fillStyle = '#4a3a5c'; c.fillRect(0, 0, 256, 256);
        for (let x = 0; x < 256; x += 8) for (let y = 0; y < 256; y += 8) { c.strokeStyle = y % 16 ? '#5b4870' : '#3c2f4b'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y + 6); c.lineTo(x + 8, y); c.stroke(); }
    }) });
    bras.add(new THREE.Mesh(anneaux([[0, 0.02, 0, 0.019, 0.023], [0, -0.02, 0, 0.0205, 0.025], [0, -0.07, 0, 0.022, 0.026]]), chair));
    bras.add(new THREE.Mesh(anneaux([[0, -0.034, 0, 0.026, 0.03], [0, -0.04, 0, 0.0305, 0.0345], [0, -0.06, 0, 0.0305, 0.0345], [0, -0.066, 0, 0.0285, 0.0325], [0, -0.13, 0, 0.036, 0.04], [0, -0.36, 0, 0.052, 0.056]], { tour: 32, plis: 0.025 }), tricot));
    bras.position.set(-0.064, 0.018, 0.012); bras.rotation.set(-0.5, 0, -0.42);
    g.add(bras);
    compacter(bras); compacter(g);
    g.add(tasse);
    g.traverse((o) => { o.castShadow = false; });
    return g;
}

// ---------- Objets de l'histoire ----------
const grain = (c, w, h, n, noir = 0.05) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,255,255'},${Math.random() * noir})`; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } };
function encre(c, texte, x, y, taille, pas, police = '"Segoe Print", "Comic Sans MS", cursive') {
    c.font = `${taille}px ${police}`;
    texte.split('\n').forEach((l, i) => { c.save(); c.translate(x, y + i * pas); c.rotate((Math.random() - 0.5) * 0.02); c.fillText(l, 0, 0); c.restore(); });
}
/** Feuille un peu cintrée, imprimée des deux côtés. */
function feuille(w, h, devant, derriere, { cintre = 1.2, larg = 640, epais = 0 } = {}) {
    const g = new THREE.Group(), geo = new THREE.PlaneGeometry(w, h, 24, 24), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, cintre * x * x + Math.sin(y / h * 7 + x / w * 3) * w * 0.006); }
    geo.computeVertexNormals();
    const haut = Math.round(larg * h / w), a = toile(larg, haut, devant), b = toile(larg, haut, derriere);
    b.wrapS = THREE.RepeatWrapping; b.repeat.x = -1;
    const dos = new THREE.Mesh(geo, mat('#fff', 0.85, { map: b, side: THREE.BackSide })); dos.position.z = -epais;
    g.add(new THREE.Mesh(geo, mat('#fff', 0.85, { map: a })), dos);
    return g;
}
const vieuxPapier = (c, w, h, teinte = '#e8dfc6') => {
    c.fillStyle = teinte; c.fillRect(0, 0, w, h); grain(c, w, h, 5000);
    const g = c.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, h * 0.75); g.addColorStop(0, 'rgba(120,80,30,0)'); g.addColorStop(1, 'rgba(90,55,15,.38)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(70,45,20,.18)'; c.lineWidth = 3; for (const y of [h / 3, 2 * h / 3]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
};
/** Carte plastifiée avec pince et cordon. */
function badge(nom, gratte, couleur, verso) {
    const g = new THREE.Group(), w = 0.086, h = 0.056;
    const face = (peindre) => mat('#fff', 0.22, { map: toile(860, 560, peindre) });
    const recto = face((c) => {
        c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, 860, 560); c.fillStyle = couleur; c.fillRect(0, 0, 860, 120);
        c.fillStyle = '#fff'; c.font = 'bold 62px Georgia, serif'; c.fillText('MOREL & FILS', 40, 82);
        c.fillStyle = '#9aa6a6'; c.fillRect(40, 160, 240, 300); c.save(); c.beginPath(); c.rect(40, 160, 240, 300); c.clip();
        c.fillStyle = '#3a2a22'; c.beginPath(); c.ellipse(160, 300, 82, 105, 0, 0, 7); c.fill(); c.fillStyle = couleur; c.beginPath(); c.ellipse(160, 480, 115, 90, 0, 0, 7); c.fill();
        c.fillStyle = '#d9b397'; c.fillRect(138, 350, 44, 60); c.beginPath(); c.ellipse(160, 300, 54, 70, 0, 0, 7); c.fill();
        c.fillStyle = '#3a2a22'; c.beginPath(); c.ellipse(160, 246, 60, 30, 0, PI, 0); c.fill();
        if (!gratte) { c.fillStyle = '#2a1a14'; for (const x of [138, 182]) { c.beginPath(); c.ellipse(x, 296, 7, 5, 0, 0, 7); c.fill(); } c.strokeStyle = '#8a4a3c'; c.lineWidth = 4; c.beginPath(); c.moveTo(144, 336); c.quadraticCurveTo(160, 344, 176, 336); c.stroke(); }
        else { c.strokeStyle = '#f2efe6'; for (let i = 0; i < 80; i++) { c.lineWidth = 1 + Math.random() * 5; c.beginPath(); c.moveTo(90 + Math.random() * 140, 220 + Math.random() * 150); c.lineTo(90 + Math.random() * 140, 220 + Math.random() * 150); c.stroke(); } }
        c.restore();
        c.fillStyle = '#23262a'; c.font = 'bold 66px monospace'; c.fillText(nom, 320, 250, 500); c.font = '34px sans-serif'; c.fillStyle = '#666'; c.fillText('ÉQUIPE DE NUIT', 320, 310);
        c.fillStyle = '#111'; const r = hasardFixe(nom.length + 3); for (let x = 320; x < 800;) { const l = 2 + r() * 8; c.fillRect(x, 370, l, 90); x += l + 2 + r() * 7; }
        c.font = '24px monospace'; c.fillText('N° 0032 · ACCÈS 1–12', 320, 495); grain(c, 860, 560, 1500, 0.08);
    });
    const envers = face((c) => { c.fillStyle = '#dedacd'; c.fillRect(0, 0, 860, 560); c.fillStyle = '#17181a'; c.fillRect(0, 60, 860, 100); c.fillStyle = '#4a1512'; c.textAlign = 'center'; encre(c, verso, 430, 290, 54, 78); grain(c, 860, 560, 1500, 0.08); });
    g.add(new THREE.Mesh(boiteRonde(w + 0.004, h + 0.004, 0.0022, 0.001), mat('#c9d2d2', 0.12, {})));
    const a = new THREE.Mesh(new THREE.PlaneGeometry(w, h), recto), b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), envers);
    a.position.z = 0.0013; b.position.z = -0.0013; b.rotation.y = PI; g.add(a, b);
    const metal = mat('#b9bec2', 0.25, { metalness: 0.85 }), pince = new THREE.Mesh(boiteRonde(0.012, 0.02, 0.005, 0.0015), metal); pince.position.y = 0.036;
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.0055, 0.0011, 10, 24), metal); anneau.position.y = 0.049; g.add(pince, anneau);
    const ruban = new THREE.CatmullRomCurve3([[0, 0.053, 0], [0.012, 0.064, -0.001], [0.034, 0.07, -0.004], [0.044, 0.088, -0.008], [0.024, 0.104, -0.01], [-0.024, 0.1, -0.006], [-0.044, 0.086, -0.002], [-0.034, 0.069, 0.002], [-0.012, 0.064, 0.001]].map((q) => new THREE.Vector3(...q)), true);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(ruban, 90, 0.0022, 8, true), mat(couleur, 0.85, {})));
    return g;
}
const CONSTRUIRE = {
    lampe() {
        const g = new THREE.Group(), metal = mat('#5a606a', 0.34, { metalness: 0.55 }), chrome = mat('#c3c8cc', 0.18, { metalness: 0.9 });
        const tourner = (pts, m) => g.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => V(x, y)), 48), m));
        const manche = [[0, -0.1], [0.014, -0.1], [0.0175, -0.097], [0.0175, -0.085]];
        for (let y = -0.08; y < 0.012; y += 0.004) manche.push([0.0178, y], [0.0163, y + 0.001], [0.0163, y + 0.002], [0.0178, y + 0.003]);
        tourner([...manche, [0.0175, 0.025], [0.02, 0.032], [0.029, 0.052], [0.031, 0.056], [0.031, 0.076], [0.029, 0.079], [0.0275, 0.078], [0.026, 0.07]], metal);
        tourner([[0.0312, 0.058], [0.0318, 0.06], [0.0318, 0.064], [0.0312, 0.066]], chrome);
        tourner([[0.004, 0.045], [0.012, 0.052], [0.02, 0.061], [0.0265, 0.073]], mat('#e8e8e2', 0.08, { metalness: 0.95, side: THREE.DoubleSide }));
        const verre = new THREE.Mesh(new THREE.CircleGeometry(0.0268, 40), mat('#fff6da', 0.05, { emissive: '#ffe6a8', emissiveIntensity: 0.7, transparent: true, opacity: 0.55 })); verre.rotation.x = -PI / 2; verre.position.y = 0.074;
        const ampoule = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 20, 14), mat('#fff', 0.2, { emissive: '#ffe9b0', emissiveIntensity: 2.2 })); ampoule.position.y = 0.054;
        const bouton = new THREE.Mesh(boiteRonde(0.009, 0.019, 0.005, 0.002), mat('#b3372c', 0.4, {})); bouton.position.set(0, 0.018, 0.0185);
        const grave = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.01), mat('#fff', 0.6, { transparent: true, map: toile(128, 90, (c) => { c.fillStyle = '#d8d2c0'; c.font = 'bold 74px serif'; c.textAlign = 'center'; c.fillText('13', 64, 70); }) })); grave.position.set(0, -0.09, 0.0181);
        const incline = new THREE.Group(); incline.add(...g.children, verre, ampoule, bouton, grave); incline.rotation.set(0.5, 0, -0.75);
        return new THREE.Group().add(incline);
    },
    badge: ({ prenom }) => badge(prenom, false, '#2c5166', 'En cas d’oubli,\nne pas rapporter.'),
    badgeCamille: () => badge('CAMILLE ROUX', true, '#6d5a8c', 'Si tu lis ça,\nil habite déjà\nchez toi.'),
    cafe: ({ fond }) => { const g = creerTasse(fond); g.children[0].material.emissiveIntensity = 0; return new THREE.Group().add(g); },
    photo: () => feuille(0.21, 0.27, (c, w, h) => {
        const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#6d6d6d'); f.addColorStop(1, '#2a2a2a'); c.fillStyle = f; c.fillRect(0, 0, w, h);
        c.fillStyle = '#191919'; c.beginPath(); c.moveTo(w * 0.36, h * 0.2); c.lineTo(w * 0.64, h * 0.2); c.lineTo(w * 0.64, h * 0.6); c.lineTo(w * 0.36, h * 0.6); c.fill(); // couloir
        c.strokeStyle = '#8b8b8b'; c.lineWidth = 3; for (const [x, y, u, v] of [[0, 0, 0.36, 0.2], [1, 0, 0.64, 0.2], [0, 0.95, 0.36, 0.6], [1, 0.95, 0.64, 0.6]]) { c.beginPath(); c.moveTo(x * w, y * h); c.lineTo(u * w, v * h); c.stroke(); }
        c.save(); c.filter = 'blur(3px)'; c.fillStyle = '#d5d5d5'; c.beginPath(); c.ellipse(w * 0.55, h * 0.29, 15, 24, 0.15, 0, 7); c.fill(); c.fillStyle = '#080808'; c.fillRect(w * 0.525, h * 0.325, 34, h * 0.27); c.strokeStyle = '#cfcfcf'; c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w * 0.55 + s * 20, h * 0.35); c.lineTo(w * 0.55 + s * 27, h * 0.52); c.stroke(); } c.restore();
        c.save(); c.filter = 'blur(1.5px)'; c.fillStyle = '#3b3b3b'; c.beginPath(); c.ellipse(w * 0.4, h * 0.98, 165, 270, 0, 0, 7); c.fill(); c.fillStyle = '#121212'; c.beginPath(); c.ellipse(w * 0.4, h * 0.56, 82, 108, 0, 0, 7); c.fill(); c.fillRect(w * 0.4 - 78, h * 0.56, 156, 190); // toi, de dos
        c.strokeStyle = 'rgba(150,150,150,.25)'; c.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = w * 0.4 - 74 + i * 3.8; c.beginPath(); c.moveTo(w * 0.4 + (x - w * 0.4) * 0.5, h * 0.45); c.quadraticCurveTo(x, h * 0.6, x, h * 0.56 + 186); c.stroke(); } c.restore();
        grain(c, w, h, 26000, 0.3); c.fillStyle = 'rgba(255,255,255,.12)'; for (const x of [90, 402]) c.fillRect(x, 0, 5, h);
        c.strokeStyle = '#ece9e0'; c.lineWidth = 42; c.strokeRect(0, 0, w, h); c.fillStyle = '#222'; c.font = '20px monospace'; c.fillText('21:58  COPIE 1/1', w - 240, h - 28);
    }, (c, w, h) => { c.fillStyle = '#e6e3da'; c.fillRect(0, 0, w, h); grain(c, w, h, 5000); c.fillStyle = '#1b0f10'; c.textAlign = 'center'; encre(c, 'PLUS PRÈS,\nLA PROCHAINE\nFOIS.', w / 2, h * 0.4, 72, 110); }),
    dossier({ prenom }) {
        const g = new THREE.Group(), kraft = (c, w, h) => { c.fillStyle = '#c49a5e'; c.fillRect(0, 0, w, h); grain(c, w, h, 14000, 0.1); };
        const tache = (c, x, y, r) => { c.strokeStyle = 'rgba(70,35,10,.35)'; c.lineWidth = 9; c.beginPath(); c.arc(x, y, r, 0, 6); c.stroke(); };
        const f = feuille(0.24, 0.31, (c, w, h) => {
            kraft(c, w, h); c.fillStyle = '#f1ecdc'; c.fillRect(110, 190, 420, 150); c.strokeStyle = '#7a2a22'; c.lineWidth = 5; c.strokeRect(120, 200, 400, 130);
            c.fillStyle = '#1c1c1c'; c.textAlign = 'center'; c.font = '26px monospace'; c.fillText('DOSSIER N° 32', w / 2, 236); c.font = 'bold 54px monospace'; c.fillText(prenom, w / 2, 302, 370);
            c.save(); c.translate(w / 2, h * 0.68); c.rotate(-0.22); c.strokeStyle = c.fillStyle = 'rgba(150,25,20,.78)'; c.lineWidth = 9; c.strokeRect(-215, -62, 430, 116); c.font = 'bold 74px Georgia, serif'; c.fillText('À OUBLIER', 0, 24); c.restore(); tache(c, 500, 720, 62);
        }, (c, w, h) => { kraft(c, w, h); const r = hasardFixe(17); c.font = '25px "Comic Sans MS", cursive'; for (let i = 0; i < 32; i++) { const x = 60 + (i % 2) * 290, y = 80 + Math.floor(i / 2) * 44; c.fillStyle = '#2a1a10'; if (i === 31) { c.fillStyle = '#8e1512'; c.fillText(prenom, x, y); } else { let n = ''; for (let k = 0; k < 6 + r() * 6; k++) n += 'aeiourlmnst'[Math.floor(r() * 11)]; c.fillText(n[0].toUpperCase() + n.slice(1), x, y); c.fillRect(x - 8, y - 11, 180, 4); } } }, { cintre: 0.1, epais: 0.01 });
        const pages = new THREE.Mesh(boiteRonde(0.226, 0.298, 0.003, 0.0004), mat('#e9e4d6', 0.9, {})); pages.position.set(0.012, 0.004, -0.005);
        const onglet = new THREE.Mesh(boiteRonde(0.07, 0.03, 0.0015, 0.0006), mat('#b0854a', 0.9, {})); onglet.position.set(-0.07, 0.16, -0.008);
        const metal = mat('#c6cbcf', 0.2, { metalness: 0.9 }), pts = [[0, -0.012], [0, 0.014], [0.005, 0.019], [0.01, 0.014], [0.01, -0.018], [0.004, -0.023], [-0.003, -0.018], [-0.003, 0.01]].map(([x, y]) => new THREE.Vector3(x, y, 0));
        const trombone = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0009, 8), metal); trombone.position.set(0.07, 0.146, 0.006);
        g.add(f, pages, onglet, trombone);
        return g;
    },
    cle() {
        const g = new THREE.Group(), laiton = mat('#d9ae55', 0.3, { metalness: 0.45 }), acier = mat('#c2c7ca', 0.22, { metalness: 0.9 }), p = (geo, m, x, y, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
        const tete = new THREE.Shape().absarc(0, 0, 0.0125, 0, PI * 2); tete.holes.push(new THREE.Path().absarc(0, 0.005, 0.004, 0, PI * 2));
        const biseau = { depth: 0.002, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 3, curveSegments: 32 };
        p(new THREE.ExtrudeGeometry(tete, biseau), laiton, 0, 0.022, -0.001);
        const lame = new THREE.Shape([[-0.004, 0.012], [-0.004, -0.028], [0, -0.033], [0.003, -0.029], [0.0015, -0.026], [0.0042, -0.022], [0.002, -0.018], [0.0045, -0.013], [0.0018, -0.009], [0.0045, -0.004], [0.0045, 0.012]].map(([x, y]) => V(x, y)));
        p(new THREE.ExtrudeGeometry(lame, biseau), laiton, 0, 0, -0.001); p(boiteRonde(0.0012, 0.036, 0.0036, 0.0004), mat('#7d5f25', 0.4, { metalness: 0.8 }), -0.0015, -0.007);
        p(new THREE.TorusGeometry(0.011, 0.0009, 10, 40), acier, 0.004, 0.036).rotation.y = 0.7;
        const porte = p(boiteRonde(0.022, 0.036, 0.004, 0.002), mat('#7a2f2c', 0.35, {}), 0.021, 0.02, 0.004); porte.rotation.z = 0.4;
        const n = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.026), mat('#fff', 0.6, { map: toile(160, 260, (c) => { c.fillStyle = '#ece5d2'; c.fillRect(0, 0, 160, 260); c.fillStyle = '#2a2320'; c.textAlign = 'center'; c.font = '26px sans-serif'; c.fillText('APPT', 80, 60); c.font = 'bold 120px Georgia, serif'; c.fillText('7', 80, 180); }) })); n.position.z = 0.0022; porte.add(n);
        return g;
    },
    ticket: () => feuille(0.066, 0.03, (c, w, h) => {
        vieuxPapier(c, w, h, '#d9c9a0'); c.fillStyle = '#2f6b61'; c.fillRect(0, 0, w, 66); c.fillStyle = '#f2ecd9'; c.font = 'bold 40px Georgia, serif'; c.fillText('MÉTRO · TERMINUS', 26, 48); c.fillStyle = '#2a2018'; c.font = 'bold 62px monospace'; c.fillText('13e ÉTAGE', 28, 150); c.font = '27px monospace'; c.fillText('ALLER SIMPLE   01:32', 28, 204); c.fillText('VOYAGEUR N° 0032', 28, 246);
        c.fillStyle = '#0d0d0e'; c.beginPath(); c.arc(w - 60, 170, 20, 0, 7); c.fill();
    }, (c, w, h) => { vieuxPapier(c, w, h, '#d9c9a0'); c.fillStyle = '#231a16'; c.fillRect(0, 40, w, 62); c.fillStyle = '#6e1512'; c.textAlign = 'center'; encre(c, 'PAS DE RETOUR', w / 2, 205, 66, 60); }, { cintre: 2.5 }),
    lettre: () => feuille(0.19, 0.26, (c, w, h) => {
        vieuxPapier(c, w, h); c.fillStyle = '#1f2a4a';
        encre(c, 'À celle qui viendra après moi,\n\nChez Morel & Fils, personne\nn’est jamais renvoyé.\nOn est oublié.\n\nQuand plus personne ne dit\nton nom, IL prend ta place.\nTon bureau. Ta maison. Ta voix.\n\nJe suis coincée au 13e étage,\navec les autres.\nReviens. Et dis nos noms.', 54, 96, 35, 51);
        encre(c, 'Camille', 390, 800, 62, 50); c.filter = 'blur(5px)'; c.fillStyle = 'rgba(31,42,74,.28)'; for (const [x, y] of [[470, 470], [200, 640]]) { c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill(); } c.filter = 'none';
    }, (c, w, h) => { vieuxPapier(c, w, h); c.fillStyle = '#7a1f1a'; encre(c, 'moi aussi\nj’ai un nom', 110, h * 0.42, 82, 118, '"Comic Sans MS", cursive'); c.strokeStyle = '#7a1f1a'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, h * 0.72, 38, 0, 7); c.moveTo(w / 2, h * 0.72 + 38); c.lineTo(w / 2, h * 0.72 + 130); c.moveTo(w / 2 - 50, h * 0.72 + 75); c.lineTo(w / 2 + 50, h * 0.72 + 75); for (const s of [-1, 1]) { c.moveTo(w / 2, h * 0.72 + 128); c.lineTo(w / 2 + s * 36, h * 0.72 + 190); } c.stroke(); }),
    fusible() {
        const g = new THREE.Group(), metal = mat('#d6b066', 0.28, { metalness: 0.5 }), p = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); return o; };
        for (const s of [-1, 1]) { p(new THREE.LatheGeometry([[0, 0.034], [0.008, 0.034], [0.0105, 0.032], [0.0105, 0.02], [0.0112, 0.019], [0.0112, 0.0165], [0.0098, 0.0165]].map(([x, y]) => V(x, y)), 40), metal).rotation.x = s < 0 ? PI : 0; p(new THREE.CylinderGeometry(0.0035, 0.0035, 0.012, 20), metal, s * 0.039); }
        const fil = new THREE.CatmullRomCurve3(Array.from({ length: 61 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.0024, -0.018 + i * 0.0006, Math.sin(i * 0.9) * 0.0024)));
        p(new THREE.TubeGeometry(fil, 240, 0.0004, 6), mat('#ffb13d', 0.3, { emissive: '#ff9a2a', emissiveIntensity: 2.2 }));
        p(new THREE.CylinderGeometry(0.0097, 0.0097, 0.036, 40, 1, true), mat('#dff0ef', 0.04, { transparent: true, opacity: 0.24, side: THREE.DoubleSide }));
        const penche = new THREE.Group().add(...g.children); penche.rotation.z = -0.6;
        return new THREE.Group().add(penche);
    },
    plaque() {
        const g = new THREE.Group(), laiton = mat('#d6ab55', 0.3, { metalness: 0.5 });
        g.add(new THREE.Mesh(boiteRonde(0.16, 0.06, 0.005, 0.002), laiton));
        const n = new THREE.Mesh(new THREE.PlaneGeometry(0.154, 0.054), mat('#fff', 0.34, { metalness: 0.35, map: toile(1024, 360, (c) => { c.fillStyle = '#d8b162'; c.fillRect(0, 0, 1024, 360); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${i % 2 ? '60,35,0' : '255,245,200'},${Math.random() * 0.1})`; c.fillRect(0, Math.random() * 360, 1024, 1); } c.strokeStyle = '#5c3f12'; c.lineWidth = 6; c.strokeRect(26, 26, 972, 308); c.fillStyle = '#3c2708'; c.textAlign = 'center'; c.font = 'bold 104px Georgia, serif'; c.fillText('NE M’OUBLIE PAS', 512, 190, 900); c.font = 'italic 50px Georgia, serif'; c.fillText('Équipe de nuit', 512, 275); }) })); n.position.z = 0.0027; g.add(n);
        for (const x of [-0.073, 0.073]) for (const y of [-0.023, 0.023]) { const v = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 16, 10), laiton); v.position.set(x, y, 0.0027); g.add(v); }
        return g;
    },
};
export const IDS_3D = Object.keys(CONSTRUIRE);
/** Objet du sac, centré et ramené à un rayon de 1 pour la vitrine. */
export function creerObjet(id, infos) {
    const o = CONSTRUIRE[id](infos), boite = new THREE.Box3();
    o.updateMatrixWorld(true);
    o.traverse((m) => { if (m.isMesh) boite.expandByObject(m); });
    const s = boite.getBoundingSphere(new THREE.Sphere()), g = new THREE.Group(), k = 1 / s.radius;
    o.scale.setScalar(k); o.position.copy(s.center).multiplyScalar(-k);
    g.add(o); g.userData.interieur = o;
    return g;
}
