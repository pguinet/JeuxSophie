// La ville : trottoirs, immeubles aux pièces habitées, boutiques, lampadaires, lieux importants.
import * as THREE from 'three';
import { ROUTES, LIEUX, hauteur, hasardFixe, dansTunnel, sol as solRoute } from './geo.js';
import { photo, toile, greffer, Tas, semer, objet, ambiance } from './matieres.js';

const BOUTIQUES = [['BOULANGERIE', '#ffd9a0'], ['CAFÉ DU PORT', '#ff9d5c'], ['CINÉMA', '#ff5c7a'], ['GARAGE', '#7fd0ff'], ['PHARMACIE', '#5cffa0'], ['LIBRAIRIE', '#ffe08a'], ['HÔTEL', '#ff6a5c'], ['POISSONNERIE', '#7fe0ff'], ['MUSIQUE', '#d78aff'], ['DISQUES 13', '#ff4a4a'], ['FLEURS', '#ff9ad0'], ['JOUETS', '#ffe45c']];

/** Façade : fenêtres avec de vraies fausses pièces derrière la vitre, certaines allumées. */
function facade(texture, teinte, cle) {
    const m = new THREE.MeshStandardMaterial({ map: photo(texture, 'diff', 0.32), normalMap: photo(texture, 'nor_gl', 0.32), color: teinte, roughness: 0.85 });
    m.defines = { USE_UV: '' };
    return greffer(m, cle, {
        vDecl: 'attribute vec3 bat; varying vec3 vBat; varying vec3 vRayon; varying vec2 vMur;',
        vCorps: 'vBat = bat; vMur = uv; vec3 tg = normalize(cross(vec3(0., 1., 0.), normal)); vec3 ray = position - cameraPosition; vRayon = vec3(dot(ray, tg), ray.y, -dot(ray, normal));',
        fDecl: 'varying vec3 vBat; varying vec3 vRayon; varying vec2 vMur; float vitre = 0.; vec3 piece = vec3(0.);',
        couleur: `float h = vBat.y; bool rdc = vMur.y < 4.;
vec2 pas = rdc ? vec2(5., 4.) : vec2(2.9, 3.2), base = rdc ? vMur : vMur - vec2(0., 4.), cel = floor(base / pas), c = fract(base / pas);
vec2 a = rdc ? vec2(.06, .14) : vec2(.24, .2), b = rdc ? vec2(.94, .74) : vec2(.76, .8);
vec2 fw = fwidth(base / pas) + .002;
vec2 dedans = smoothstep(a, a + fw, c) * smoothstep(b, b - fw, c); vitre = dedans.x * dedans.y;
if (vMur.y > h - 1.1) vitre = 0.;
float al = alea(cel + vBat.x * 17.), al2 = alea(cel * 3.1 + vBat.x * 5.);
float lit = step(rdc ? .35 : mix(.93, .6, uNuit), al) * uCourant;
// Pièce : on suit le regard jusqu'au mur touché derrière la vitre.
vec3 d = normalize(vRayon); vec3 o = vec3(c * pas, 0.), dim = vec3(pas, rdc ? 5. : 3.6);
vec3 t = vec3(((d.x > 0. ? dim.x : 0.) - o.x) / d.x, ((d.y > 0. ? dim.y : 0.) - o.y) / d.y, dim.z / max(d.z, .001));
float k = min(t.x, min(t.y, t.z)); vec3 q = o + d * k;
vec3 mur = mix(vec3(.85, .7, .5), al2 < .5 ? vec3(.6, .72, .75) : vec3(.8, .55, .45), .5);
piece = k == t.y ? (d.y > 0. ? vec3(.95) : vec3(.35, .22, .14)) : mur;
if (k == t.z) { vec2 r = q.xy / dim.xy; piece *= (r.x > .2 && r.x < .5 && r.y < .5) || (r.x > .62 && r.x < .85 && r.y > .45 && r.y < .75) ? .35 : 1.; }
if (rdc && k != t.y) { float et = step(.12, fract(q.y / .8)) * step(q.y, 2.8); vec2 bo = vec2(k == t.z ? q.x : q.z, floor(q.y / .8)); piece = mix(vec3(.2, .13, .08), .25 + .75 * vec3(alea(floor(bo * vec2(4., 1.)) + vBat.x), alea(floor(bo * vec2(4., 1.)) + 3.), alea(floor(bo * vec2(4., 1.)) + 7.)), et * step(fract(q.y / .8), .3 + .5 * alea(floor(bo * vec2(4., 1.)) + 9.))); }
piece *= .35 + .65 * smoothstep(dim.z * 1.6, 0., distance(q, dim * vec3(.5, .9, .5)));
float rideau = rdc ? 0. : step(al2, .35) * step(abs(c.x - .5), .3) * step(.36, fract(al2 * 7.) * .5 + abs(c.x - .5) * 1.6);
piece = mix(piece, vec3(.75, .6, .45) * (.7 + .3 * sin(c.x * 90.)), rideau);
piece *= mix(vec3(1., .72, .4), al2 > .8 ? vec3(.55, .75, 1.) : vec3(1., .82, .55), al) * (lit > .5 ? (rdc ? .8 : .5 + al * .6) : .012 + .05 * (1. - uNuit));
// Encadrements, bandeaux d'étage et saleté
vec2 e = min(smoothstep(a - .045, a - .045 + fw, c), smoothstep(b + .045, b + .045 - fw, c)); float cadre = e.x * e.y * (1. - vitre) * step(vMur.y, h - 1.1);
float menuiserie = rdc ? step(.985, abs(c.x * 2. - 1.) + .13) : smoothstep(.02, .014, abs(c.x - .5)) + smoothstep(.02, .014, abs(c.y - .56));
float bandeau = smoothstep(.16, .1, abs(vMur.y - 4.)) + smoothstep(.5, .4, abs(vMur.y - h + .3)) + (rdc ? 0. : smoothstep(.05, .03, abs(c.y - .015)));
diffuseColor.rgb *= mix(vec3(1.), vec3(.6 + vBat.z * .6), .8) * (.72 + .4 * nuage(vMur * .25 + vBat.x * 9.)) * (1. - .25 * smoothstep(2., 0., vMur.y));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .4, .37), clamp(cadre + bandeau, 0., 1.) * .85);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02, .025, .03), vitre); vitre *= 1. - clamp(menuiserie, 0., 1.);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .11, .1), step(.01, (dedans.x * dedans.y) - vitre));`,
        rugosite: 'roughnessFactor = mix(roughnessFactor, .08, vitre);', normale: 'normal = normalize(mix(normal, normalize(vNormal), vitre));',
        lueur: `totalEmissiveRadiance += piece * vitre * mix(.25, 1.25, uNuit);
totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .6, .28) * uNuit * uCourant * .3 * smoothstep(9., 1., vMur.y) * (.6 + .4 * sin(vMur.x * .23 + vBat.x * 6.));`,
    });
}

