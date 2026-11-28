// challenge/test/plateforme-moteur.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerMonde, pas, eliminerMonstre, perdreVie, rangMonstre,
    TUILE, GRAVITE, VITESSE, VITESSE_SAUT, HAUTEUR_SAUT, LARGEUR_JOUEUR, HAUTEUR_JOUEUR,
    HAUTEUR_MONSTRE, DT_MAX } from '../js/plateforme/moteur.js';
import { NIVEAU_1 } from '../js/plateforme/niveau.js';

const RIEN = { gauche: false, droite: false, saut: false };
const DROITE = { gauche: false, droite: true, saut: false };
const SAUT = { gauche: false, droite: false, saut: true };

// Petit niveau de test : sol de 0 à 30 (haut du sol en y = 10), un trou de 30 à 32,
// puis un sol jusqu'à 60. Chaque test ajoute ce dont il a besoin.
function niveauTest(extra = {}) {
    return {
        largeur: 60, hauteur: 12,
        blocs: [{ x: 0, y: 10, l: 30, h: 2 }, { x: 32, y: 10, l: 28, h: 2 }, ...(extra.blocs ?? [])],
        trous: [{ x: 30, l: 2 }],
        pieces: extra.pieces ?? [],
        monstres: extra.monstres ?? [],
        depart: extra.depart ?? { x: 2, y: 5 },
        drapeau: extra.drapeau ?? { x: 58 },
    };
}

function simuler(monde, entrees, duree, dt = 1 / 60) {
    for (let t = 0; t < duree; t += dt) pas(monde, entrees, dt);
}

test('constantes exportées cohérentes', () => {
    assert.equal(TUILE, 48);
    assert.equal(DT_MAX, 1 / 30);
    assert.ok(Math.abs(HAUTEUR_SAUT - 3) < 0.01);
    assert.ok(Math.abs(VITESSE_SAUT ** 2 / (2 * GRAVITE) - HAUTEUR_SAUT) < 1e-9);
    assert.ok(VITESSE > 0 && LARGEUR_JOUEUR > 0 && HAUTEUR_JOUEUR > 0 && HAUTEUR_MONSTRE > 0);
});

test('tombe puis se pose sur le sol', () => {
    const m = creerMonde(niveauTest(), { vies: 3 });
    assert.equal(m.mode, 'jeu');
    assert.equal(m.vies, 3);
    simuler(m, RIEN, 2);
    assert.equal(m.joueur.auSol, true);
    assert.equal(m.joueur.y, 10 - HAUTEUR_JOUEUR);
    assert.equal(m.joueur.x, 2);
});

test('ne traverse pas un mur, même avec un dt énorme', () => {
    const mur = { x: 8, y: 6, l: 1, h: 4 };
    const m = creerMonde(niveauTest({ blocs: [mur] }), { vies: 3 });
    simuler(m, RIEN, 1);
    pas(m, DROITE, 5);
    assert.ok(m.joueur.x + LARGEUR_JOUEUR <= mur.x);
    for (let i = 0; i < 300; i++) pas(m, DROITE, 5);
    assert.ok(m.joueur.x + LARGEUR_JOUEUR <= mur.x);
    assert.equal(m.joueur.y, 10 - HAUTEUR_JOUEUR);
    // Et vers la gauche contre un mur, de l'autre côté.
    const m2 = creerMonde(niveauTest({ blocs: [mur], depart: { x: 12, y: 8.5 } }), { vies: 3 });
    for (let i = 0; i < 300; i++) pas(m2, { gauche: true, droite: false, saut: false }, 5);
    assert.ok(m2.joueur.x >= mur.x + mur.l);
});

test('ne traverse pas un bloc par le dessous ni par le dessus', () => {
    const plafond = { x: 0, y: 7, l: 10, h: 0.5 };
    const m = creerMonde(niveauTest({ blocs: [plafond] }), { vies: 3, }); // départ y = 5 : au-dessus
    simuler(m, RIEN, 1);
    assert.equal(m.joueur.y, plafond.y - HAUTEUR_JOUEUR, 'posé sur le plafond (par le dessus)');
    const m2 = creerMonde(niveauTest({ blocs: [plafond], depart: { x: 2, y: 8.5 } }), { vies: 3 });
    for (let i = 0; i < 100; i++) {
        pas(m2, SAUT, 5);
        assert.ok(m2.joueur.y >= plafond.y + plafond.h, 'la tête reste sous le plafond');
    }
});

