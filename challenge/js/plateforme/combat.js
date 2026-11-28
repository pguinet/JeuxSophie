// challenge/js/plateforme/combat.js
// Combats du parcours, sans affichage : chaque monstre touché pose une question d'anglais.
// Bonne réponse → monstre éliminé ; mauvaise → une vie en moins et une nouvelle question.
import { pointsQuestion } from '../points.js';
import { eliminerMonstre, perdreVie } from './moteur.js';

export const POINTS_PIECE = 1;
export const POINTS_DRAPEAU = 20;

// reserve = { 1: Question[], 2: Question[], 3: Question[] } (genererPartie('parcours')).
export function creerCombats(reserve) {
    const copie = { 1: [...(reserve[1] ?? [])], 2: [...(reserve[2] ?? [])], 3: [...(reserve[3] ?? [])] };
    return { reserve: copie, niveau: 1, points: 0, bonnes: 0, repondues: 0, serie: 0, question: null };
}

// Niveaux à essayer, du demandé au plus éloigné (pile vide → niveau voisin).
function ordreNiveaux(niveau) {
    return [1, 2, 3].sort((a, b) => Math.abs(a - niveau) - Math.abs(b - niveau) || a - b);
}

// Prend la question suivante du niveau demandé (ou du plus proche s'il n'en reste plus).
export function ouvrirCombat(c, niveau) {
    c.niveau = niveau;
    c.question = null;
    for (const n of ordreNiveaux(niveau)) {
        if (c.reserve[n].length > 0) { c.question = c.reserve[n].shift(); break; }
    }
    return c.question;
}

export function repondreCombat(c, monde, indexChoix, ms) {
    const q = c.question;
    if (!q || monde.mode !== 'combat') return null;
    const juste = Boolean(q.choix[indexChoix]?.juste);
    c.serie = juste ? c.serie + 1 : 0;
    const points = pointsQuestion({ juste, ms, serie: c.serie });
    c.points += points;
    c.repondues++;
    if (juste) {
        c.bonnes++;
        eliminerMonstre(monde);
        c.question = null;
    } else {
        perdreVie(monde);
        if (monde.mode === 'combat') ouvrirCombat(c, c.niveau);
        else c.question = null;
    }
    return { juste, points, bonneIndex: q.choix.findIndex(x => x.juste) };
}

export function pointsParcours(c, monde) {
    return c.points + POINTS_PIECE * monde.pieces + (monde.gagne ? POINTS_DRAPEAU : 0);
}

export function resultatParcours(c, monde) {
    return { bonnes: c.bonnes, repondues: c.repondues, points: pointsParcours(c, monde) };
}