export async function creerVille(obstacles, murs) {
    const g = new THREE.Group(), h = hasardFixe(31);
    const [bache, borne] = await Promise.all(['covered_car', 'fire_hydrant'].map(objet));
    const styles = [facade('red_brick_03', '#d8b7a4', 'brique'), facade('plastered_wall_02', '#cfc3ae', 'crepi'), facade('concrete_wall_008', '#b5b9bb', 'beton')], tas = styles.map(() => new Tas(['bat', 3]));
    const toits = new Tas(), trottoirs = new Tas(), enseignes = [], stores = BOUTIQUES.map(() => new Tas()), lampes = [], voitures = [], bornes = [];
    const immeuble = (x0, z0, x1, z1, haut, style) => {
        const y = 4.1, s = h(), t = h();
        tas[style].pave(x0, y, z0, x1, y + haut, z1, { bat: [s, haut, t] }, false);
        toits.quad([x0, y + haut - 0.5, z1], [x1, y + haut - 0.5, z1], [x1, y + haut - 0.5, z0], [x0, y + haut - 0.5, z0], [0, 1, 0], [0, 0, 4, 4]);
        for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.3], [x0, z1 - 0.3, x1, z1], [x0, z0, x0 + 0.3, z1], [x1 - 0.3, z0, x1, z1]]) toits.pave(a, y + haut - 0.5, b, c, y + haut + 0.05, d);
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (haut > 12) { toits.pave(cx - 2, y + haut - 0.5, cz - 2, cx + 1.6, y + haut + 2.4, cz + 1.5); for (let i = 0; i < 3; i++) { const a = x0 + 2 + h() * (x1 - x0 - 5), b = z0 + 2 + h() * (z1 - z0 - 5); toits.pave(a, y + haut - 0.5, b, a + 1.4, y + haut + 0.5, b + 1); } }
        murs.push({ x0, z0, x1, z1 });
    };
    // Pâtés de maisons : trottoir, puis immeubles tout autour d'une cour.
    const X = [-220, -110, 0, 110, 220], Z = [350, 430, 510, 590], bord = (z) => (z === 430 ? 6 : 5);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
        const x0 = X[i] + 5, x1 = X[i + 1] - 5, z0 = Z[j] + bord(Z[j]), z1 = Z[j + 1] - bord(Z[j + 1]), m = 3.4;
        trottoirs.pave(x0, 3.8, z0, x1, 4.14, z1);
        const garage = i === 1 && j === 1, place = i === 2 && j === 2;
        for (const [cote, z] of [['n', z0 + m], ['s', z1 - m]]) for (let x = x0 + m; x < x1 - m - 8;) {
            let l = 13 + Math.floor(h() * 4) * 2.9; if (x1 - m - x - l < 9) l = x1 - m - x;
            const p = 14 + h() * 6, haut = 4 + 3.2 * (2 + Math.floor(h() * (Math.abs(x) < 130 ? 6 : 3))) + 0.9;
            const devant = garage && cote === 'n' && x + l > -75 && x < -33;
            if (!devant && !(place && cote === 's')) {
                immeuble(x, cote === 'n' ? z : z - p, x + l, cote === 'n' ? z + p : z, haut, Math.floor(h() * 3));
                if (h() < 0.75) enseignes.push([x + l / 2, 4.1 + 3.55, cote === 'n' ? z - 0.13 : z + 0.13, cote === 'n' ? Math.PI : 0, Math.min(l - 2, 8), enseignes.length % BOUTIQUES.length, x + 1, x + l - 1]);
            }
            x += l;
        }
        for (const [cote, x] of [['o', x0 + m], ['e', x1 - m]]) { // côtés
            const a = z0 + m + 21, b = z1 - m - 21;
            if (b - a > 8) immeuble(cote === 'o' ? x : x - 13, a, cote === 'o' ? x + 13 : x, b, 4 + 3.2 * (2 + Math.floor(h() * 3)) + 0.9, Math.floor(h() * 3));
        }
        for (let x = x0 + 12; x < x1 - 6; x += 27) { lampes.push([x, 4.14, z0 + 0.7, Math.PI]); lampes.push([x + 13, 4.14, z1 - 0.7, 0]); }
        for (let k = 0; k < 2; k++) { const x = x0 + 14 + h() * 70; if (garage || Math.abs(x + 55) < 30) continue; voitures.push([x, 4.02, j === 0 ? z1 + 1.1 : z0 - 1.1, Math.PI / 2, 1]); }
        bornes.push([x0 + 1.2, 4.14, z0 + 8, 0, 1]);
    }
    // Rangées extérieures, au nord et à l'ouest
    for (let x = -218; x < 212;) { const l = 14 + h() * 10; if (Math.abs(x + l / 2) > 14 + l / 2) immeuble(x, 324, x + l, 338, 4 + 3.2 * (1 + Math.floor(h() * 4)) + 0.9, Math.floor(h() * 3)); x += l + 1; }
    trottoirs.pave(-222, 3.8, 338, -5, 4.14, 345); trottoirs.pave(5, 3.8, 338, 222, 4.14, 345); trottoirs.pave(-222, 3.8, 595, 222, 4.14, 600);
    for (let x = -210; x < 220; x += 24) if (Math.abs(x) > 8) { lampes.push([x, 4.14, 344.3, 0]); lampes.push([x, 4.14, 595.7, Math.PI]); }
    // La profondeur des façades est dessinée d'abord, seule : les pièces cachées ne sont jamais calculées.
    const profondeur = new THREE.MeshBasicMaterial({ colorWrite: false });
    tas.forEach((t, i) => { const o = t.mesh(styles[i], true), p = new THREE.Mesh(o.geometry, profondeur); p.renderOrder = -2; g.add(o, p); });
    g.add(toits.mesh(new THREE.MeshStandardMaterial({ color: '#3d3c3d', roughness: 0.95 }), false));
    const pave = photo('pavement_02', 'diff', 0.3), trot = new THREE.MeshStandardMaterial({ map: pave, normalMap: photo('pavement_02', 'nor_gl', 0.3), color: '#a9a8a6', roughness: 0.6 }); g.add(trottoirs.mesh(trot));
    // Enseignes lumineuses et stores
    const neons = BOUTIQUES.map(([nom, couleur]) => { const t = toile(512, 96, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 512, 96); c.font = 'bold 66px Georgia, serif'; c.textAlign = 'center'; c.shadowColor = couleur; c.shadowBlur = 16; c.fillStyle = couleur; for (let i = 0; i < 2; i++) c.fillText(nom, 256, 72, 480); }); return new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.4, emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.6 }); });
    const lots = BOUTIQUES.map(() => new Tas());
    for (const [x, y, z, tour, l, k, a, b] of enseignes) {
        const s = tour ? -1 : 1, d = l / 2; lots[k].quad([x - d * s, y - 0.42, z], [x + d * s, y - 0.42, z], [x + d * s, y + 0.42, z], [x - d * s, y + 0.42, z], [0, 0, s], [0, 0, 1, 1]);
        stores[k].quad([s > 0 ? a : b, y - 0.95, z + s * 1.3], [s > 0 ? b : a, y - 0.95, z + s * 1.3], [s > 0 ? b : a, y - 0.45, z], [s > 0 ? a : b, y - 0.45, z], [0, 0.9, s * 0.4], [0, 0, (b - a) / 1.2, 1]);
    }
    lots.forEach((t, i) => { if (t.n) g.add(t.mesh(neons[i])); });
    stores.forEach((t, i) => { if (!t.n) return; const raye = toile(64, 8, (c) => { c.fillStyle = BOUTIQUES[i][1]; c.fillRect(0, 0, 32, 8); c.fillStyle = '#d8d2c4'; c.fillRect(32, 0, 32, 8); }); raye.wrapS = THREE.RepeatWrapping; g.add(t.mesh(new THREE.MeshStandardMaterial({ map: raye, color: '#8a8580', side: THREE.DoubleSide, roughness: 0.9 }), true)); });
    // Lampadaires hors de la ville
    for (const r of ROUTES) {
        if (r.genre === 'ville' && r.nom !== 'Promenade' && r.nom !== 'Chemin du Phare') continue;
        for (let i = 6; i < r.pts.length; i += r.genre === 'bois' ? 26 : 13) {
            const p = r.pts[i]; if (dansTunnel(r, i) || (p.x > -245 && p.x < 245 && p.z > 330) || (r.genre === 'boucle' && p.x < -330 && p.z < 250)) continue;
            const c = i % 2 ? 1 : -1, o = c * (r.l + 1.7), x = p.x - p.tz * o, z = p.z + p.tx * o; lampes.push([x, hauteur(x, z) - 0.1, z, Math.atan2(p.tz * c, -p.tx * c)]);
        }
    }
    return { g, lampes, neons, finir: () => poserMobilier(g, { lampes, voitures, bornes, bache, borne, obstacles }) };
}
function poserMobilier(g, { lampes, voitures, bornes, bache, borne, obstacles }) {
    // Lampadaire de fonte : socle, fût, crosse et lanterne (la lumière penche vers +z).
    const fonte = new THREE.MeshStandardMaterial({ color: '#1d2224', metalness: 0.6, roughness: 0.45 }), verre = new THREE.MeshStandardMaterial({ color: '#4a4030', roughness: 0.2, emissive: '#ffbf70', emissiveIntensity: 0 }), mat = new THREE.Group();
    const pose = (geo, m, y, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, z); mat.add(o); };
    pose(new THREE.LatheGeometry([[0.2, 0], [0.2, 0.12], [0.13, 0.2], [0.12, 0.8], [0.07, 0.95], [0.055, 1.1], [0.045, 5.1], [0.07, 5.15], [0.0, 5.3]].map(([a, b]) => new THREE.Vector2(a, b)), 12), fonte, 0);
    pose(new THREE.TorusGeometry(0.5, 0.028, 6, 14, Math.PI * 0.8).rotateY(-Math.PI / 2).rotateX(0.35), fonte, 4.95, 0.55); pose(new THREE.CylinderGeometry(0.1, 0.27, 0.16, 12), fonte, 5.12, 1.12); pose(new THREE.SphereGeometry(0.2, 14, 8, 0, 7, Math.PI / 2, Math.PI / 2).scale(1, 0.8, 1), verre, 5.04, 1.12);
    semer(mat, lampes.map(([x, y, z, t]) => [x, y, z, t, 1]), { groupe: g });
    semer(bache, voitures, { groupe: g }); semer(borne, bornes, { groupe: g });
    for (const [x, , z] of lampes) obstacles.push({ x, z, r: 0.25 });
    for (const [x, , z] of voitures) { obstacles.push({ x: x - 1.2, z, r: 1.1 }); obstacles.push({ x: x + 1.2, z, r: 1.1 }); }
    // Lumière : halos et flaques de lumière au sol, bien moins chers que de vraies lampes.
    const disque = toile(128, 128, (c) => { const d = c.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.25, 'rgba(255,255,255,.42)'); d.addColorStop(0.6, 'rgba(255,255,255,.1)'); d.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = d; c.fillRect(0, 0, 128, 128); });
    const flaque = new THREE.MeshBasicMaterial({ map: disque, color: '#ffb066', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const rond = new THREE.Mesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), flaque), sols = semer(rond, lampes.map(([x, y, z, t]) => { const a = x + Math.sin(t) * 1.6, b = z + Math.cos(t) * 1.6; return [a, Math.max(y + 0.1, solRoute(a, b).h + 0.09), b, 0, 1]; }), { ombre: false }); sols.children[0].receiveShadow = false; g.add(sols);
    const pts = new THREE.BufferGeometry(); pts.setAttribute('position', new THREE.Float32BufferAttribute(lampes.flatMap(([x, y, z, t]) => [x + Math.sin(t) * 1.12, y + 4.95, z + Math.cos(t) * 1.12]), 3));
    const halo = new THREE.PointsMaterial({ map: disque, color: '#ffc27a', size: 5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); g.add(new THREE.Points(pts, halo));
    g.userData = { flaque, halo, verre, tetes: lampes.map(([x, y, z, t]) => new THREE.Vector3(x + Math.sin(t) * 1.4, y + 4.7, z + Math.cos(t) * 1.4)) };
}