test('saute seulement depuis le sol', () => {
    const m = creerMonde(niveauTest(), { vies: 3 });
    pas(m, SAUT, 1 / 60); // en l'air au départ : pas de saut
    assert.ok(m.joueur.vy > 0);
    simuler(m, RIEN, 2);
    pas(m, SAUT, 1 / 60);
    assert.ok(m.joueur.vy < 0, 'saute depuis le sol');
    assert.equal(m.joueur.auSol, false);
    const vy = m.joueur.vy;
    pas(m, SAUT, 1 / 60);
    assert.ok(m.joueur.vy > vy, 'pas de second saut en l\'air');
    // Le saut monte d'environ HAUTEUR_SAUT.
    const m2 = creerMonde(niveauTest(), { vies: 3 });
    simuler(m2, RIEN, 2);
    const y0 = m2.joueur.y;
    let yMin = y0;
    for (let i = 0; i < 60; i++) { pas(m2, i === 0 ? SAUT : RIEN, 1 / 120); yMin = Math.min(yMin, m2.joueur.y); }
    for (let i = 0; i < 120; i++) { pas(m2, RIEN, 1 / 120); yMin = Math.min(yMin, m2.joueur.y); }
    assert.ok(Math.abs(y0 - yMin - HAUTEUR_SAUT) < 0.15, `hauteur ${y0 - yMin}`);
});

test('ramasse une pièce', () => {
    const m = creerMonde(niveauTest({ pieces: [{ x: 6, y: 9 }, { x: 20, y: 4 }] }), { vies: 3 });
    assert.equal(m.pieces, 0);
    assert.equal(m.piecesRestantes.length, 2);
    simuler(m, DROITE, 1.5);
    assert.equal(m.pieces, 1);
    assert.deepEqual(m.piecesRestantes, [{ x: 20, y: 4 }]);
    simuler(m, DROITE, 0.5);
    assert.equal(m.pieces, 1, 'pas comptée deux fois');
});

test('contact avec un monstre → combat, plus rien ne bouge', () => {
    const m = creerMonde(niveauTest({ monstres: [{ x: 10, y: 10 - HAUTEUR_MONSTRE, min: 10, max: 10 }] }), { vies: 3 });
    assert.equal(m.monstres[0].vivant, true);
    simuler(m, DROITE, 3);
    assert.equal(m.mode, 'combat');
    assert.equal(m.combat, 0);
    const avant = JSON.stringify(m);
    simuler(m, DROITE, 1);
    pas(m, SAUT, 5);
    assert.equal(JSON.stringify(m), avant);
});

test('contact en lui tombant dessus aussi', () => {
    const m = creerMonde(niveauTest({ monstres: [{ x: 2, y: 10 - HAUTEUR_MONSTRE, min: 2, max: 2 }] }), { vies: 3 });
    simuler(m, RIEN, 2);
    assert.equal(m.mode, 'combat');
    assert.equal(m.combat, 0);
    assert.ok(m.joueur.y + HAUTEUR_JOUEUR <= 10 - HAUTEUR_MONSTRE + 0.5, 'touché en arrivant par le haut');
});

test('les monstres font l\'aller-retour entre min et max', () => {
    const m = creerMonde(niveauTest({ monstres: [{ x: 40, y: 8.5, min: 38, max: 42 }] }), { vies: 3 });
    let xMin = Infinity, xMax = -Infinity;
    for (let i = 0; i < 1200; i++) {
        pas(m, RIEN, 1 / 60);
        xMin = Math.min(xMin, m.monstres[0].x); xMax = Math.max(xMax, m.monstres[0].x);
    }
    assert.ok(xMin >= 38 && xMin < 38.1, `min ${xMin}`);
    assert.ok(xMax <= 42 && xMax > 41.9, `max ${xMax}`);
});

