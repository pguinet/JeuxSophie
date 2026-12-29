import test from 'node:test';
import assert from 'node:assert/strict';
import { Carte, DIRS, versMonde } from '../js/carte.js';
import { Chasseur } from '../js/chasseur.js';
import { CHAPITRES } from '../js/chapitres.js';
import { effacer, charger, nettoyerPrenom } from '../js/save.js';

for (const ch of CHAPITRES) {
    const carte = new Carte(ch.plan);
    test(`${ch.titre} : plan valide et tout est accessible`, () => {
        assert.ok(ch.plan.every((l) => l.length === carte.largeur && '#ed'.includes(l[0]) && l.at(-1) === '#'));
        const departs = [ch.depart, ...ch.taches.flatMap((t) => (t.apres ?? []).filter((e) => e[0] === 'teleporter').map((e) => e.slice(1)))];
        const zones = departs.map(([c, l]) => { assert.ok(carte.libre(c, l)); return carte.explorer({ c, l }); });
        const joignable = (c, l) => [{ c, l }, ...carte.voisines(c, l)].some((k) => zones.some((z) => z.trouver(k)));
        for (const [id, [c, l]] of Object.entries(ch.objets)) assert.ok(joignable(c, l), id);
        for (const [c, l] of ch.cachettes ?? []) assert.ok(ch.plan[l][c] === 'w' && joignable(c, l), `cachette ${c},${l}`);
        for (const id of Object.keys(ch.ramassables ?? {})) assert.ok(carte.libre(...ch.objets[id]), id);
        for (const { c, l, s } of carte.cases()) if (s === '.') assert.ok(zones.some((z) => z.trouver({ c, l })), `case isolée ${c},${l}`);
    });
    test(`${ch.titre} : tâches cohérentes`, () => {
        for (const t of ch.taches) {
            for (const id of t.cibles) assert.ok(ch.objets[id], id);
            for (const k of Object.values(t.liberer ?? {})) assert.ok(ch.collegues.some((x) => x.id === k), k);
            if (t.reprise) assert.ok(carte.libre(t.reprise[0], t.reprise[1]));
            for (const [nom, a, b, c, d] of [...(t.avant ?? []), ...(t.avantDire ?? []), ...(t.apres ?? [])]) {
                if (nom === 'silhouette' || nom === 'chasse') assert.ok(carte.libre(a, b), `${nom} ${a},${b}`);
                if (nom === 'disparait' || nom === 'apparait') assert.ok(ch.collegues.some((k) => k.id === a), a);
                if (nom === 'ecrire') assert.ok(carte.libre(b, c) && ch.plan[c + DIRS[d][1]][b + DIRS[d][0]] === '#', `mur ${a}`);
            }
        }
        for (const k of ch.collegues ?? []) if (!k.decale) assert.ok(carte.libre(...(k.pos ?? ch.objets[k.id])), k.id);
        for (const [c, l, d] of ch.cadres ?? []) assert.ok(carte.libre(c, l) && ch.plan[l + DIRS[d][1]][c + DIRS[d][0]] === '#', `cadre ${c},${l}`);
        assert.ok((ch.chasseur?.chasse ?? 0) < 3.8, 'on court plus vite que lui');
    });
}
test('aucun bureau ne bloque le passage direct vers la photocopieuse', () => {
    const bureaux = new Carte(CHAPITRES[0].plan);
    assert.ok(bureaux.chemin({ c: 13, l: 4 }, { c: 18, l: 5 }).length <= 8);
});
const carte = new Carte(CHAPITRES[3].plan);
const simuler = (ch, j, s) => {
    const evs = [];
    for (let t = 0; t < s; t += 0.05) { const e = ch.update(0.05, j); if (e) evs.push(e); if (e === 'attrape') break; }
    return evs;
};
const joueur = (c, l, cache = false) => ({ ...versMonde(c, l), cache, court: false });
const creer = (c, l) => { const h = new Chasseur(carte); h.placer(c, l, 0); return h; };
test('il repère puis attrape', () => assert.deepEqual(simuler(creer(2, 6), joueur(6, 6), 30), ['repere', 'attrape']));
test('jamais attrapée dans une cachette', () => assert.deepEqual(simuler(creer(5, 6), joueur(6, 6, true), 90), []));
test('se cacher à temps marche, trop tard non', () => {
    const a = creer(2, 6), ja = joueur(6, 6); simuler(a, ja, 0.1); ja.cache = true;
    assert.deepEqual(simuler(a, ja, 20), ['perdu']);
    const b = creer(5, 6), jb = joueur(6, 6); simuler(b, jb, 0.1); jb.cache = true;
    assert.deepEqual(simuler(b, jb, 5), ['attrape']);
});
test('il reste une lettre au prénom, et la sauvegarde abîmée est tolérée', () => {
    assert.equal(effacer('Sophie', 2), 'Soph▒▒');
    assert.equal(effacer('Léa', 9), 'L▒▒');
    assert.equal(nettoyerPrenom('  Sophie  '), 'Sophie');
    assert.deepEqual(charger({ getItem: () => '{oups' }), { prenom: '', chapitre: 0 });
    assert.equal(charger({ getItem: () => '{"chapitre":99}' }).chapitre, 3);
});
test('une apparition est toujours placée là où on peut la voir', () => {
    for (const ch of CHAPITRES) {
        const k = new Carte(ch.plan), j = versMonde(ch.depart[0], ch.depart[1]);
        for (const yaw of [0, 1.6, 3.1, 4.7]) {
            const p = k.placeVisible(j, yaw);
            assert.ok(p && k.voit(j, p) && Math.hypot(p.x - j.x, p.z - j.z) >= 4.6, ch.titre);
        }
    }
});
test('on ne voit pas à travers un mur, et une porte est reconnue', () => {
    const k = new Carte(CHAPITRES[0].plan);
    assert.equal(k.voit(versMonde(2, 2), versMonde(8, 2)), false);
    assert.equal(k.porte({ c: 2, l: 7 }), true);
    assert.equal(k.porte({ c: 7, l: 4 }), false);
});