/** Garage de Léo, phare, belvédère, drive-in abandonné. */
export function creerLieux(murs) {
    const g = new THREE.Group(), crepi = new THREE.MeshStandardMaterial({ map: photo('plastered_wall_02', 'diff', 0.3), normalMap: photo('plastered_wall_02', 'nor_gl', 0.3), color: '#c4beb2', roughness: 0.85, side: THREE.DoubleSide });
    const sombre = new THREE.MeshStandardMaterial({ color: '#23262a', roughness: 0.6 }), metal = new THREE.MeshStandardMaterial({ color: '#7e868c', metalness: 0.7, roughness: 0.4 });
    const neon = (texte, couleur, w, haut) => new THREE.Mesh(new THREE.PlaneGeometry(w, haut), new THREE.MeshStandardMaterial({ color: '#0b0b0d', emissive: '#fff', emissiveIntensity: 2.2, emissiveMap: toile(1024, Math.round(1024 * haut / w), (c, a, b) => { c.fillStyle = '#000'; c.fillRect(0, 0, a, b); c.font = `bold ${b * 0.62}px Georgia, serif`; c.textAlign = 'center'; c.fillStyle = couleur; c.shadowColor = couleur; c.shadowBlur = 24; c.fillText(texte, a / 2, b * 0.72, a * 0.94); }) }));
    { // Garage : atelier ouvert sur l'avenue, au sud de la rue principale
        const { x, z } = LIEUX.garage, t = new Tas(), y = 4.12, a = x - 16, b = x + 16, z0 = z + 5, z1 = z + 21;
        t.pave(a, y, z1 - 0.3, b, y + 6.5, z1); t.pave(a, y, z0, a + 0.3, y + 6.5, z1); t.pave(b - 0.3, y, z0, b, y + 6.5, z1); t.pave(a, y + 5, z0, b, y + 6.8, z0 + 0.4); t.pave(a, y + 6.4, z0, b, y + 6.7, z1);
        for (const k of [a + 0.3, x - 5.6, x + 5.2, b - 0.7]) t.pave(k, y, z0, k + 0.4, y + 5, z0 + 0.4);
        g.add(t.mesh(crepi, true));
        const u = new Tas(); for (let i = 0; i < 5; i++) u.pave(a + 2 + i * 6, y, z1 - 1.3, a + 5 + i * 6, y + 1, z1 - 0.4); for (let i = 0; i < 9; i++) u.pave(a + 1.2 + i * 3.4, y + 2.4 + (i % 3) * 0.3, z1 - 0.5, a + 2.6 + i * 3.4, y + 2.6 + (i % 3) * 0.3, z1 - 0.35); g.add(u.mesh(sombre));
        const pneus = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.9 }); for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.12, 10, 24).rotateX(Math.PI / 2), pneus); o.position.set(b - 1.6 - Math.floor(i / 5) * 0.9, y + 0.14 + (i % 5) * 0.24, z0 + 3); g.add(o); }
        const sol = new THREE.Mesh(new THREE.PlaneGeometry(31.4, 15.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: photo('concrete_wall_008', 'diff', 6), color: '#8a8c8e', roughness: 0.35 })); sol.position.set(x, y + 0.04, z + 13); g.add(sol);
        const tubes = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#e2f0ff', emissiveIntensity: 4 }), v = new Tas(); for (const k of [-10, 0, 10]) for (const q of [10, 16]) v.pave(x + k - 2, y + 5.9, z + q - 0.08, x + k + 2, y + 6, z + q + 0.08); g.add(v.mesh(tubes));
        const e = neon('GARAGE LÉO', '#7fd0ff', 12, 1.5); e.position.set(x, y + 5.9, z0 - 0.02); e.rotation.y = Math.PI; g.add(e);
        murs.push({ x0: a, z0: z1 - 0.3, x1: b, z1 }, { x0: a, z0, x1: a + 0.3, z1 }, { x0: b - 0.3, z0, x1: b, z1 });
    }
    let faisceau;
    { // Phare
        const { x, z } = LIEUX.phare, y = hauteur(x, z) - 0.6, tour = new THREE.Group(); tour.position.set(x + 9, y, z + 6); g.add(tour);
        const raye = toile(8, 256, (c) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#a8352c' : '#dcd7ca'; c.fillRect(0, i * 43, 8, 43); } });
        const P = (geo, m, h) => { const o = new THREE.Mesh(geo, m); o.position.y = h; o.castShadow = true; tour.add(o); return o; };
        P(new THREE.CylinderGeometry(2.5, 4, 24, 36), new THREE.MeshStandardMaterial({ map: raye, roughness: 0.6 }), 12); P(new THREE.CylinderGeometry(3.5, 3.3, 0.5, 36), sombre, 24.2); P(new THREE.TorusGeometry(3.4, 0.05, 6, 40).rotateX(Math.PI / 2), metal, 25.4);
        P(new THREE.CylinderGeometry(1.7, 1.7, 2.8, 24), new THREE.MeshStandardMaterial({ color: '#ffe9b0', emissive: '#ffdf9a', emissiveIntensity: 3, roughness: 0.1 }), 25.9); P(new THREE.ConeGeometry(2.4, 1.8, 30), new THREE.MeshStandardMaterial({ color: '#7a211b', roughness: 0.5 }), 28.2);
        const cone = toile(8, 256, (c) => { const d = c.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, '#fff'); d.addColorStop(1, '#000'); c.fillStyle = d; c.fillRect(0, 0, 8, 256); });
        const rayon = new THREE.MeshBasicMaterial({ map: cone, color: '#ffe6ad', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
        faisceau = new THREE.Group(); faisceau.position.y = 26; tour.add(faisceau);
        for (const s of [0, Math.PI]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(1, 17, 170, 24, 1, true).translate(0, -85, 0).rotateX(-Math.PI / 2 - 0.03), rayon); o.rotation.y = s; faisceau.add(o); }
        faisceau.userData.rayon = rayon; murs.push({ x0: x + 5.4, z0: z + 2.4, x1: x + 12.6, z1: z + 9.6 });
    }
    { // Drive-in abandonné : grand écran blanc dans la clairière
        const { x, z } = LIEUX.cinema, y = hauteur(x, z - 36), t = new Tas(); t.pave(x - 13, y + 4, z - 52, x + 13, y + 17, z - 51.4); for (const k of [-11, -4, 4, 11]) t.pave(x + k - 0.3, y - 2, z - 52.6, x + k + 0.3, y + 16, z - 52); g.add(t.mesh(crepi, true));
        const image = toile(1024, 512, (c) => { c.fillStyle = '#17150f'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#cdbf98'; c.textAlign = 'center'; c.font = 'bold 82px Georgia, serif'; c.fillText('LA COURSE DE MINUIT', 512, 170); c.font = '54px Georgia, serif'; c.fillText('13 octobre 1987', 512, 260); c.font = 'italic 46px Georgia, serif'; c.fillText('N° 13 : Victor Morane, pilote', 512, 360); c.font = 'italic 26px Georgia, serif'; c.fillText('(et une passagère)', 512, 410); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.4})`; c.fillRect(Math.random() * 1024, Math.random() * 512, 2, Math.random() * 60); } });
        const ecran = new THREE.Mesh(new THREE.PlaneGeometry(25, 12.5), new THREE.MeshStandardMaterial({ color: '#8c8a82', emissive: '#fff', emissiveMap: image, emissiveIntensity: 0 })); ecran.position.set(x, y + 10.5, z - 51.3); g.add(ecran); g.userData.ecran = ecran.material;
        const p = new Tas(); for (let i = 0; i < 12; i++) { const a = x - 15 + (i % 6) * 6, b = z - 22 + Math.floor(i / 6) * 9, k = hauteur(a, b); p.pave(a - 0.05, k - 0.3, b - 0.05, a + 0.05, k + 1.2, b + 0.05); p.pave(a - 0.18, k + 1, b - 0.1, a + 0.18, k + 1.3, b + 0.1); } g.add(p.mesh(metal, true));
    }
    { // Belvédère : muret et longue-vue
        const { x, z } = LIEUX.belvedere, r = ROUTES[0].pts.reduce((m, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(m.x - x, m.z - z) ? p : m)); g.userData.belvedere = r;
    }
    g.userData.faisceau = faisceau;
    return g;
}
export { ambiance };