test('monstre éliminé : plus de combat avec lui', () => {
    const m = creerMonde(niveauTest({ monstres: [{ x: 10, y: 8.5, min: 8, max: 12 }] }), { vies: 3 });
    simuler(m, DROITE, 3);
    assert.equal(m.mode, 'combat');
    eliminerMonstre(m);
    assert.equal(m.mode, 'jeu');
    assert.equal(m.combat, null);
    assert.equal(m.monstres[0].vivant, false);
    // On reste sur place, on repart, on revient : plus jamais de combat avec lui.
    simuler(m, RIEN, 2);
    simuler(m, DROITE, 1);
    simuler(m, { gauche: true, droite: false, saut: false }, 2);
    simuler(m, DROITE, 2);
    assert.notEqual(m.mode, 'combat');
    eliminerMonstre(m); // hors combat : sans effet
    assert.equal(m.mode, 'jeu');
});

test('perdreVie : une vie en moins, à 0 la partie est finie', () => {
    const m = creerMonde(niveauTest(), { vies: 2 });
    perdreVie(m);
    assert.equal(m.vies, 1);
    assert.equal(m.mode, 'jeu');
    perdreVie(m);
    assert.equal(m.vies, 0);
    assert.equal(m.mode, 'fini');
    assert.equal(m.gagne, false);
    perdreVie(m);
    assert.equal(m.vies, 0);
});

test('perdreVie pendant un combat : le combat continue', () => {
    const m = creerMonde(niveauTest({ monstres: [{ x: 4, y: 8.5, min: 4, max: 4 }] }), { vies: 3 });
    simuler(m, DROITE, 2);
    assert.equal(m.mode, 'combat');
    perdreVie(m);
    assert.equal(m.mode, 'combat');
    assert.equal(m.combat, 0);
});

test('trou : une vie en moins et retour sur le dernier sol', () => {
    const m = creerMonde(niveauTest(), { vies: 3 });
    for (let i = 0; i < 1200 && m.vies === 3; i++) pas(m, DROITE, 1 / 60);
    assert.equal(m.vies, 2);
    assert.equal(m.mode, 'jeu');
    // Réapparu sur le sol de gauche (le dernier touché), pas dans le trou.
    assert.ok(m.joueur.x + LARGEUR_JOUEUR <= 30);
    assert.equal(m.joueur.y, 10 - HAUTEUR_JOUEUR);
    assert.equal(m.joueur.auSol, true);
});

test('dernière vie dans un trou → fini, perdu, pas de réapparition', () => {
    const m = creerMonde(niveauTest(), { vies: 1 });
    simuler(m, DROITE, 10);
    assert.equal(m.vies, 0);
    assert.equal(m.mode, 'fini');
    assert.equal(m.gagne, false);
    assert.ok(m.joueur.y > 12, 'reste tombé');
});

test('chute avec un dt énorme : une seule vie perdue par pas', () => {
    const m = creerMonde(niveauTest({ depart: { x: 30.5, y: 5 } }), { vies: 3 });
    pas(m, RIEN, 5);
    assert.ok(m.vies >= 2);
});

test('drapeau → gagné', () => {
    const m = creerMonde(niveauTest({ depart: { x: 40, y: 8.5 }, drapeau: { x: 45 } }), { vies: 3 });
    simuler(m, DROITE, 3);
    assert.equal(m.mode, 'fini');
    assert.equal(m.gagne, true);
});

test('NIVEAU_1 : forme du niveau', () => {
    const n = NIVEAU_1;
    assert.equal(n.monstres.length, 7);
    assert.ok(n.largeur >= 110 && n.largeur <= 135, `largeur ${n.largeur}`);
    assert.ok(n.drapeau.x >= 110 && n.drapeau.x < n.largeur);
    for (const t of n.trous) assert.ok(t.l > 0 && t.l <= 2, `trou trop large en ${t.x}`);
    for (const k of ['blocs', 'trous', 'pieces', 'monstres']) assert.ok(Array.isArray(n[k]));
    assert.ok(n.pieces.length > 0);
    // Les monstres sont rangés dans l'ordre du parcours, chacun dans sa zone.
    for (let i = 0; i < 7; i++) {
        const mo = n.monstres[i];
        assert.ok(mo.min <= mo.x && mo.x <= mo.max);
        if (i > 0) assert.ok(mo.min > n.monstres[i - 1].max);
    }
    // Aucun bloc ne bouche un trou au niveau du sol.
    for (const t of n.trous) {
        for (const b of n.blocs) {
            const auSol = b.y + b.h > 9.9;
            assert.ok(!(auSol && b.x < t.x + t.l && b.x + b.l > t.x), `trou bouché en ${t.x}`);
        }
    }
});

