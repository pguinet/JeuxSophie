// Matières partagées du monde : photos, réglages d'ambiance communs (nuit, pluie) et chargement des objets.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Réglages lus par tous les shaders du décor. */
export const ambiance = { uNuit: { value: 0 }, uPluie: { value: 0 }, uTemps: { value: 0 }, uCourant: { value: 1 } };
export const attente = new THREE.LoadingManager();
const images = new THREE.TextureLoader(attente), gltf = new GLTFLoader(attente);
const chemin = (f) => new URL(`../assets/${f}`, import.meta.url).href;

export function photo(id, genre = 'diff', repete = 1) {
    const t = images.load(chemin(`matieres/${id}_${genre}.webp`));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repete, repete); t.anisotropy = 8;
    if (genre === 'diff') t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
export function image(f, plus = {}) { const t = images.load(chemin(f)); t.colorSpace = THREE.SRGBColorSpace; return Object.assign(t, plus); }
export function toile(w, h, peindre, couleur = true) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; peindre(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); if (couleur) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
}
export const objet = async (id) => (await gltf.loadAsync(chemin(`objets/${id}.glb`))).scene;

/** Ajoute du code à une matière standard ; les réglages d'ambiance sont toujours disponibles. */
export function greffer(m, cle, { uniforms = {}, vDecl = '', vCorps = '', fDecl = '', couleur = '', rugosite = '', lueur = '', normale = '' }) {
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, ambiance, uniforms);
        const commun = 'uniform float uNuit, uPluie, uTemps, uCourant;\n';
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${commun}${vDecl}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vCorps}`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${commun}${fDecl}
float alea(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nuage(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(alea(i), alea(i + vec2(1, 0)), f.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), f.x), f.y); }`)
            .replace('#include <color_fragment>', `#include <color_fragment>\n${couleur}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rugosite}`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normale}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${lueur}`);
    };
    m.customProgramCacheKey = () => cle;
    return m;
}
/** Géométrie accumulée triangle par triangle. */
export class Tas {
    constructor(...plus) { this.a = { position: [[], 3], normal: [[], 3], uv: [[], 2] }; for (const [n, k] of plus) this.a[n] = [[], k]; this.index = []; }
    get n() { return this.a.position[0].length / 3; }
    /** Quadrilatère a b c d (sens direct vu de face). `uv` = [u0, v0, u1, v1]. */
    quad(a, b, c, d, nor, uv, plus = {}) {
        const n = this.n; this.a.position[0].push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) this.a.normal[0].push(...nor);
        this.a.uv[0].push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
        for (const [k, v] of Object.entries(plus)) for (let i = 0; i < 4; i++) this.a[k][0].push(...v);
        this.index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    /** Pavé posé à y0 ; `faces` : fonction (face, u, v) appelée pour les UV (mètres par défaut). */
    pave(x0, y0, z0, x1, y1, z1, plus = {}, dessus = true) {
        const l = x1 - x0, p = z1 - z0;
        this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [0, 0, l, y1 - y0], plus);
        this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [0, 0, l, y1 - y0], plus);
        this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [0, 0, p, y1 - y0], plus);
        this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [0, 0, p, y1 - y0], plus);
        if (dessus) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [x0, -z1, x1, -z0], plus);
    }
    mesh(m, ombre = false) {
        const g = new THREE.BufferGeometry();
        for (const [n, [v, k]] of Object.entries(this.a)) g.setAttribute(n, new THREE.Float32BufferAttribute(v, k));
        g.setIndex(this.index);
        const o = new THREE.Mesh(g, m); o.castShadow = ombre; o.receiveShadow = true;
        return o;
    }
}
/** Copies d'un objet (instances) : `places` = [x, y, z, tour, taille]. */
export function semer(source, places, { ombre = true, groupe = new THREE.Group() } = {}) {
    source.updateMatrixWorld(true);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    source.traverse((o) => {
        if (!o.isMesh) return;
        const i = new THREE.InstancedMesh(o.geometry, o.material, places.length);
        places.forEach(([x, y, z, tour = 0, t = 1], k) => i.setMatrixAt(k, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y, tour), new THREE.Vector3(t, t, t)).multiply(o.matrixWorld)));
        i.castShadow = ombre; i.receiveShadow = true; i.computeBoundingSphere(); groupe.add(i);
    });
    return groupe;
}
