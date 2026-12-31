import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAPITRES } from '../js/chapitres.js';
import { DEPART, ENERGIE_MAX, GORGEES, OBJETS, Sac, Tasse, sacInitial } from '../js/sac.js';

test('le sac compte, range et retire les objets', () => {
    const s = new Sac(['lampe']);
    s.ajouter('fusible'); s.ajouter('fusible');
    assert.equal(s.nombre('fusible'), 2);
    assert.deepEqual(s.liste(), ['lampe', 'fusible']);
    assert.equal(s.retirer('fusible'), true);
    assert.equal(s.nombre('fusible'), 0);
    assert.throws(() => s.ajouter('épée'));
});
test('le sac de chaque chapitre contient ce que l’histoire a déjà donné', () => {
    assert.deepEqual(sacInitial(CHAPITRES, 0).liste(), DEPART);
    assert.deepEqual(sacInitial(CHAPITRES, 1).liste(), [...DEPART, 'photo', 'dossier']);
    const s = sacInitial(CHAPITRES, 3);
    assert.ok(s.nombre('lettre') && s.nombre('ticket') && s.nombre('cle') && s.nombre('badgeCamille'));
    assert.equal(s.nombre('fusible'), 0, 'les fusibles sont restés dans le tableau');
    assert.equal(s.nombre('cafe'), 0, 'le café ne passe pas d’un chapitre à l’autre');
});
test('une tasse se boit en trois gorgées et l’énergie est plafonnée', () => {
    const t = new Tasse();
    let e = 0;
    for (let i = 0; i < GORGEES; i++) { assert.equal(t.vide, false); e = t.boire(e); }
    assert.ok(t.vide && t.niveau === 0);
    assert.equal(e, ENERGIE_MAX);
    assert.equal(t.boire(5), 5, 'une tasse vide ne donne rien');
});
test('objets donnés, cafés et modèles 3D existent tous', () => {
    const code = readFileSync(new URL('../js/objets.js', import.meta.url), 'utf8');
    for (const id of Object.keys(OBJETS)) assert.match(code, new RegExp(`^ {4}${id}(\\(|:)`, 'm'), `${id} sans modèle`);
    for (const ch of CHAPITRES) {
        assert.ok(ch.cafes.length && ch.verbeCafe && ch.fondTasse, ch.titre);
        for (const [c, l] of ch.cafes) assert.ok('kijt'.includes(ch.plan[l][c]), `${ch.titre} : pas de café en ${c},${l}`);
        for (const t of ch.taches) {
            for (const [cible, id] of Object.entries(t.donne ?? {})) assert.ok(t.cibles.includes(cible) && OBJETS[id], `${cible} → ${id}`);
            if (t.retire) assert.ok(OBJETS[t.retire]);
        }
    }
});
