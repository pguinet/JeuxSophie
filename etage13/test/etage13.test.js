import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
        for (const [genre, c, l, d] of ch.deco) {
            assert.ok(!'#edDM'.includes(ch.plan[l][c]) && ch.plan[l + DIRS[d][1]][c + DIRS[d][0]] === '#', `${genre} ${c},${l} : pas de mur`);
            assert.ok(genre === 'radiateur' || !(ch.theme.fenetres && l === 1 && d === 'N' && c % 2 && carte.libre(c, l)), `${genre} ${c},${l} : sur une fenêtre`);
        }
        for (const id of [ch.theme.murPhoto, ch.theme.solPhoto, ch.theme.basPhoto].filter(Boolean)) for (const g of ['diff', 'nor_gl', 'arm']) assert.ok(existsSync(new URL(`../assets/matieres/${id}_${g}.webp`, import.meta.url)), id);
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
test('chaque objet 3D utilisé existe, et aucun ne traîne pour rien', () => {
    const lire = (f) => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8');
    const liste = [.../MODELES = \[([^\]]*)\]/.exec(lire('modeles'))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
    assert.deepEqual(readdirSync(new URL('../assets/objets/', import.meta.url)).map((f) => f.replace('.glb', '')).sort(), liste);
    const code = lire('mobilier') + lire('decor');
    for (const id of liste) assert.ok(code.includes(`'${id}'`), `${id} n'est posé nulle part`);
});
test('les meubles contre les murs arrêtent la joueuse sans boucher le passage', () => {
    for (const ch of CHAPITRES) {
        const k = new Carte(ch.plan);
        k.encombrer(ch.deco);
        assert.ok(k.obstacles.length > 0, ch.titre);
        // À pied, par petits pas, on atteint toujours toutes les cases libres (jusqu'à portée de main).
        const pas = 0.2, cle = (i, j) => i * 1000 + j;
        for (const [c, l] of [ch.depart]) {
            const m = versMonde(c, l), file = [[Math.round(m.x / pas), Math.round(m.z / pas)]], vu = new Set(file.map(([i, j]) => cle(i, j)));
            for (const [i, j] of file) for (const [a, b] of Object.values(DIRS)) {
                const x = (i + a) * pas, z = (j + b) * pas, q = k.collision(x, z, 0.35);
                if (Math.hypot(q.x - x, q.z - z) < 0.06 && !vu.has(cle(i + a, j + b))) { vu.add(cle(i + a, j + b)); file.push([i + a, j + b]); }
            }
            for (const { c: x, l: y } of k.explorer({ c, l }).cases) {
                const p = versMonde(x, y);
                assert.ok(file.some(([i, j]) => Math.hypot(i * pas - p.x, j * pas - p.z) < 0.8), `${ch.titre} : case ${x},${y} bouchée`);
            }
        }
    }
});
