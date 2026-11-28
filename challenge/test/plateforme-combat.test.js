// challenge/test/plateforme-combat.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    creerCombats, ouvrirCombat, repondreCombat, pointsParcours, resultatParcours, POINTS_PIECE, POINTS_DRAPEAU,
} from '../js/plateforme/combat.js';

const q = (id, niveau) => ({ cle: id, niveau, consigne: id,
    choix: [{ texte: 'a', juste: false }, { texte: 'b', juste: true }, { texte: 'c', juste: false }, { texte: 'd', juste: false }] });
const reserve = () => ({ 1: [q('a1', 1), q('a2', 1)], 2: [q('b1', 2)], 3: [q('c1', 3), q('c2', 3)] });

// Faux monde : seuls les champs que le combat lit ou que eliminerMonstre/perdreVie écrivent.
function monde(vies = 3) {
    return { mode: 'combat', combat: 0, vies, pieces: 0, gagne: false, monstres: [{ vivant: true }],
        joueur: { x: 0, y: 0, vx: 0, vy: 0, auSol: true }, sur: { x: 0, y: 0 } };
}

test('bonne réponse → monstre éliminé, points', () => {
    const c = creerCombats(reserve());
    const m = monde();
    assert.equal(ouvrirCombat(c, 1).cle, 'a1');
    const r = repondreCombat(c, m, 1, 1000);
    assert.equal(r.juste, true);
    assert.ok(r.points >= 10);
    assert.equal(m.mode, 'jeu');
    assert.equal(m.monstres[0].vivant, false);
    assert.equal(c.bonnes, 1);
});

test('mauvaise réponse → vie en moins et nouvelle question', () => {
    const c = creerCombats(reserve());
    const m = monde();
    ouvrirCombat(c, 1);
    const r = repondreCombat(c, m, 0, 1000);
    assert.equal(r.juste, false);
    assert.equal(r.bonneIndex, 1);
    assert.equal(m.vies, 2);
    assert.equal(m.mode, 'combat');
    assert.equal(c.question.cle, 'a2');
});

test('mauvaise réponse sur la dernière vie → fini sans nouvelle question', () => {
    const c = creerCombats(reserve());
    const m = monde(1);
    ouvrirCombat(c, 1);
    repondreCombat(c, m, 0, 1000);
    assert.equal(m.mode, 'fini');
    assert.equal(c.question, null);
    assert.equal(repondreCombat(c, m, 1, 1000), null);
});

test('pile vide → niveau voisin', () => {
    const c = creerCombats(reserve());
    assert.equal(ouvrirCombat(c, 2).cle, 'b1');
    assert.equal(ouvrirCombat(c, 2).cle, 'a1');
});

test('points finaux avec pièces et drapeau', () => {
    const c = creerCombats(reserve());
    const m = monde();
    ouvrirCombat(c, 3);
    const r = repondreCombat(c, m, 1, 1000);
    m.pieces = 7;
    m.gagne = true;
    assert.equal(pointsParcours(c, m), r.points + 7 * POINTS_PIECE + POINTS_DRAPEAU);
    assert.deepEqual(resultatParcours(c, m), { bonnes: 1, repondues: 1, points: pointsParcours(c, m) });
});
