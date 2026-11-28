// challenge/js/plateforme/niveau.js
// Description du parcours du jeu « Le parcours », en tuiles (axe y vers le bas, coin haut-gauche).
//
// - blocs    : { x, y, l, h } solides (sol, marches, plateformes, voûtes).
// - trous    : { x, l } trous dans le sol (pour le dessin : le sol n'y a pas de bloc).
// - pieces   : { x, y } case d'une pièce.
// - monstres : { x, y, min, max } position de départ et aller-retour de x entre min et max.
// - depart   : { x, y } coin haut-gauche du joueur au départ ; drapeau : { x } ligne d'arrivée.
//
// Chaque monstre garde un « tunnel » : une voûte qui descend du haut du niveau jusqu'à
// 2,5 tuiles du sol. Le joueur (1,5 tuile) y passe en marchant, mais au-dessus d'un monstre
// (1,5 tuile) il ne reste que 1 tuile : impossible de l'enjamber, ni de passer par-dessus la voûte.
// Le monstre patrouille sur toute la largeur du tunnel : on le rencontre forcément.
import { HAUTEUR_MONSTRE, LARGEUR_MONSTRE } from './moteur.js';

const SOL = 10;                // haut du sol
const HAUTEUR = 12;
const LARGEUR_TUNNEL = 6;
const BAS_VOUTE = SOL - 2.5;   // bas de la voûte d'un tunnel

const sol = (x, l) => ({ x, y: SOL, l, h: HAUTEUR - SOL });
const voute = (x) => ({ x, y: 0, l: LARGEUR_TUNNEL, h: BAS_VOUTE });
const monstre = (xTunnel) => ({
    x: xTunnel + 2, y: SOL - HAUTEUR_MONSTRE,
    min: xTunnel, max: xTunnel + LARGEUR_TUNNEL - LARGEUR_MONSTRE,
});
const rangee = (x, y, n) => Array.from({ length: n }, (_, i) => ({ x: x + i, y }));

const TUNNELS = [10, 30, 45, 66, 77, 92, 108];

export const NIVEAU_1 = {
    largeur: 124,
    hauteur: HAUTEUR,
    blocs: [
        sol(0, 18), sol(20, 18), sol(39, 22), sol(63, 22), sol(87, 37),
        { x: 25, y: 9, l: 3, h: 1 },        // marche
        { x: 54, y: 9, l: 2, h: 1 },        // marche
        { x: 56, y: 8, l: 2, h: 2 },        // deuxième marche
        { x: 100, y: 7, l: 4, h: 0.5 },     // plateforme
        ...TUNNELS.map(voute),
    ],
    trous: [{ x: 18, l: 2 }, { x: 38, l: 1 }, { x: 61, l: 2 }, { x: 85, l: 2 }],
    pieces: [
        ...rangee(4, 8, 4),
        ...rangee(18, 6, 2),     // au-dessus du premier trou
        ...rangee(25, 7, 3),     // sur la marche
        ...rangee(41, 8, 3),
        ...rangee(56, 6, 2),
        ...rangee(73, 8, 3),
        ...rangee(85, 6, 2),     // au-dessus d'un trou
        ...rangee(100, 5.5, 4),  // sur la plateforme
        ...rangee(115, 8, 4),
    ],
    monstres: TUNNELS.map(monstre),
    depart: { x: 2, y: SOL - 1.5 },
    drapeau: { x: 120 },
};
