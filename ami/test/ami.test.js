import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, LARGEUR, DEPART, FEUILLE_FIN, DESSINS, DIRS, casesLibres, chemin, collision, libre, versMonde } from '../js/carte.js';
import { Ombre, NIVEAUX } from '../js/ombre.js';
import { PAGES } from '../js/histoire.js';

test('plan rectangulaire et fermé, toutes les cases accessibles', () => {
    assert.ok(PLAN.every((l) => l.length === LARGEUR && l[0] === '#' && l.at(-1) === '#'));
    for (const k of casesLibres()) assert.ok(chemin(DEPART, k), JSON.stringify(k));
});
test('pages et feuille de fin sur le sol, dessins sur un mur', () => {
    for (const p of [...PAGES, FEUILLE_FIN]) assert.ok(libre(p.c, p.l));
    for (const d of DESSINS) {
        const [dc, dl] = DIRS[d.dir];
        assert.ok(libre(d.c, d.l) && PLAN[d.l + dl][d.c + dc] === '#', JSON.stringify(d));
    }
});
test('la collision empêche de traverser un mur', () => {
    const p = versMonde({ c: 1, l: 6 });
    assert.ok(collision(p.x - 0.7, p.z, 0.35).x >= p.x - 0.8 + 0.349);
});
const joueur = (k, plus = {}) => ({ ...versMonde(k), cache: false, court: false, ...plus });
const simuler = (o, j, pages, s) => {
    const evs = [];
    for (let t = 0; t < s; t += 0.05) { const e = o.update(0.05, j, pages); if (e) evs.push(e); if (e === 'attrape') break; }
    return evs;
};
test('sans page trouvée, il ne chasse jamais', () => {
    assert.deepEqual(simuler(new Ombre({ c: 4, l: 6 }), joueur({ c: 5, l: 6 }), 0, 60), []);
});
test('il repère puis attrape un joueur visible', () => {
    assert.deepEqual(simuler(new Ombre({ c: 2, l: 6 }), joueur({ c: 5, l: 6 }), 1, 30), ['repere', 'attrape']);
});
test('caché, on n’est jamais attrapé, même s’il passe tout près', () => {
    assert.deepEqual(simuler(new Ombre({ c: 4, l: 6 }), joueur({ c: 5, l: 6 }, { cache: true }), 5, 120), []);
});
test('se cacher à temps pendant une poursuite le fait renoncer', () => {
    const o = new Ombre({ c: 1, l: 6 }), j = joueur({ c: 5, l: 6 });
    assert.deepEqual(simuler(o, j, 1, 0.2), ['repere']);
    j.cache = true;
    assert.deepEqual(simuler(o, j, 1, 20), ['perdu']);
});
test('se cacher trop tard ne sauve pas', () => {
    const o = new Ombre({ c: 4, l: 6 }), j = joueur({ c: 5, l: 6 });
    simuler(o, j, 1, 0.1);
    j.cache = true;
    assert.deepEqual(simuler(o, j, 1, 5), ['attrape']);
});
test('courir permet toujours de lui échapper (course 3,7 m/s)', () => {
    assert.ok(NIVEAUX.every((n) => n.chasse < 3.7));
});
test('eloigner le place loin', () => {
    const j = joueur(DEPART), o = new Ombre({ c: 4, l: 3 });
    o.eloigner(j);
    assert.ok(Math.hypot(o.x - j.x, o.z - j.z) > 12);
});
