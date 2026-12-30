// Le vrai visage du Remplaçant, celui des gros plans : une tête sculptée par le calcul.
import * as THREE from 'three';
import { fusionner } from './matieres.js';

const A = 0.122, B = 0.185, C = 0.145; // demi-axes du crâne
const bosse = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2);
const lisse = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hasard = (a, b) => a + Math.random() * (b - a);

/** Bruit lisse 3D (somme de sinus) : assez irrégulier pour de la peau. */
const relief = (x, y, z) => Math.sin(x * 91 + Math.sin(y * 57) * 2) * Math.sin(y * 83 + z * 71) * 0.6 + Math.sin(x * 211 + y * 163) * Math.sin(z * 197 - y * 89) * 0.4;

/** Appartenance à la bouche : 1 au centre, 0 sur les lèvres. */
function bouche(x, y, o) {
    const rx = 0.034 + 0.006 * o, ry = 0.004 + 0.021 * o;
    return Math.hypot(x / rx, (y + 0.077) / ry);
}
/** Déforme un point du crâne ; `o` = ouverture de la mâchoire (0 à 1). */
function sculpter(nx, ny, nz, o) {
    let x = nx * A, y = ny * B, z = nz * C;
    const bx = x, by = y, m = Math.abs(bx), devant = lisse(0.1, 0.55, nz);
    let p = 0;
    p -= 0.05 * bosse(m, by, 0.046, 0.027, 0.0215, 0.0175);   // orbites
    p += 0.013 * bosse(m, by, 0.045, 0.063, 0.032, 0.011);   // arcades
    p += 0.018 * bosse(bx, by, 0, 0.0, 0.0085, 0.026);       // arête du nez
    p += 0.017 * bosse(bx, by, 0, -0.026, 0.013, 0.009);     // bout du nez
    p -= 0.016 * bosse(m, by, 0.0085, -0.036, 0.0045, 0.004); // narines
    p += 0.015 * bosse(m, by, 0.072, -0.008, 0.021, 0.013);  // pommettes
    p -= 0.027 * bosse(m, by, 0.064, -0.058, 0.02, 0.03);    // joues creuses
    p += 0.012 * bosse(bx, by, 0, -0.135, 0.028, 0.016);     // menton
    p -= 0.006 * bosse(m, by, 0.028, -0.045, 0.006, 0.022);  // sillons
    const b = bouche(bx, by, o);
    p += 0.007 * Math.exp(-(((b - 1.25) / 0.22) ** 2));      // lèvres tendues
    p -= 0.085 * (1 - lisse(0.75, 1.08, b)) * (0.25 + 0.75 * o);
    z += p * devant;
    x *= 1 - 0.16 * bosse(m, by, 0.12, 0.05, 0.03, 0.04) - 0.17 * lisse(-0.05, -0.17, by);
    const r = relief(bx, by, z) * 0.0011;
    x += nx * r; y += ny * r; z += nz * r;
    // La mâchoire descend beaucoup trop bas.
    y -= 0.105 * o * lisse(-0.068, -0.1, by) * lisse(-0.55, 0.25, nz);
    return [x, y, z];
}

