// challenge/test/plateforme-entrees.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerEntrees, toucheBas, toucheHaut, lire, vider } from '../js/plateforme/entrees.js';

test('flèches et espace', () => {
    const e = creerEntrees();
    assert.equal(toucheBas(e, 'ArrowRight'), true);
    assert.equal(toucheBas(e, ' '), true);
    assert.deepEqual(lire(e), { gauche: false, droite: true, saut: true });
    toucheHaut(e, ' ');
    assert.deepEqual(lire(e), { gauche: false, droite: true, saut: false });
    assert.equal(toucheBas(e, 'a'), false);
});

test('vider : plus rien d\'enfoncé, et une touche relâchée plus tard ne casse rien', () => {
    const e = creerEntrees();
    toucheBas(e, 'ArrowLeft');
    toucheBas(e, 'ArrowUp');
    vider(e);
    assert.deepEqual(lire(e), { gauche: false, droite: false, saut: false });
    toucheHaut(e, 'ArrowLeft');
    assert.deepEqual(lire(e), { gauche: false, droite: false, saut: false });
});
