// Terrain, routes, tunnel, mer, végétation.
import * as THREE from 'three';
import { ROUTES, TUNNEL, TAILLE, VILLE, PAS, hauteur, routeProche, dansTunnel, glissiere, hasardFixe, bruit, LIEUX } from './geo.js';
import { photo, image, toile, greffer, Tas, semer, ambiance } from './matieres.js';

const doux = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const enVille = (x, z, m = 0) => x > VILLE.x0 - m && x < VILLE.x1 + m && z > VILLE.z0 - m && z < VILLE.z1 + m;

export function creerTerrain() {
    const g = new THREE.Group(), n = 240, pas = TAILLE * 2 / n, H = new Float32Array((n + 1) ** 2), k = (i, j) => j * (n + 1) + i;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[k(i, j)] = hauteur(i * pas - TAILLE, j * pas - TAILLE);
    const m = greffer(new THREE.MeshStandardMaterial({ map: photo('leafy_grass', 'diff', 1), normalMap: photo('leafy_grass', 'nor_gl', 1), roughness: 0.95 }), 'terrain', {
        uniforms: { tRoche: { value: photo('rock_face_03') }, tSable: { value: photo('coast_sand_01') } },
        vDecl: 'attribute vec2 poids; varying vec2 vPoids; varying vec3 vMonde;', vCorps: 'vPoids = poids; vMonde = position;',
        fDecl: 'varying vec2 vPoids; varying vec3 vMonde; uniform sampler2D tRoche, tSable;',
        couleur: `float g1 = nuage(vMonde.xz * .035), g2 = nuage(vMonde.xz * .21);
vec3 herbe = diffuseColor.rgb * mix(vec3(.62, .7, .45), vec3(.8, .95, .6), g1) * (.75 + .5 * g2);
vec3 roche = texture2D(tRoche, vMonde.xz * .11).rgb * .6 + texture2D(tRoche, vMonde.zy * .07).rgb * .4;
vec3 sable = texture2D(tSable, vMonde.xz * .14).rgb;
float pr = smoothstep(.35, .65, vPoids.x + (g2 - .5) * .5), ps = smoothstep(.3, .7, vPoids.y + (g2 - .5) * .4);
diffuseColor.rgb = mix(mix(herbe, roche * .8, pr), sable * mix(1., .55, smoothstep(1.2, .1, vMonde.y)), ps) * (1. - uPluie * .3);`,
        rugosite: 'roughnessFactor = mix(roughnessFactor, .55, uPluie * .6);',
    });
    const blocs = 8, taille = n / blocs;
    for (let bj = 0; bj < blocs; bj++) for (let bi = 0; bi < blocs; bi++) {
        const pos = [], nor = [], uv = [], poids = [], index = [], w = taille + 1;
        let max = -99;
        for (let j = 0; j <= taille; j++) for (let i = 0; i <= taille; i++) {
            const a = bi * taille + i, b = bj * taille + j, h = H[k(a, b)], x = a * pas - TAILLE, z = b * pas - TAILLE;
            const v = new THREE.Vector3(H[k(Math.max(0, a - 1), b)] - H[k(Math.min(n, a + 1), b)], 2 * pas, H[k(a, Math.max(0, b - 1))] - H[k(a, Math.min(n, b + 1))]).normalize();
            max = Math.max(max, h);
            pos.push(x, h, z); nor.push(v.x, v.y, v.z); uv.push(x / 3.2, -z / 3.2); poids.push(doux(0.93, 0.8, v.y) + doux(60, 100, h) * 0.5, doux(3.4, 1.4, h));
        }
        if (max < -5) continue;
        for (let j = 0; j < taille; j++) for (let i = 0; i < taille; i++) {
            const a = j * w + i, coins = [a, a + 1, a + w, a + w + 1];
            // On ouvre le terrain dans le couloir du tunnel.
            const trou = coins.some((c) => { const p = routeProche(pos[c * 3], pos[c * 3 + 2], 1); return p && dansTunnel(p.route, p.i) && p.d < 13; }) || coins.some((c) => { const p = routeProche(pos[c * 3], pos[c * 3 + 2], 1); return p && p.route === ROUTES[0] && Math.min(Math.abs(p.i - TUNNEL.a), Math.abs(p.i - TUNNEL.b)) < 3 && p.d < 13 && pos[c * 3 + 1] > p.h + 1; });
            if (!trou) index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
        }
        const q = new THREE.BufferGeometry();
        for (const [nom, v, t] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['poids', poids, 2]]) q.setAttribute(nom, new THREE.Float32BufferAttribute(v, t));
        q.setIndex(index);
        const o = new THREE.Mesh(q, m); o.receiveShadow = true; o.renderOrder = 2; g.add(o);
    }
    return g;
}

