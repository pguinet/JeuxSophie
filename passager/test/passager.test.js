import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { ROUTES, CIRCUITS, LIEUX, TUNNEL, PAS, sol, hauteur, naturel, routeProche, itineraire, prochainVirage, dansTunnel } from '../js/geo.js';
import { MODELES } from '../js/catalogue.js';
import { Conduite, Rival, Poursuite, Obstacles } from '../js/conduite.js';
import { NUITS, CASSETTES } from '../js/histoire.js';
import { charger, partieNeuve, payer, acheterVoiture, ameliorer, gain, nettoyerPrenom, PRIX } from '../js/save.js';

test('les routes sont praticables : pas réguliers, pentes douces, hors de l’eau', () => {
    for (const r of ROUTES) r.pts.forEach((p, i) => {
        const q = r.pts[i + 1]; if (q) assert.ok(Math.abs(Math.hypot(q.x - p.x, q.z - p.z) - PAS) < 1, `${r.nom} ${i}`);
        assert.ok(Math.abs(p.pente) < 0.16 && p.h > 2, `${r.nom} ${i} pente ${p.pente}`);
    });
});
test('le terrain ne dépasse jamais sur la chaussée', () => {
    for (const r of ROUTES) r.pts.forEach((p, i) => { if (dansTunnel(r, i)) return; for (const d of [-1, 0, 1]) { const x = p.x - p.tz * d * r.l, z = p.z + p.tx * d * r.l; assert.ok(hauteur(x, z) < sol(x, z).h + 0.35, `${r.nom} ${i}`); } });
});
test('la montagne passe bien au-dessus du tunnel', () => { for (let i = TUNNEL.a + 2; i < TUNNEL.b - 2; i++) { const p = ROUTES[0].pts[i]; assert.ok(naturel(p.x, p.z) > p.h + 8); } });
test('le GPS relie tous les lieux, sans saut', () => {
    const lieux = Object.values(LIEUX);
    for (const a of lieux) for (const b of lieux) if (a !== b) { const c = itineraire(a.x, a.z, b.x, b.z); assert.ok(c.length > 1, `${a.nom} -> ${b.nom}`); for (let i = 1; i < c.length; i++) assert.ok(Math.hypot(c[i].x - c[i - 1].x, c[i].z - c[i - 1].z) < 8); }
});
test('les circuits suivent les routes', () => { for (const c of Object.values(CIRCUITS)) for (const p of c.pts) { const r = routeProche(p.x, p.z); assert.ok(r && r.d < r.route.l + 4, `${c.nom} ${p.x.toFixed()},${p.z.toFixed()}`); } });

