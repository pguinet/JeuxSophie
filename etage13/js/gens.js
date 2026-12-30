// Les personnages : collègues, voyageurs et le Remplaçant. Corps en volumes lissés, tête sculptée, vêtements peints.
import * as THREE from 'three';
import { mat, toile, anneaux, boiteRonde, compacter, hasardFixe } from './matieres.js';

const bosse = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2);
const pente = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Tête sculptée de demi-axes (a, b, c). `traits` : 0 = lisse, 1 = visage complet. */
function crane(a, b, c, traits, gonfle = 1) {
    const geo = new THREE.SphereGeometry(1, 56, 48), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
        const nx = p.getX(i), ny = p.getY(i), nz = p.getZ(i), m = Math.abs(nx), av = pente(0.15, 0.6, nz);
        let z = nz * c, x = nx * a;
        const y = ny * b, r = c / 0.1;
        x *= 1 - 0.13 * pente(-0.15, -1, ny) - 0.05 * bosse(m, ny, 0.95, 0.35, 0.3, 0.2); // mâchoire et tempes
        z *= 1 - 0.1 * pente(-0.2, -1, ny) * (nz > 0 ? 0.4 : 1.6);
        let s = -0.013 * bosse(m, ny, 0.4, 0.09, 0.17, 0.1) + 0.004 * bosse(m, ny, 0.42, 0.27, 0.24, 0.06); // orbites, arcades
        s += traits * (0.011 * bosse(nx, ny, 0, 0, 0.075, 0.14) + 0.014 * bosse(nx, ny, 0, -0.17, 0.1, 0.055) + 0.005 * bosse(m, ny, 0.13, -0.19, 0.045, 0.04)); // nez
        s += traits * (0.006 * bosse(nx, ny, 0, -0.41, 0.24, 0.03) + 0.007 * bosse(nx, ny, 0, -0.5, 0.2, 0.035) - 0.004 * bosse(nx, ny, 0, -0.455, 0.24, 0.013)); // lèvres
        s += 0.005 * bosse(m, ny, 0.6, -0.12, 0.16, 0.14) + 0.006 * bosse(nx, ny, 0, -0.8, 0.22, 0.12); // pommettes, menton
        z += s * r * av;
        p.setXYZ(i, x * gonfle, y * gonfle, z * gonfle);
        uv.setXY(i, nz > 0.02 ? 0.5 + nx * 0.42 : 0.03, nz > 0.02 ? 0.5 + ny * 0.48 : 0.5);
    }
    geo.computeVertexNormals();
    return geo;
}
/** Peau et maquillage du visage, vus de face. */
function teint({ peau, cheveux, longs, barbe }) {
    const h = hasardFixe(9);
    return toile(512, 512, (c, w) => {
        const X = (x) => (0.5 + x * 0.42) * w, Y = (y) => (0.5 - y * 0.48) * w;
        const tache = (x, y, rx, ry, couleur) => { c.save(); c.translate(X(x), Y(y)); c.scale(rx * w, ry * w); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, couleur); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
        c.fillStyle = peau; c.fillRect(0, 0, w, w);
        for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${h() < 0.5 ? '90,30,15' : '255,230,205'},${h() * 0.06})`; c.fillRect(h() * w, h() * w, 1 + h() * 3, 1 + h() * 3); }
        for (const s of [-1, 1]) { tache(s * 0.55, -0.2, 0.09, 0.07, 'rgba(205,80,65,.28)'); tache(s * 0.4, 0.08, 0.1, 0.07, 'rgba(70,30,30,.42)'); }
        tache(0, -0.18, 0.05, 0.04, 'rgba(200,80,60,.22)'); tache(0, -0.27, 0.05, 0.015, 'rgba(60,20,15,.5)');
        if (barbe) { tache(0, -0.62, 0.3, 0.17, 'rgba(25,18,16,.5)'); tache(0, -0.33, 0.13, 0.03, 'rgba(25,18,16,.45)'); }
        c.fillStyle = longs ? '#a8443f' : '#96564a'; // lèvres
        c.beginPath(); c.moveTo(X(-0.31), Y(-0.44)); c.quadraticCurveTo(X(-0.08), Y(-0.37), X(0), Y(-0.4)); c.quadraticCurveTo(X(0.08), Y(-0.37), X(0.31), Y(-0.44)); c.quadraticCurveTo(X(0), Y(longs ? -0.6 : -0.57), X(-0.31), Y(-0.44)); c.fill();
        c.strokeStyle = 'rgba(50,15,15,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(-0.32), Y(-0.435)); c.quadraticCurveTo(X(0), Y(-0.475), X(0.32), Y(-0.435)); c.stroke();
        c.strokeStyle = cheveux; c.lineCap = 'round'; // sourcils, poil par poil
        for (const s of [-1, 1]) for (let i = 0; i < 70; i++) {
            const t = i / 70, x = 0.17 + t * 0.45, y = 0.285 + Math.sin(t * 2.4) * 0.05 + (h() - 0.5) * (longs ? 0.022 : 0.045) * (1 - t * 0.6);
            c.lineWidth = 2; c.globalAlpha = 0.75; c.beginPath(); c.moveTo(X(s * x), Y(y)); c.lineTo(X(s * (x + 0.05)), Y(y + 0.018)); c.stroke();
        }
        c.globalAlpha = 1;
    });
}
const iris = (couleur) => toile(256, 128, (c) => {
    c.fillStyle = '#ece7df'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#1d1512'; c.beginPath(); c.arc(64, 64, 19, 0, 7); c.fill();
    const g = c.createRadialGradient(64, 64, 3, 64, 64, 18); g.addColorStop(0, '#000'); g.addColorStop(0.42, '#050505'); g.addColorStop(0.5, couleur); g.addColorStop(1, '#2a1c14');
    c.fillStyle = g; c.beginPath(); c.arc(64, 64, 17.5, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(59, 58, 3, 0, 7); c.fill();
});
/** Mèches : fines rayures dans le sens des cheveux. */
function meches(couleur) {
    const h = hasardFixe(3);
    return toile(512, 128, (c, w, k) => {
        c.fillStyle = couleur; c.fillRect(0, 0, w, k);
        for (let i = 0; i < 900; i++) { c.fillStyle = h() < 0.55 ? `rgba(0,0,0,${h() * 0.35})` : `rgba(255,225,190,${h() * 0.16})`; c.fillRect(h() * w, 0, 1 + h() * 2, k); }
    });
}
/** Trame de tissu, avec les détails du vêtement dessinés par-dessus (u 0.5 = devant). */
function tissu(couleur, dessiner = null, rayure = 0.1) {
    const h = hasardFixe(13);
    return toile(512, 512, (c, w, k) => {
        c.fillStyle = couleur; c.fillRect(0, 0, w, k);
        dessiner?.(c, w, k);
        for (let y = 0; y < k; y += 3) { c.fillStyle = `rgba(0,0,0,${rayure * (0.4 + h() * 0.6)})`; c.fillRect(0, y, w, 1); }
        for (let i = 0; i < 6000; i++) { c.fillStyle = h() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; c.fillRect(h() * w, h() * k, 2, 2); }
    });
}
/** Devant du haut : encolure sur chemise, bords, boutons, poches. */
const devanture = ({ chemise, cravate, bord, boutons = 4, bas = 0.62 }) => (c, w, k) => {
    const x = w / 2, l = w * 0.075;
    c.fillStyle = chemise; c.beginPath(); c.moveTo(x - l, 0); c.lineTo(x + l, 0); c.lineTo(x + 3, k * bas); c.lineTo(x - 3, k * bas); c.fill();
    if (cravate) {
        c.fillStyle = cravate; c.beginPath(); c.moveTo(x - 9, k * 0.05); c.lineTo(x + 9, k * 0.05); c.lineTo(x + 6, k * 0.12); c.lineTo(x + 12, k * bas * 0.86); c.lineTo(x, k * bas * 0.95); c.lineTo(x - 12, k * bas * 0.86); c.lineTo(x - 6, k * 0.12); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 7, k * 0.12); c.lineTo(x + 7, k * 0.12); c.stroke();
    }
    c.strokeStyle = bord; c.lineWidth = 9; c.beginPath(); c.moveTo(x - l - 4, 0); c.lineTo(x - 2, k * bas); c.lineTo(x - 2, k); c.moveTo(x + l + 4, 0); c.lineTo(x + 2, k * bas); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 5, k * bas); c.lineTo(x + 5, k); c.stroke();
    for (let i = 0; i < boutons; i++) { c.fillStyle = '#1a1614'; c.beginPath(); c.arc(x - 4, k * (bas + 0.02 + i * (0.94 - bas) / boutons), 5, 0, 7); c.fill(); }
    for (const s of [-1, 1]) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.strokeRect(x + s * w * 0.12 - 28, k * 0.76, 56, 60); }
};
function outil(g) {
    return (geo, m, x = 0, y = 0, z = 0, parent = g) => {
        const p = new THREE.Mesh(geo, m);
        p.position.set(x, y, z); p.castShadow = true; p.receiveShadow = true; parent.add(p);
        return p;
    };
}
/** Main vue pendante : paume, quatre doigts, un pouce. `long` allonge les doigts. */
function main(piece, m, x, y, z, cote, parent, long = 1) {
    piece(anneaux([[x, y + 0.02, z, 0.022, 0.026], [x, y - 0.02, z, 0.022, 0.036], [x, y - 0.06, z, 0.02, 0.041], [x, y - 0.085, z, 0.014, 0.036]], { tour: 14, pas: 3 }), m, 0, 0, 0, parent);
    for (let i = 0; i < 4; i++) {
        const dz = 0.03 - i * 0.02, l = [0.062, 0.072, 0.067, 0.052][i] * long, plie = -cote * 0.008 * long;
        piece(anneaux([[x, y - 0.075, z + dz, 0.0095, 0.0095], [x, y - 0.08 - l * 0.5, z + dz * 1.05, 0.0088, 0.0088], [x + plie, y - 0.08 - l, z + dz * 1.08, 0.0055, 0.0055]], { tour: 8, pas: 3 }), m, 0, 0, 0, parent);
    }
    piece(anneaux([[x, y - 0.015, z + 0.03, 0.012, 0.012], [x - cote * 0.012, y - 0.05, z + 0.055, 0.0105, 0.0105], [x - cote * 0.016, y - 0.08 * (0.6 + 0.4 * long), z + 0.06, 0.006, 0.006]], { tour: 8, pas: 3 }), m, 0, 0, 0, parent);
}

/** Un collègue (visage tourné vers +z). `userData.visage` se cache quand on l'a oublié. */
export function creerCollegue({ id = '', habit, cheveux, peau, longs, sansVisage }) {
    const g = new THREE.Group(), piece = outil(g);
    const barbe = id === 'samir', cravate = id.startsWith('hugo') ? '#7a2f2c' : null;
    const chair = mat(peau, 0.55), poil = mat('#fff', 0.5, { map: meches(cheveux), side: THREE.DoubleSide });
    const haut = mat('#fff', 0.9, { map: tissu(habit, devanture({ chemise: longs ? '#e9e2d6' : '#dfe4ea', cravate, bord: 'rgba(0,0,0,.22)' })) });
    const manche = mat('#fff', 0.9, { map: tissu(habit) }), pantalon = mat('#fff', 0.85, { map: tissu(longs ? '#2a2a33' : '#33363f', null, 0.2) }), cuir = mat('#1d1512', 0.3), col = mat(longs ? '#e9e2d6' : '#dfe4ea', 0.8);
    // Buste, bassin, jambes
    piece(anneaux([[0, 1.465, -0.012, 0.062, 0.058], [0, 1.435, -0.012, 0.105, 0.072], [0, 1.4, -0.01, 0.168, 0.09], [0, 1.33, 0, 0.196, 0.112], [0, 1.2, 0.006, longs ? 0.172 : 0.187, 0.121], [0, 1.06, 0.003, longs ? 0.148 : 0.172, 0.108], [0, 0.95, 0, 0.172, 0.114], [0, 0.87, 0, 0.182, 0.12]], { tour: 40, plis: 0.012 }), haut);
    piece(anneaux([[0, 0.96, 0, 0.15, 0.1], [0, 0.88, 0, 0.172, 0.112], [0, 0.79, 0, 0.165, 0.105], [0, 0.74, 0, 0.1, 0.08]], { tour: 28 }), pantalon);
    for (const s of [-1, 1]) {
        piece(anneaux([[s * 0.085, 0.86, 0, 0.088, 0.1], [s * 0.09, 0.7, 0, 0.08, 0.09], [s * 0.092, 0.48, 0.006, 0.061, 0.068], [s * 0.094, 0.3, -0.004, 0.058, 0.064], [s * 0.095, 0.09, 0, 0.056, 0.066], [s * 0.095, 0.065, 0.005, 0.06, 0.074]], { tour: 20, plis: 0.03 }), pantalon);
        piece(anneaux([[s * 0.097, 0.085, 0, 0.038, 0.045], [s * 0.098, 0.065, 0.03, 0.046, 0.09], [s * 0.1, 0.03, 0.045, 0.049, 0.128], [s * 0.1, 0.006, 0.045, 0.049, 0.13]], { tour: 20, pas: 3 }), cuir);
        // Bras, poignet, main
        piece(anneaux([[s * 0.165, 1.415, -0.008, 0.035, 0.045], [s * 0.2, 1.375, -0.006, 0.058, 0.064], [s * 0.222, 1.27, -0.004, 0.052, 0.058], [s * 0.24, 1.12, -0.004, 0.044, 0.05], [s * 0.25, 0.98, 0.016, 0.04, 0.044], [s * 0.254, 0.865, 0.036, 0.034, 0.038]], { tour: 18, plis: 0.035 }), manche);
        piece(anneaux([[s * 0.2535, 0.89, 0.034, 0.036, 0.04], [s * 0.2545, 0.848, 0.038, 0.035, 0.039]], { tour: 18, pas: 2 }), col);
        main(piece, chair, s * 0.255, 0.835, 0.04, s, g);
        // Col de chemise
        const pan = piece(boiteRonde(0.058, 0.03, 0.01, 0.004), col, s * 0.035, 1.452, 0.055); pan.rotation.set(-0.5, s * 0.35, -s * 0.55);
    }
    // Badge avec photo, pendu à un cordon
    piece(boiteRonde(0.062, 0.085, 0.006, 0.003), mat('#fff', 0.35, { map: toile(64, 88, (c) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, 64, 88); c.fillStyle = '#285f8f'; c.fillRect(0, 0, 64, 16); c.fillStyle = peau; c.beginPath(); c.arc(32, 42, 13, 0, 7); c.fill(); c.fillStyle = '#444'; c.fillRect(12, 66, 40, 5); }) }), 0.095, 1.21, 0.119).rotation.x = -0.02;
    piece(anneaux([[0, 1.5, -0.008, 0.046, 0.05], [0, 1.44, -0.012, 0.052, 0.056]], { tour: 20 }), chair);
    // Tête
    const tete = new THREE.Group(); tete.position.y = 1.6; g.add(tete);
    const a = longs ? 0.083 : 0.089, b = longs ? 0.125 : 0.13, c = 0.102, visage = new THREE.Group(), vide = new THREE.Group();
    tete.add(visage, vide);
    piece(crane(a, b, c, 0, 0.985), mat(peau, 0.42), 0, 0, 0, vide);
    piece(crane(a, b, c, 1), mat('#fff', 0.55, { map: teint({ peau, cheveux, longs, barbe }) }), 0, 0, 0, visage);
    const globe = mat('#fff', 0.08, { map: iris(longs ? '#5f7a4a' : '#6a4526') });
    for (const s of [-1, 1]) {
        const o = [s * a * 0.4, b * 0.085, c * 0.775];
        piece(new THREE.SphereGeometry(0.0145, 24, 16), globe, ...o, visage).rotation.x = 0.03;
        piece(new THREE.SphereGeometry(0.0158, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), chair, ...o, visage).rotation.x = 0.3; // paupières
        piece(new THREE.SphereGeometry(0.0155, 20, 6, 0, Math.PI * 2, Math.PI * 0.66, Math.PI * 0.34), chair, ...o, visage).rotation.x = -0.1;
        const cil = piece(new THREE.TorusGeometry(0.0152, longs ? 0.0014 : 0.0008, 6, 20, Math.PI * 0.8), mat('#120c0a', 0.6), o[0], o[1], o[2], visage); cil.rotation.set(-1.02, 0, Math.PI * 0.1); cil.rotation.order = 'YXZ';
        const oreille = piece(new THREE.SphereGeometry(1, 16, 12).scale(0.009, 0.03, 0.018), chair, s * a * 0.985, 0.002, -0.004, tete); oreille.rotation.set(0.15, s * 0.35, 0);
        piece(new THREE.TorusGeometry(0.014, 0.003, 6, 14).scale(0.8, 1.6, 1), chair, s * a * 1.03, 0.004, -0.002, tete).rotation.y = Math.PI / 2;
    }
    coiffer(piece, tete, poil, { a, b, c, longs, raie: id.startsWith('hugo') });
    visage.visible = !sansVisage; vide.visible = !!sansVisage;
    for (const p of [g, tete, visage, vide]) compacter(p);
    g.userData = { tete, visage, vide };
    return g;
}
/** Chevelure : une coque qui rentre dans le crâne le long de la ligne d'implantation. */
function coiffer(piece, tete, poil, { a, b, c, longs, raie }) {
    const geo = new THREE.SphereGeometry(1, 80, 56), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
        const nx = p.getX(i), ny = p.getY(i), nz = p.getZ(i), angle = Math.atan2(Math.abs(nx), nz); // 0 = devant, PI = nuque
        const partage = (longs || raie) ? 0.1 * Math.max(0, 1 - Math.abs(nx - 0.32) * 5) : 0;
        const ligne = angle < 1.15 ? 0.6 + partage - 0.12 * pente(0.5, 1.15, angle) : 0.48 - 0.95 * pente(1.15, 1.95, angle) - (longs ? 0.3 : 0.05);
        const f = pente(ligne - 0.05, ligne + 0.13, ny);
        const volume = (longs ? 0.015 : 0.013) + 0.012 * pente(0.5, 1, ny) + 0.0022 * Math.sin(Math.atan2(nx, nz) * 26 + ny * 5) + (raie && nx < 0.32 ? 0.008 * pente(0.3, 0.9, ny) : 0);
        const e = -0.02 + f * (0.02 + volume);
        p.setXYZ(i, nx * (a + e), ny * (b + e), nz * (c + e) - 0.002);
        uv.setXY(i, uv.getX(i) * 2, uv.getY(i));
    }
    geo.computeVertexNormals();
    poil.map.wrapS = THREE.RepeatWrapping;
    piece(geo, poil, 0, 0, 0, tete);
    if (!longs) return;
    // Longs cheveux : nappes de mèches qui tombent sur les épaules et dans le dos.
    for (let k = 0; k < 17; k++) {
        const t = k / 16, s = (t - 0.5) * 2, w = 1.35 + t * (Math.PI * 2 - 2.7), x = Math.sin(w), z = Math.cos(w), l = 0.27 + 0.05 * Math.cos(s * 1.5) + 0.012 * Math.sin(k * 4);
        piece(anneaux([[x * a * 0.9, 0.055, z * c * 0.95, 0.018, 0.018], [x * (a + 0.009), -0.02, z * (c + 0.01) - 0.002, 0.021, 0.02], [x * (a + 0.012), -0.12, z * (c + 0.008) - 0.004, 0.021, 0.02], [x * (a + 0.02), -l * 0.75, z * (c + 0.012) - 0.01, 0.018, 0.016], [x * (a + 0.012), -l, z * (c + 0.006) - 0.008, 0.004, 0.004]], { tour: 10, pas: 4 }), poil, 0, 0, 0, tete);
    }
}

/** Un homme trop grand, en costume, sans visage. */
export function creerRemplacant() {
    const g = new THREE.Group(), piece = outil(g), peau = mat('#cfc8bc', 0.36), sombre = '#17171d';
    const veste = mat('#fff', 0.8, { map: tissu(sombre, (c, w, k) => {
        devanture({ chemise: '#c9c5ba', cravate: '#5c1016', bord: '#24242c', boutons: 3, bas: 0.55 })(c, w, k);
        c.fillStyle = '#22222a'; c.strokeStyle = '#000'; c.lineWidth = 2; // revers
        for (const s of [-1, 1]) { const x = w / 2; c.beginPath(); c.moveTo(x + s * 38, 0); c.lineTo(x + s * 84, k * 0.17); c.lineTo(x + s * 58, k * 0.2); c.lineTo(x + s * 74, k * 0.25); c.lineTo(x + s * 3, k * 0.56); c.fill(); c.stroke(); }
        for (let y = 0; y < k; y += 1) if (y % 5 === 0) { c.fillStyle = 'rgba(120,120,150,.03)'; c.fillRect(0, y, w, 1); }
    }) }), drap = mat('#fff', 0.8, { map: tissu(sombre) }), cuir = mat('#0b0a0c', 0.18), chemise = mat('#c9c5ba', 0.75);
    piece(anneaux([[0, 1.97, 0, 0.07, 0.062], [0, 1.94, 0, 0.12, 0.078], [0, 1.9, 0, 0.215, 0.1], [0, 1.82, 0, 0.246, 0.122], [0, 1.6, 0.006, 0.2, 0.125], [0, 1.38, 0, 0.158, 0.105], [0, 1.18, 0, 0.185, 0.125], [0, 0.98, 0, 0.205, 0.142]], { tour: 44, pas: 5, plis: 0.016 }), veste);
    piece(anneaux([[0, 2.09, 0.012, 0.045, 0.048], [0, 1.99, 0, 0.049, 0.053], [0, 1.93, 0, 0.06, 0.06]], { tour: 22 }), peau);
    piece(anneaux([[0, 2.01, 0, 0.056, 0.06], [0, 1.955, 0, 0.068, 0.068]], { tour: 24, pas: 2, ferme: false }), chemise);
    const tete = new THREE.Group(); tete.position.set(0, 2.18, 0); g.add(tete);
    const lisse = new THREE.Group(); tete.add(lisse); // tête sans visage, remplacée quand il crie
    const geo = crane(0.112, 0.172, 0.128, 0), p = geo.attributes.position; // orbites creuses, bouche recousue sous la peau
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) {
        const x = p.getX(i), y = p.getY(i), m = Math.abs(x);
        p.setZ(i, p.getZ(i) - 0.017 * bosse(m, y, 0.043, 0.022, 0.018, 0.016) - 0.011 * bosse(m, y, 0.062, -0.06, 0.018, 0.034) + 0.007 * bosse(x, y, 0, -0.01, 0.01, 0.03) - 0.006 * bosse(x, y, 0, -0.082, 0.032, 0.004));
    }
    geo.computeVertexNormals();
    const teinte = toile(256, 256, (c) => {
        c.fillStyle = '#cfc8bc'; c.fillRect(0, 0, 256, 256);
        const h = hasardFixe(21);
        for (let i = 0; i < 60; i++) { let x = h() * 256, y = h() * 256, a = h() * 7; c.strokeStyle = 'rgba(92,82,120,.2)'; c.lineWidth = 0.6 + h(); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 16; k++) { a += h() - 0.5; x += Math.cos(a) * 4; y += Math.sin(a) * 4; c.lineTo(x, y); } c.stroke(); }
        for (const x of [87, 169]) { const d = c.createRadialGradient(x, 112, 2, x, 112, 30); d.addColorStop(0, 'rgba(25,15,25,.8)'); d.addColorStop(1, 'rgba(25,15,25,0)'); c.fillStyle = d; c.fillRect(x - 30, 82, 60, 60); }
    });
    piece(geo, mat('#fff', 0.34, { map: teinte }), 0, 0, 0, lisse);
    const membre = (x, y, liste, m) => {
        const pivot = new THREE.Group(); pivot.position.set(x, y, 0); g.add(pivot);
        piece(anneaux(liste, { tour: 20, pas: 5, plis: 0.035 }), m, 0, 0, 0, pivot);
        return pivot;
    };
    const bras = [-1, 1].map((s) => {
        const q = membre(s * 0.225, 1.86, [[-s * 0.02, 0.05, 0, 0.04, 0.05], [s * 0.02, 0, 0, 0.066, 0.072], [s * 0.035, -0.2, 0, 0.05, 0.056], [s * 0.045, -0.5, 0, 0.044, 0.049], [s * 0.05, -0.76, 0.015, 0.038, 0.042], [s * 0.05, -0.98, 0.03, 0.036, 0.04]], drap);
        piece(anneaux([[s * 0.05, -0.96, 0.03, 0.033, 0.036], [s * 0.05, -1.015, 0.032, 0.032, 0.036]], { tour: 18, pas: 2 }), chemise, 0, 0, 0, q);
        main(piece, peau, s * 0.05, -1.04, 0.032, s, q, 2.9);
        return q;
    });
    const jambes = [-1, 1].map((s) => {
        const q = membre(s * 0.1, 1.05, [[0, 0.05, 0, 0.09, 0.11], [0, -0.15, 0, 0.082, 0.095], [0, -0.5, 0.006, 0.06, 0.068], [0, -0.75, 0, 0.056, 0.064], [0, -0.99, 0, 0.056, 0.068]], drap);
        piece(anneaux([[0, -0.96, 0, 0.038, 0.045], [0, -0.985, 0.04, 0.045, 0.1], [0, -1.02, 0.065, 0.048, 0.155], [0, -1.045, 0.065, 0.048, 0.157]], { tour: 20, pas: 3 }), cuir, 0, 0, 0, q);
        return q;
    });
    for (const q of [g, lisse, ...bras, ...jambes]) compacter(q);
    g.userData = { tete, lisse, bras, jambes };
    return g;
}
/** La main de la joueuse serrée sur la lampe torche (posée dans le repère de la lampe). */
export function creerPoing() {
    const g = new THREE.Group(), piece = outil(g), chair = mat('#e0b797', 0.6), tricot = mat('#fff', 0.95, { map: tissu('#4a3a5c', null, 0.3) });
    for (let i = 0; i < 4; i++) { const d = piece(new THREE.TorusGeometry(0.027, 0.0095 - i * 0.0006, 10, 18, Math.PI * 1.25), chair, 0, 0, -0.035 + i * 0.019); d.rotation.z = -0.9; }
    piece(new THREE.SphereGeometry(1, 18, 14).scale(0.024, 0.031, 0.047), chair, 0.024, -0.012, 0);
    const pouce = piece(new THREE.CapsuleGeometry(0.0105, 0.045, 6, 12), chair, -0.006, 0.03, -0.018); pouce.rotation.set(Math.PI / 2, 0, 0.5);
    const manche = piece(anneaux([[0, 0.02, 0, 0.026, 0.026], [0, -0.03, 0, 0.038, 0.038], [0, -0.3, 0, 0.055, 0.055]], { tour: 20, plis: 0.03 }), tricot, 0.03, -0.03, 0.045); manche.rotation.x = -1.15;
    for (const o of g.children) o.castShadow = false;
    compacter(g);
    return g;
}