export function creerRoutes() {
    const g = new THREE.Group();
    const m = greffer(new THREE.MeshStandardMaterial({ map: photo('asphalt_02', 'diff'), normalMap: photo('asphalt_02', 'nor_gl'), roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'route', {
        vDecl: 'attribute vec4 bande; varying vec4 vBande; varying vec2 vSol;', vCorps: 'vBande = bande; vSol = position.xz;', fDecl: 'varying vec4 vBande; varying vec2 vSol; float peint = 0., flaque = 0.;',
        // vBande : décalage latéral (m), distance (m), demi-largeur, genre (0 ville, 1 boucle, 2 bois, négatif = carrefour)
        couleur: `float lat = abs(vBande.x), s = vBande.y, bordure = vBande.z - lat, genre = abs(vBande.w) - 1., net = fwidth(vBande.x) + .01;
diffuseColor.rgb *= mix(.55, .85, nuage(vSol * .12)) * vec3(.95, .97, 1.05);
diffuseColor.rgb *= 1. - .16 * smoothstep(.5, .0, abs(lat - vBande.z * .5 - .2)) ;
if (vBande.w > 0.) {
  float use = .55 + .45 * nuage(vSol * 1.7);
  float centre = smoothstep(.09 + net, .09 - net, lat) * step(fract(s / 9.), .45);
  if (genre > .5 && genre < 1.5) centre = smoothstep(net, 0., abs(lat - .16) - .06);
  float bordL = smoothstep(net, 0., abs(bordure - .45) - .07) * step(.5, genre);
  peint = max(centre, bordL) * use;
}
diffuseColor.rgb = mix(diffuseColor.rgb, genre > .5 && genre < 1.5 && lat < .4 ? vec3(.75, .52, .1) : vec3(.72), peint);
flaque = smoothstep(.62 - uPluie * .32, .7 - uPluie * .2, nuage(vSol * .23) * .7 + nuage(vSol * .9) * .3) * (.35 + .65 * uPluie);
diffuseColor.rgb *= 1. - .45 * max(flaque, uPluie * .6);`,
        rugosite: 'roughnessFactor = mix(mix(roughnessFactor, .42, max(uPluie, uNuit * .55)), .05, flaque);',
        normale: 'normal = normalize(mix(normal, normalize(vNormal), max(flaque * .95, uPluie * .5)));',
    });
    ROUTES.forEach((r, rang) => {
        const pos = [], nor = [], uv = [], bande = [], index = [], cols = [-1, -0.5, 0, 0.5, 1], n = r.pts.length + (r.ferme ? 1 : 0), genre = { ville: 1, boucle: 2, bois: 3 }[r.genre];
        for (let i = 0; i < n; i++) {
            const p = r.pts[i % r.pts.length], s = i * PAS;
            const croise = ROUTES.some((q) => q !== r && q.pts.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < q.l + 1.5));
            for (const c of cols) {
                const o = c * r.l; pos.push(p.x - p.tz * o, p.h + 0.05 * (1 - c * c) + rang * 0.004, p.z + p.tx * o);
                const v = new THREE.Vector3(-p.pente * p.tx, 1, -p.pente * p.tz).normalize(); nor.push(v.x, v.y, v.z);
                uv.push(o / 4, s / 4); bande.push(o, s, r.l, croise ? -genre : genre);
            }
            if (i) { const a = (i - 1) * 5; for (let j = 0; j < 4; j++) index.push(a + j, a + j + 1, a + j + 5, a + j + 1, a + j + 6, a + j + 5); }
        }
        const q = new THREE.BufferGeometry();
        for (const [nom, v, t] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['bande', bande, 4]]) q.setAttribute(nom, new THREE.Float32BufferAttribute(v, t));
        q.setIndex(index);
        const o = new THREE.Mesh(q, m); o.receiveShadow = true; g.add(o);
    });
    // Glissières métalliques
    const metal = new THREE.MeshStandardMaterial({ color: '#8d959b', metalness: 0.75, roughness: 0.42 }), t = new Tas(), r = ROUTES[0];
    for (let i = 0; i < r.pts.length; i++) {
        const a = r.pts[i], b = r.pts[(i + 1) % r.pts.length];
        if (!glissiere(r, i) || dansTunnel(r, i) || dansTunnel(r, i + 1)) continue;
        for (const c of [-1, 1]) {
            const d = c * (r.l + 0.9), P = (p, y, e = 0) => [p.x - p.tz * (d + e * c), p.h + y, p.z + p.tx * (d + e * c)], no = [a.tz * c, 0, -a.tx * c];
            for (const [y0, y1, e0, e1] of [[0.42, 0.52, 0, 0.05], [0.52, 0.6, 0.05, 0.05], [0.6, 0.74, 0.05, 0]]) { const f = [P(a, y0, e0), P(b, y0, e0), P(b, y1, e1), P(a, y1, e1)]; if (c < 0) f.reverse(); t.quad(...f, [no[0] * 0.9, (y0 - 0.55) * -3, no[2] * 0.9], [0, 0, 1, 1]); }
            const [x, y, z] = P(a, -0.3, 0.12); t.pave(x - 0.05, y, z - 0.05, x + 0.05, y + 0.98, z + 0.05);
        }
    }
    metal.side = THREE.DoubleSide; g.add(t.mesh(metal, true));
    return g;
}

