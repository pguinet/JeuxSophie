// Nora : tête sculptée, longs cheveux mouillés, ciré jaune. Sert au rétroviseur, sur la route et aux gros plans.
import * as THREE from 'three';
import { hasardFixe } from './geo.js';
import { toile } from './matieres.js';

const A = 0.088, B = 0.128, C = 0.106;
const bosse = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2);
const pente = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Peau : `o` = bouche ouverte, de 0 à 1 (beaucoup trop grande à 1). */
function sculpter(nx, ny, nz, o) {
    const m = Math.abs(nx), av = pente(0.12, 0.6, nz);
    const x = nx * A * (1 - 0.2 * pente(-0.1, -1, ny) - 0.1 * o * bosse(m, ny, 0.7, -0.35, 0.25, 0.2)); let y = ny * B, z = nz * C;
    let s = -0.02 * bosse(m, ny, 0.41, 0.09, 0.19, 0.115) + 0.004 * bosse(m, ny, 0.42, 0.3, 0.24, 0.05) + 0.012 * bosse(nx, ny, 0, 0, 0.07, 0.15) + 0.013 * bosse(nx, ny, 0, -0.17, 0.09, 0.05);
    s += 0.006 * bosse(m, ny, 0.6, -0.1, 0.15, 0.12) - 0.012 * bosse(m, ny, 0.55, -0.42, 0.16, 0.2) + 0.006 * bosse(nx, ny, 0, -0.85, 0.2, 0.1);
    const b = Math.hypot(nx / (0.2 + 0.1 * o), (ny + 0.47) / (0.025 + 0.2 * o));
    s += 0.005 * Math.exp(-(((b - 1.2) / 0.3) ** 2)) - 0.06 * (1 - pente(0.75, 1.1, b)) * (0.1 + 0.9 * o);
    z += s * av; y -= 0.05 * o * pente(-0.45, -0.7, ny) * pente(-0.5, 0.3, nz);
    return [x, y, z];
}
function geoTete() {
    const g = new THREE.SphereGeometry(1, 110, 96), p = g.attributes.position, n = p.count, f = new Float32Array(n * 3), o = new Float32Array(n * 3), t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        const v = [p.getX(i), p.getY(i), p.getZ(i)], m = Math.abs(v[0]), av = pente(0, 0.4, v[2]); f.set(sculpter(...v, 0), i * 3); o.set(sculpter(...v, 1), i * 3);
        const creux = av * Math.min(1, 1.35 * bosse(m, v[1], 0.41, 0.07, 0.21, 0.15)), b = Math.hypot(v[0] / 0.3, (v[1] + 0.47) / 0.225), gorge = av * (1 - pente(0.72, 1.12, b)), k = (1 - 0.8 * creux);
        t.set([k * (1 - 0.1 * gorge), k * (1 - 0.32 * gorge) * (1 - 0.1 * creux), k * (1 - 0.28 * gorge)], i * 3);
    }
    const nor = (a) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(a, 3)); q.setIndex(g.index); q.computeVertexNormals(); return q.attributes.normal; };
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', nor(f)); g.setAttribute('color', new THREE.BufferAttribute(t, 3));
    g.morphAttributes.position = [new THREE.BufferAttribute(o, 3)]; g.morphAttributes.normal = [nor(o)];
    return g;
}
export function creerNora({ entiere = false } = {}) {
    const g = new THREE.Group(), tete = new THREE.Group(), h = hasardFixe(17); g.add(tete);
    const peau = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, map: toile(512, 512, (c) => {
        c.fillStyle = '#b9c0c0'; c.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 260; i++) { const x = h() * 512, y = h() * 512, r = 8 + h() * 40, d = c.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, ['rgba(90,110,130,.16)', 'rgba(120,90,110,.13)', 'rgba(220,225,220,.14)'][i % 3]); d.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = d; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
        for (let i = 0; i < 34; i++) { let x = h() * 512, y = h() * 512, a = h() * 7; c.strokeStyle = 'rgba(70,80,120,.22)'; c.lineWidth = 0.8 + h(); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 18; k++) { a += h() - 0.5; x += Math.cos(a) * 5; y += Math.sin(a) * 5; c.lineTo(x, y); } c.stroke(); }
    }) });
    const visage = new THREE.Mesh(geoTete(), peau); tete.add(visage);
    const oeil = new THREE.MeshStandardMaterial({ roughness: 0.06, map: toile(256, 128, (c) => { c.fillStyle = '#c9cdca'; c.fillRect(0, 0, 256, 128); const d = c.createRadialGradient(64, 64, 2, 64, 64, 17); d.addColorStop(0, '#000'); d.addColorStop(0.45, '#000'); d.addColorStop(0.55, '#7f98a4'); d.addColorStop(0.95, '#35454e'); d.addColorStop(1, 'rgba(60,60,60,0)'); c.fillStyle = d; c.fillRect(40, 40, 48, 48); }), emissive: '#9fb4bd', emissiveIntensity: 0.12 });
    const yeux = [-1, 1].map((s) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 28, 20), oeil); o.position.set(s * 0.0355, 0.0095, 0.0745); tete.add(o); return o; });
    const noir = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#020101', fog: false })); tete.add(noir);
    // Cheveux : calotte et longues mèches collées, dont quelques-unes devant le visage.
    const poil = new THREE.MeshStandardMaterial({ color: '#0d0b0c', roughness: 0.28, side: THREE.DoubleSide }), pos = [], nor = [], index = [];
    const meche = (pts, r) => { const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, r, 4), n = pos.length / 3; for (const v of t.attributes.position.array) pos.push(v); for (const v of t.attributes.normal.array) nor.push(v); for (const i of t.index.array) index.push(n + i); };
    for (let i = 0; i < 330; i++) {
        const c = i % 2 ? 1 : -1, a = c * (i < 15 ? 0.12 + h() * 0.4 : 0.85 + h() * 2.29), haut = 0.35 + h() * 0.63, s = Math.sqrt(1 - haut * haut), pts = [], long = 0.26 + h() * 0.16;
        let x = Math.sin(a) * s * A * 1.05, y = haut * B * 1.05, z = Math.cos(a) * s * C * 1.05;
        for (let k = 0; k < 9; k++) { pts.push(new THREE.Vector3(x, y, z)); y -= long / 8; const e = Math.sqrt(Math.max(0.35, 1 - (y / B) ** 2)) * 1.1; x += (Math.sin(a) * A * e - x) * 0.5 + (h() - 0.5) * 0.008; z += (Math.cos(a) * (C * e + 0.004) - z) * 0.5 + (h() - 0.5) * 0.005; }
        meche(pts, 0.0007 + h() * 0.0022);
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setIndex(index); tete.add(new THREE.Mesh(q, poil));
    const cal = new THREE.SphereGeometry(1, 48, 32), cp = cal.attributes.position;
    for (let i = 0; i < cp.count; i++) { const nx = cp.getX(i), ny = cp.getY(i), nz = cp.getZ(i), an = Math.atan2(Math.abs(nx), nz), l = an < 0.9 ? 0.62 - 0.3 * Math.exp(-((nx / 0.1) ** 2)) * 0 : 0.62 - 1.5 * pente(0.9, 1.7, an), e = -0.02 + 0.03 * pente(l - 0.05, l + 0.1, ny); cp.setXYZ(i, nx * (A + e), ny * (B + e), nz * (C + e)); }
    cal.computeVertexNormals(); tete.add(new THREE.Mesh(cal, poil));
    // Ciré jaune luisant
    const cire = new THREE.MeshStandardMaterial({ color: '#c79a12', roughness: 0.22 }), corps = new THREE.Group(); g.add(corps);
    const anneaux = (l, m, plis = 0.03) => { const P = [], I = [], n = 28; l.forEach(([x, y, z, a, b], i) => { for (let j = 0; j <= n; j++) { const t = j / n * Math.PI * 2 + Math.PI, k = 1 + plis * Math.sin(t * 5 + y * 23); P.push(x + Math.sin(t) * a * k, y, z + Math.cos(t) * b * k); if (i && j) { const w = i * (n + 1) + j, u = w - n - 1; I.push(u - 1, w - 1, u, u, w - 1, w); } } }); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); { const N = G.attributes.normal; for (let i = 0; i < l.length; i++) { const u = i * (n + 1), w = u + n, v = new THREE.Vector3().fromBufferAttribute(N, u).add(new THREE.Vector3().fromBufferAttribute(N, w)).normalize(); N.setXYZ(u, v.x, v.y, v.z); N.setXYZ(w, v.x, v.y, v.z); } } const o = new THREE.Mesh(G, m); o.castShadow = true; corps.add(o); return o; };
    const pale = new THREE.MeshStandardMaterial({ color: '#aab3b3', roughness: 0.4 });
    anneaux([[0, -0.1, -0.012, 0.042, 0.044], [0, -0.2, -0.02, 0.05, 0.05]], pale, 0);
    anneaux([[0, -0.155, -0.02, 0.075, 0.075], [0, -0.19, -0.02, 0.1, 0.085], [0, -0.225, -0.02, 0.175, 0.1], [0, -0.3, -0.015, 0.205, 0.125], [0, -0.5, -0.01, 0.205, 0.14], [0, -0.72, 0, 0.235, 0.17], [0, -0.98, 0, 0.275, 0.21]], cire, 0.02);
    for (const s of [-1, 1]) anneaux([[s * 0.17, -0.225, -0.02, 0.05, 0.06], [s * 0.225, -0.3, -0.015, 0.068, 0.07], [s * 0.255, -0.5, 0, 0.06, 0.063], [s * 0.265, -0.72, 0.03, 0.058, 0.06], [s * 0.265, -0.76, 0.03, 0.02, 0.02], [s * 0.265, -0.86, 0.035, 0.022, 0.035], [s * 0.263, -0.94, 0.035, 0.012, 0.02]], cire, 0.04);
    if (entiere) for (const s of [-1, 1]) anneaux([[s * 0.08, -0.95, 0, 0.055, 0.06], [s * 0.08, -1.3, 0, 0.045, 0.05], [s * 0.08, -1.5, 0.01, 0.045, 0.07], [s * 0.08, -1.55, 0.03, 0.045, 0.11]], new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.4 }), 0);
    /** `o` ouverture de la bouche, `r` agitation du regard. */
    g.userData = { tete, corps, poser: (o, r = 0) => { visage.morphTargetInfluences[0] = o; noir.position.set(0, -0.061 - 0.012 * o, 0.052); noir.scale.set(0.024 + 0.004 * o, 0.002 + 0.03 * o, 0.03); noir.visible = o > 0.1; yeux.forEach((y, i) => y.rotation.set(Math.sin(r * 1.7 + i) * 0.12, Math.sin(r) * 0.18, 0)); } };
    g.userData.poser(0);
    return g;
}