function peau() {
    const n = 1024, creer = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    const cv = creer(), c = cv.getContext('2d'), bv = creer(), b = bv.getContext('2d');
    c.fillStyle = '#a6a69e'; c.fillRect(0, 0, n, n);
    b.fillStyle = '#808080'; b.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) { // marbrures
        const x = hasard(0, n), y = hasard(0, n), r = hasard(8, 70), g = c.createRadialGradient(x, y, 0, x, y, r);
        const t = [[96, 74, 88], [112, 96, 92], [78, 88, 82], [205, 198, 186]][i % 4];
        g.addColorStop(0, `rgba(${t},${hasard(0.04, 0.2)})`); g.addColorStop(1, `rgba(${t},0)`);
        c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 85; i++) { // veines
        let x = hasard(0, n), y = hasard(0, n), a = hasard(0, 7), e = hasard(1.5, 3.6);
        for (let k = 0; k < 60; k++) {
            const px = x, py = y;
            a += hasard(-0.45, 0.45); x += Math.cos(a) * 5; y += Math.sin(a) * 6; e *= 0.975;
            c.strokeStyle = 'rgba(66,52,88,.3)'; c.lineWidth = e; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke();
            b.strokeStyle = 'rgba(185,185,185,.45)'; b.lineWidth = e * 1.5; b.beginPath(); b.moveTo(px, py); b.lineTo(x, y); b.stroke();
        }
    }
    for (let i = 0; i < 26000; i++) { // pores
        const v = Math.random() < 0.7 ? 60 : 175;
        b.fillStyle = `rgba(${v},${v},${v},.35)`; b.fillRect(hasard(0, n), hasard(0, n), hasard(1, 3), hasard(1, 3));
    }
    for (let i = 0; i < 420; i++) { // rides
        const x = hasard(0, n), y = hasard(0, n), l = hasard(12, 60);
        b.strokeStyle = `rgba(20,20,20,${hasard(0.2, 0.55)})`; b.lineWidth = hasard(0.8, 2.4);
        b.beginPath(); b.moveTo(x, y); b.quadraticCurveTo(x + hasard(-9, 9), y + l / 2, x + hasard(-12, 12), y + l); b.stroke();
    }
    const map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(bv);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = bump.anisotropy = 8;
    return { map, bump };
}
function oeil() {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = '#b3ab97'; c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 55; i++) { // vaisseaux, depuis le bord vers l'iris
        let a = hasard(0, 7), r = 75;
        c.strokeStyle = `rgba(140,24,20,${hasard(0.15, 0.45)})`; c.lineWidth = hasard(0.5, 1.3); c.beginPath();
        for (; r > hasard(22, 40); r -= 5) { a += hasard(-0.12, 0.12); c.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
        c.stroke();
    }
    const g = c.createRadialGradient(128, 128, 3, 128, 128, 22);
    g.addColorStop(0, '#000'); g.addColorStop(0.24, '#000'); g.addColorStop(0.34, '#d5dad4'); g.addColorStop(0.8, '#9aa3a0'); g.addColorStop(1, 'rgba(60,60,60,0)');
    c.fillStyle = g; c.fillRect(100, 100, 56, 56);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

export function creerVisage() {
    const racine = new THREE.Group(), g = new THREE.Group();
    racine.add(g);
    const geo = new THREE.SphereGeometry(1, 190, 170), pos = geo.attributes.position, n = pos.count;
    const ferme = new Float32Array(n * 3), ouvert = new Float32Array(n * 3), teinte = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        const nx = pos.getX(i), ny = pos.getY(i), nz = pos.getZ(i);
        ferme.set(sculpter(nx, ny, nz, 0), i * 3); ouvert.set(sculpter(nx, ny, nz, 1), i * 3);
        const x = Math.abs(nx * A), y = ny * B, av = lisse(0, 0.4, nz);
        const orbite = av * Math.min(1, 1.5 * bosse(x, y, 0.046, 0.025, 0.024, 0.021));
        const gorge = av * (1 - lisse(0.88, 1.32, bouche(nx * A, y, 1)));
        const joue = av * 0.5 * bosse(x, y, 0.064, -0.058, 0.02, 0.03), levre = av * 0.5 * Math.exp(-(((bouche(nx * A, y, 1) - 1.25) / 0.3) ** 2));
        const f = (1 - 0.93 * orbite) * (1 - joue) * (1 - 0.95 * gorge);
        teinte.set([f * (1 - 0.15 * levre), f * (1 - 0.6 * levre) * (1 - 0.2 * orbite), f * (1 - 0.5 * levre)], i * 3);
    }
    const normales = (p) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setIndex(geo.index); q.computeVertexNormals(); return q.attributes.normal; };
    geo.setAttribute('position', new THREE.BufferAttribute(ferme, 3));
    geo.setAttribute('normal', normales(ferme));
    geo.setAttribute('color', new THREE.BufferAttribute(teinte, 3));
    geo.morphAttributes.position = [new THREE.BufferAttribute(ouvert, 3)];
    geo.morphAttributes.normal = [normales(ouvert)];
    const { map, bump } = peau();
    const tete = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, vertexColors: true, roughness: 0.38 }));
    tete.castShadow = tete.receiveShadow = true;
    g.add(tete);

    const matOeil = new THREE.MeshStandardMaterial({ map: oeil(), roughness: 0.12, emissive: '#8f9a94', emissiveIntensity: 0.05 });
    const yeux = [-1, 1].map((s) => {
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.0165, 32, 24), matOeil);
        o.position.set(s * 0.045, 0.025, 0.0805);
        g.add(o);
        return o;
    });
    // Dents : irrégulières, trop longues, sur deux arcs ; celles du bas suivent la mâchoire.
    const email = new THREE.MeshStandardMaterial({ color: '#b9a878', roughness: 0.28 });
    const gencive = new THREE.MeshStandardMaterial({ color: '#3f1a1c', roughness: 0.25 });
    const arc = (sens) => {
        const a = new THREE.Group();
        for (let i = 0; i < 13; i++) {
            const t = (i - 6) / 6, h = hasard(0.013, 0.024) * (1 - 0.35 * Math.abs(t)), l = 0.0046;
            const d = new THREE.Mesh(new THREE.CylinderGeometry(l * 0.72, l * hasard(0.2, 0.55), h, 8).scale(1, 1, 0.7), email);
            const x = Math.sin(t * 1.15) * 0.034, z = Math.cos(t * 1.15) * 0.03 - 0.03;
            d.position.set(x, -sens * h / 2, z);
            d.rotation.set(hasard(-0.12, 0.12), t, hasard(-0.16, 0.16) + (sens < 0 ? Math.PI : 0));
            const r = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 8, 6), gencive);
            r.position.set(x, 0.001 * sens, z - 0.001);
            a.add(d, r);
        }
        for (const o of a.children) { o.updateMatrix(); o.matrixWorld.copy(o.matrix); }
        const lots = fusionner(a.children);
        a.clear(); a.add(...lots);
        g.add(a);
        return a;
    };
    const haut = arc(1), bas = arc(-1);
    // Gorge : un noir absolu derrière les dents.
    const gorge = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshBasicMaterial({ color: '#030101', fog: false }));
    g.add(gorge);

    // Longs cheveux noirs, mouillés, devant et autour du visage.
    const poil = new THREE.MeshStandardMaterial({ color: '#0b090a', roughness: 0.32 });
    const meches = [];
    for (let i = 0; i < 230; i++) {
        const cote = i % 2 ? 1 : -1, a = cote * hasard(i < 40 ? 0.12 : 0.62, 3.1), haute = hasard(0.55, 0.98);
        const s = Math.sqrt(1 - haute * haute), pts = [];
        let x = Math.sin(a) * s * A * 1.03, y = haute * B * 1.03, z = Math.cos(a) * s * C * 1.03;
        const long = hasard(0.24, 0.46);
        for (let k = 0; k < 9; k++) {
            pts.push(new THREE.Vector3(x, y, z));
            y -= long / 8;
            const e = Math.sqrt(Math.max(0.12, 1 - (y / B) ** 2)) * (y < -0.02 ? 0.95 : 1.07);
            x += (Math.sin(a) * A * e - x) * 0.55 + hasard(-0.007, 0.007);
            z += (Math.cos(a) * (C * e + 0.012) - z) * 0.55 + hasard(-0.004, 0.004);
        }
        meches.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, hasard(0.0005, 0.0019), 4), poil));
    }
    g.add(...fusionner(meches));
    const cou = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.07, 0.3, 24), tete.material.clone());
    cou.material.vertexColors = false; cou.material.color.set('#77706a');
    cou.position.set(0, -0.25, -0.045); g.add(cou);
    const buste = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.3, 6, 20).rotateZ(Math.PI / 2).scale(1, 0.8, 0.7), new THREE.MeshStandardMaterial({ color: '#0d0d11', roughness: 0.9 }));
    buste.position.set(0, -0.47, -0.08); g.add(buste);

    /** ouverture 0..1, regard = décalage nerveux des yeux. */
    racine.userData.poser = (ouverture, regard = 0) => {
        tete.morphTargetInfluences[0] = ouverture;
        haut.position.set(0, -0.071 + 0.018 * ouverture, 0.118);
        bas.position.set(0, -0.082 - 0.112 * ouverture, 0.106 - 0.012 * ouverture);
        haut.visible = bas.visible = gorge.visible = ouverture > 0.12;
        gorge.position.set(0, -0.078 - 0.052 * ouverture, 0.058); gorge.scale.set(0.036, 0.008 + 0.062 * ouverture, 0.03);
        yeux.forEach((o, i) => o.rotation.set(Math.sin(regard * 1.7 + i) * 0.16, Math.sin(regard) * 0.2 + (i ? -0.12 : 0.12), 0));
    };
    racine.userData.montrer = (oui, avecBuste = true) => {
        g.visible = oui; buste.visible = cou.visible = avecBuste;
    };
    racine.userData.textures = [map, bump, matOeil.map];
    racine.userData.montrer(false);
    return racine;
}