/** Le tunnel : voûte de béton, bandes lumineuses et portails. Renvoie aussi la matière des lampes. */
export function creerTunnel() {
    const g = new THREE.Group(), r = ROUTES[0], beton = greffer(new THREE.MeshStandardMaterial({ map: photo('concrete_wall_008', 'diff'), normalMap: photo('concrete_wall_008', 'nor_gl'), roughness: 0.7, side: THREE.DoubleSide }), 'tunnel', {
        vDecl: 'varying vec3 vMonde;', vCorps: 'vMonde = position;', fDecl: 'varying vec3 vMonde;', couleur: 'diffuseColor.rgb *= vec3(.62, .66, .6) * (.55 + .6 * nuage(vMonde.xz * .3 + vMonde.y));',
        lueur: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .62, .25) * uCourant * .5 * (.4 + .6 * smoothstep(1.5, 5., fract(vUv.x / 2.5) * 6.));',
    });
    beton.defines = { USE_UV: '' };
    const pos = [], uv = [], index = [], ang = 16, forme = (k) => { const a = k / ang * Math.PI; return [Math.cos(a) * 7.6, Math.max(0, Math.sin(a)) * 6.4 - (k === 0 || k === ang ? 0.6 : 0)]; };
    for (let i = TUNNEL.a; i <= TUNNEL.b; i++) for (let k = 0; k <= ang; k++) {
        const p = r.pts[i], [o, y] = forme(k); pos.push(p.x - p.tz * o, p.h + y, p.z + p.tx * o); uv.push((i - TUNNEL.a) * PAS / 4, k / 3);
        if (i > TUNNEL.a && k) { const b = (i - TUNNEL.a) * (ang + 1) + k, a = b - ang - 1; index.push(a - 1, a, b - 1, a, b, b - 1); }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(index); q.computeVertexNormals();
    // Vue de l'intérieur : normales vers l'axe.
    for (let i = 0; i < q.attributes.normal.array.length; i++) q.attributes.normal.array[i] *= -1;
    g.add(new THREE.Mesh(q, beton));
    { // trottoirs techniques, du bord de la chaussée à la voûte
        const c = new Tas(); for (let i = TUNNEL.a - 1; i < TUNNEL.b + 1; i++) for (const s of [-1, 1]) { const a = r.pts[i], b = r.pts[i + 1], P = (p, o, y) => [p.x - p.tz * o * s, p.h + y, p.z + p.tx * o * s], f = [P(a, 5.9, 0.16), P(b, 5.9, 0.16), P(b, 7.8, 0.16), P(a, 7.8, 0.16)], v = [P(a, 5.9, -0.2), P(b, 5.9, -0.2), P(b, 5.9, 0.16), P(a, 5.9, 0.16)]; if (s < 0) { f.reverse(); v.reverse(); } c.quad(...f, [0, 1, 0], [0, 0, 1, 1]); c.quad(...v, [a.tz * s, 0, -a.tx * s], [0, 0, 1, 1]); }
        g.add(c.mesh(new THREE.MeshStandardMaterial({ color: '#55564f', roughness: 0.8, side: THREE.DoubleSide })));
    }
    const lampe = new THREE.MeshStandardMaterial({ color: '#332211', emissive: '#ffb45a', emissiveIntensity: 5 }), t = new Tas();
    for (let i = TUNNEL.a + 1; i < TUNNEL.b; i += 3) for (const c of [-1, 1]) { const p = r.pts[i], o = c * 3.4, x = p.x - p.tz * o, z = p.z + p.tx * o; t.pave(x - 0.35, p.h + 5.5, z - 0.35, x + 0.35, p.h + 5.62, z + 0.35); }
    g.add(t.mesh(lampe));
    for (const [i, sens] of [[TUNNEL.a, -1], [TUNNEL.b, 1]]) { // portails
        const p = r.pts[i], f = new THREE.Shape(); f.moveTo(-26, -6); f.lineTo(26, -6); f.lineTo(26, 13); f.lineTo(15, 15.5); f.lineTo(-15, 15.5); f.lineTo(-26, 13);
        const trou = new THREE.Path(); trou.moveTo(-7.55, -0.5); for (let k = ang; k >= 0; k--) { const [o, y] = forme(k); trou.lineTo(o * 0.99, Math.max(-0.5, y)); } f.holes.push(trou);
        const e = new THREE.ExtrudeGeometry(f, { depth: 1.4, bevelEnabled: false }); e.attributes.uv.array.forEach((v, j, a) => { a[j] = v / 4; });
        const o = new THREE.Mesh(e, beton.clone()); o.material.onBeforeCompile = () => {}; o.material.customProgramCacheKey = () => 'portail'; o.material.color.set('#8b8d88');
        o.position.set(p.x - p.tx * 0.7, p.h, p.z - p.tz * 0.7); o.rotation.y = Math.atan2(p.tx, p.tz); g.add(o);
        const panneau = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), new THREE.MeshStandardMaterial({ roughness: 0.6, map: toile(1024, 148, (c) => { c.fillStyle = '#2b2d2b'; c.fillRect(0, 0, 1024, 148); c.fillStyle = '#cfc9b4'; c.font = 'bold 82px Georgia, serif'; c.textAlign = 'center'; c.fillText('TUNNEL DE PORT-SOMBRE · 1931', 512, 102, 980); }) }));
        panneau.position.set(p.x + p.tx * sens * 0.75, p.h + 8.6, p.z + p.tz * sens * 0.75); panneau.rotation.y = Math.atan2(p.tx * sens, p.tz * sens); g.add(panneau);
    }
    return { g, lampe };
}