const rouler = (c, s, cmd, o) => { for (let t = 0; t < s; t += 1 / 60) c.update(1 / 60, cmd, o); };
test('chaque voiture plus chère va plus vite, et tourne du bon côté', () => {
    let avant = 0;
    for (const id of ['puce', 'mistral', 'cobalt', 'eclipse']) { const c = new Conduite(MODELES[id]); c.placer(-200, 433, Math.PI / 2); rouler(c, 5, { gaz: 1 }); assert.ok(c.v > avant && c.x > -150); avant = c.v; const z = c.z; rouler(c, 0.8, { gaz: 1, dir: 1 }); assert.ok(c.z > z + 1, 'à droite, vers le sud'); }
});
test('une voiture arrêtée le reste, et recule', () => { const c = new Conduite(MODELES.puce); c.placer(0, 430, 0); rouler(c, 2, {}); assert.equal(c.v, 0); rouler(c, 2, { frein: 1 }); assert.ok(c.v < -2 && c.v > -11); });
test('on ne traverse ni mur, ni arbre, ni glissière', () => {
    const o = new Obstacles([{ x: -120, z: 433, r: 0.5 }], [{ x0: -100, z0: 420, x1: -90, z1: 445 }]), c = new Conduite(MODELES.eclipse);
    c.placer(-200, 433, Math.PI / 2); rouler(c, 6, { gaz: 1 }, o); assert.ok(c.x < -101);
    const p = ROUTES[0].pts[200]; c.placer(p.x, p.z, Math.atan2(p.tx, p.tz) - 0.6); rouler(c, 3, { gaz: 1 }); const r = routeProche(c.x, c.z); assert.ok(Math.abs(r.lat) < r.route.l + 0.6, `écart ${r?.lat}`);
});
test('un adversaire boucle son tour et ralentit dans les virages', () => { for (const c of Object.values(CIRCUITS)) { const r = new Rival(c, 0, 0, { max: 40 }); let t = 0, mini = 99; while (r.s < c.longueur && t < 300) { r.update(1 / 30); t += 1 / 30; if (t > 5) mini = Math.min(mini, r.v); assert.ok(Number.isFinite(r.x)); } assert.ok(t < 200 && mini < 40); } });
test('la voiture noire suit la trace, rattrape si on traîne, lâche si on fonce', () => {
    const jouer = (v) => { const p = new Poursuite(); let x = 0; for (; x < 80; x += 1) p.noter(x, 0, 0, 0); p.lancer(45); for (let t = 0; t < 40; t += 0.05) { x += v * 0.05; p.noter(x, 0, 0, 0); if (p.update(0.05, v, 25) === 'attrape') return 'attrape'; } return p.retard; };
    assert.equal(jouer(10), 'attrape'); assert.ok(jouer(34) > 100);
});
test('l’histoire : lieux connus, voix enregistrées, une seule action par étape', () => {
    for (const n of NUITS) { assert.ok(routeProche(n.depart[0], n.depart[1]).d < 7, n.titre); for (const e of n.etapes) {
        assert.ok(['aller', 'course', 'ramasser', 'fuir', 'tunnel', 'question'].filter((k) => e[k]).length <= 1); if (e.aller || e.fuir) assert.ok(LIEUX[e.aller ?? e.fuir]); if (e.course) assert.ok(CIRCUITS[e.course]);
        if (e.aller || e.fuir || e.course || e.ramasser || e.tunnel) assert.ok(e.but);
        for (const [, , v] of [...(e.dire ?? []), ...(e.chacune ?? []).flat()]) if (v) assert.ok(existsSync(new URL(`../audio/${v}.ogg`, import.meta.url)), v);
        if (e.ramasser) assert.equal(e.ramasser.length, e.chacune.length);
    } }
    for (const c of CASSETTES) assert.ok(routeProche(c.x, c.z).d < 5);
});
test('acheter ne rend jamais les pièces négatives, et une sauvegarde abîmée est tolérée', () => {
    const e = partieNeuve(); assert.equal(payer(e, 1), false); assert.equal(acheterVoiture(e, 'mistral'), false); e.pieces = 1000; assert.ok(acheterVoiture(e, 'mistral')); assert.equal(e.pieces, 100); assert.equal(e.actuelle, 'mistral'); assert.equal(acheterVoiture(e, 'mistral'), false);
    e.pieces = 1e6; for (let i = 0; i < 3; i++) assert.ok(ameliorer(e, 'moteur')); assert.equal(ameliorer(e, 'moteur'), false); assert.equal(PRIX.moteur.length, 3); assert.equal(payer(e, NaN), false);
    assert.equal(charger({ getItem: () => '{oups' }).pieces, 0); assert.equal(charger({ getItem: () => '{"pieces":-5,"nuit":99,"actuelle":"x","voitures":{"zz":{}}}' }).actuelle, 'puce'); assert.equal(nettoyerPrenom('  Sophie  '), 'Sophie'); assert.ok(gain('boucle', 1) > gain('boucle', 2));
});
test('aucun fichier image inutilisé', () => { const code = ['main', 'paysage', 'ville', 'matieres'].map((f) => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join(''); for (const f of readdirSync(new URL('../assets/matieres/', import.meta.url))) assert.ok(code.includes(`'${f.replace(/_(diff|nor_gl)\.webp$/, '')}'`), f); for (const f of readdirSync(new URL('../assets/objets/', import.meta.url))) assert.ok(code.includes(f.replace('.glb', '')), f); });
test('les flèches de virage annoncent le bon côté, à la bonne distance', () => {
    const pts = CIRCUITS.centre.pts, v = prochainVirage(pts, pts.findIndex((p) => p.x > 100 && Math.abs(p.z - 430) < 1), 40);
    assert.equal(v.sens, 1); assert.ok(v.dist > 60 && v.dist < 120 && v.force === 3 && v.vitesse < 25, JSON.stringify(v)); // l'avenue, puis à droite vers le port
    for (const c of Object.values(CIRCUITS)) { let n = 0; for (let i = 0; i < c.pts.length; i += 10) { const q = prochainVirage(c.pts, i); if (q) { n++; assert.ok(Math.abs(q.sens) === 1 && q.vitesse > 4); } } assert.ok(n > 3, c.nom); }
});
