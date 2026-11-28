// challenge/test/plateforme-entrees.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerEntrees, toucheBas, toucheHaut, lire, vider, appuyer, largeurVue } from '../js/plateforme/entrees.js';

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

test('boutons tactiles : appuyer puis relâcher, action inconnue ignorée', () => {
    const e = creerEntrees();
    appuyer(e, 'gauche', true);
    appuyer(e, 'saut', true);
    assert.deepEqual(lire(e), { gauche: true, droite: false, saut: true });
    appuyer(e, 'gauche', false);
    appuyer(e, 'voler', true);
    assert.deepEqual(lire(e), { gauche: false, droite: false, saut: true });
});

test('largeurVue : moins de tuiles sur un écran en hauteur', () => {
    assert.equal(largeurVue(1000, 700), 20);
    assert.equal(largeurVue(360, 740), 11);
    assert.ok(largeurVue(600, 700) >= 11 && largeurVue(600, 700) <= 20);
});