export function creerMer() {
    const h = hasardFixe(5), n = 256, vagues = Array.from({ length: 26 }, () => [Math.round((h() - 0.5) * 18), Math.round((h() - 0.5) * 18), h() * 7, 0.3 + h()]);
    const normal = toile(n, n, (c) => {
        const img = c.createImageData(n, n);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            let a = 0, b = 0;
            for (const [u, v, p, f] of vagues) { const k = Math.cos((u * x + v * y) / n * 2 * Math.PI + p) * f / 26; a += k * u; b += k * v; }
            const i = (y * n + x) * 4; img.data[i] = 128 + a * 34; img.data[i + 1] = 128 + b * 34; img.data[i + 2] = 235; img.data[i + 3] = 255;
        }
        c.putImageData(img, 0, 0);
    }, false);
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    const m = greffer(new THREE.MeshStandardMaterial({ color: '#0c1d24', roughness: 0.16, metalness: 0.1 }), 'mer', {
        uniforms: { tVagues: { value: normal } }, vDecl: 'varying vec3 vMonde;', vCorps: 'vMonde = vec3(position.x, 0., position.z);', fDecl: 'varying vec3 vMonde; uniform sampler2D tVagues;',
        normale: `vec2 pm = vMonde.xz; vec3 v1 = texture2D(tVagues, pm * .017 + uTemps * vec2(.008, .005)).xyz + texture2D(tVagues, pm * .043 - uTemps * vec2(.011, -.007)).xyz - 1.;
normal = normalize((viewMatrix * vec4(normalize(vec3(v1.x * .22, 1., v1.y * .22)), 0.)).xyz);`,
    });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 1, 1).rotateX(-Math.PI / 2), m); o.position.y = -0.4; o.renderOrder = 3;
    return o;
}