test('NIVEAU_1 : impossible d\'éviter un monstre', () => {
    const m = creerMonde(NIVEAU_1, { vies: 3 });
    const ordre = [];
    const entrees = { gauche: false, droite: true, saut: true };
    for (let t = 0; t < 120 && m.mode !== 'fini'; t += 1 / 60) {
        pas(m, entrees, 1 / 60);
        if (m.mode === 'combat') { ordre.push(m.combat); eliminerMonstre(m); }
    }
    assert.deepEqual(ordre, [0, 1, 2, 3, 4, 5, 6]);
    assert.equal(m.mode, 'fini');
    assert.equal(m.gagne, true);
    assert.equal(m.vies, 3, 'aucune chute dans un trou en sautant en continu');
});

test('NIVEAU_1 : même en avançant sans sauter, on rencontre chaque monstre', () => {
    const m = creerMonde(NIVEAU_1, { vies: 99 });
    const ordre = [];
    for (let t = 0; t < 120 && m.mode !== 'fini'; t += 1 / 60) {
        // Autre rythme : saute une demi-seconde sur deux (on peut tomber dans un trou, d'où 99 vies).
        pas(m, { gauche: false, droite: true, saut: t % 1 < 0.5 }, 1 / 60);
        if (m.mode === 'combat') { ordre.push(m.combat); eliminerMonstre(m); }
    }
    assert.deepEqual(ordre, [0, 1, 2, 3, 4, 5, 6]);
});

test('NIVEAU_1 : chaque monstre est dans un tunnel trop bas pour l\'enjamber', () => {
    const SOL = 10;
    for (const mo of NIVEAU_1.monstres) {
        const voute = NIVEAU_1.blocs.find(b => b.y === 0 && b.x <= mo.min && mo.max + 1 <= b.x + b.l);
        assert.ok(voute, `pas de voûte au-dessus du monstre en ${mo.x}`);
        assert.equal(voute.x, mo.min, 'le monstre patrouille jusqu\'à l\'entrée du tunnel');
        assert.equal(voute.x + voute.l, mo.max + 1, 'et jusqu\'à la sortie');
        assert.equal(mo.y, SOL - HAUTEUR_MONSTRE);
        const espace = SOL - (voute.y + voute.h);
        assert.ok(espace >= HAUTEUR_JOUEUR, 'on passe dans le tunnel');
        assert.ok(espace - HAUTEUR_MONSTRE < HAUTEUR_JOUEUR, 'mais pas au-dessus du monstre');
    }
});

test('dt énorme : on ne passe pas à travers un monstre', () => {
    const m = creerMonde(niveauTest({ monstres: [{ x: 10, y: 8.5, min: 10, max: 10 }], depart: { x: 8, y: 8.5 } }), { vies: 3 });
    for (let i = 0; i < 100 && m.mode === 'jeu'; i++) pas(m, DROITE, 5);
    assert.equal(m.mode, 'combat');
    assert.ok(m.joueur.x < 10 + 1);
});

test('rangMonstre : niveau de question selon le tiers du parcours', () => {
    const m = creerMonde(NIVEAU_1, { vies: 3 });
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(i => rangMonstre(m, i)), [1, 1, 2, 2, 2, 3, 3]);
    const avec = (k) => ({ monstres: Array.from({ length: k }, () => ({})) });
    assert.deepEqual([0, 1, 2].map(i => rangMonstre(avec(3), i)), [1, 2, 3]);
    assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => rangMonstre(avec(6), i)), [1, 1, 2, 2, 3, 3]);
});