/** Arbres et fougères : deux images croisées par plante, éclairées comme un volume. */
export function creerVegetation(obstacles) {
    const g = new THREE.Group(), h = hasardFixe(99);
    const plante = (nom, places, cote, base = 1) => {
        const geo = new THREE.BufferGeometry(), pos = [], nor = [], uv = [], index = [];
        for (const a of base === 1 ? [0, Math.PI / 3, 2 * Math.PI / 3] : [0.3, Math.PI / 2 + 0.3]) {
            const n = pos.length / 3, c = Math.cos(a) / 2, s = Math.sin(a) / 2;
            pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
            for (const [x, y] of [[-1, 0.2], [1, 0.2], [1, 0.9], [-1, 0.9]]) nor.push(c * x * 1.4, y, s * x * 1.4);
            index.push(n, n + 1, n + 2, n, n + 2, n + 3);
        }
        for (const [k, v, t] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(v, t));
        geo.setIndex(index);
        const m = new THREE.MeshStandardMaterial({ map: image(`arbres/${nom}.webp`, { anisotropy: 4 }), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9 });
        // Les deux côtés d'une feuille prennent la même lumière.
        m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.rgb /= max(diffuseColor.a, .6); diffuseColor.a = 1.;'); };
        m.customProgramCacheKey = () => 'plante';
        // Par grands carrés, pour ne dessiner que ce qui est visible.
        const lots = new Map();
        for (const p of places) { const c = `${Math.floor(p[0] / 210)},${Math.floor(p[2] / 210)}`; if (!lots.has(c)) lots.set(c, []); lots.get(c).push(p); }
        for (const lot of lots.values()) { const o = new THREE.Mesh(geo, m); semer(o, lot.map(([x, y, z, t, k]) => [x, y, z, t, k * cote]), { groupe: g, ombre: base === 1 }); }
    };
    const sapins = [], feuillus = [], tortueux = [], fougeres = [];
    for (let essai = 0; essai < 15000; essai++) {
        const x = (h() * 2 - 1) * 720, z = (h() * 2 - 1) * 700, r = h();
        if (enVille(x, z, 18)) continue;
        const y = hauteur(x, z), p = routeProche(x, z, 1), d = p ? p.d - p.route.l : 99;
        if (y < 3.2 || d < 2.6 || (p && dansTunnel(p.route, p.i) && p.d < 16)) continue;
        if (Math.hypot(x - LIEUX.belvedere.x, z - LIEUX.belvedere.z) < 26 || Math.hypot(x - LIEUX.cinema.x, z - LIEUX.cinema.z + 34) < 44 || Math.hypot(x - LIEUX.phare.x, z - LIEUX.phare.z) < 24) continue;
        const foret = bruit(x / 95 + 3, z / 95) + (x < 20 && z > -230 ? 0.28 : 0) + (d < 25 ? 0.05 : 0), pente = Math.abs(hauteur(x + 3, z) - y) + Math.abs(hauteur(x, z + 3) - y);
        if (pente > 4.5) continue;
        if (r < 0.32 && d > 3 && foret > 0.5) { fougeres.push([x, y - 0.05, z, h() * 6, 0.8 + h() * 1.1]); continue; }
        if (foret < 0.6 || d < 4) continue;
        const t = 0.75 + h() * 0.7;
        if (y > 26 || h() < 0.45) sapins.push([x, y - 0.15, z, h() * 6, t]); else if (h() < 0.75) feuillus.push([x, y - 0.15, z, h() * 6, t]); else tortueux.push([x, y - 0.1, z, h() * 6, t]);
        obstacles.push({ x, z, r: 0.45 });
    }
    plante('sapin', sapins, 13); plante('feuillu', feuillus, 10); plante('tortueux', tortueux, 7); plante('fougere', fougeres, 1.3, 2);
    g.userData.nombre = sapins.length + feuillus.length + tortueux.length;
    return g;
}
export { ambiance };
