// challenge/js/save.js
// Sauvegarde locale du compte, des points et des meilleurs scores.
import { jourIndex } from './jour.js';
import { nouvellesFusees, fuseesValides } from './fusees.js';

export const CLE = 'biggest_save';
export const PSEUDO_MAX = 16;
// Remise à zéro des classements (demandes de Sophie, 2026-11-28 : les fusées étaient à un million ; 2ᵉ remise à 5 000 points).
// Augmenter REMISE_CLASSEMENT pour en refaire une ; elle est appliquée une seule fois au chargement.
export const REMISE_CLASSEMENT = 2;
export const POINTS_REMISE = 5000;

export function nouvelleSauvegarde() {
    return { v: 1, profil: null, total: 0, meilleurs: {}, parties: 0, muet: false, jeux2d: false, jour: { index: 0, points: 0 },
        fusees: nouvellesFusees(), remise: REMISE_CLASSEMENT };
}

function profilValide(p) {
    return p && typeof p === 'object' && typeof p.pseudo === 'string' && validerPseudo(p.pseudo)
        && typeof p.creeLe === 'string' ? p : null;
}

// Remet les classements à zéro : Sophie repart avec POINTS_REMISE points, les joueurs inventés
// repartent de leurs points de départ (departClassement) et les bonus des fusées sont effacés.
function remettreAZero(e, maintenant) {
    if (!e.profil) return { ...e, remise: REMISE_CLASSEMENT };
    return { ...e, remise: REMISE_CLASSEMENT, total: POINTS_REMISE, jour: { index: jourIndex(maintenant), points: 0 },
        fusees: { ...nouvellesFusees(), maj: maintenant.getTime() },
        profil: { ...e.profil, departClassement: maintenant.toISOString() } };
}

// Points du jour : { index: numéro du jour, points gagnés ce jour-là }.
function jourValide(j) {
    const ok = j && typeof j === 'object' && Number.isFinite(j.index) && Number.isFinite(j.points);
    return ok ? { index: j.index, points: j.points } : { index: 0, points: 0 };
}

export function charger(storage = globalThis.localStorage, maintenant = new Date()) {
    try {
        const d = JSON.parse(storage.getItem(CLE));
        if (!d || typeof d !== 'object' || d.v !== 1) return nouvelleSauvegarde();
        const e = { ...nouvelleSauvegarde(), ...d };
        e.profil = profilValide(e.profil);
        if (!Number.isFinite(e.total)) e.total = 0;
        if (!Number.isFinite(e.parties)) e.parties = 0;
        e.muet = e.muet === true;
        e.jeux2d = e.jeux2d === true;
        e.jour = jourValide(e.jour);
        e.fusees = fuseesValides(e.fusees);
        const m = e.meilleurs;
        e.meilleurs = {};
        if (m && typeof m === 'object' && !Array.isArray(m)) {
            for (const [k, v] of Object.entries(m)) if (Number.isFinite(v)) e.meilleurs[k] = v;
        }
        return d.remise === REMISE_CLASSEMENT ? e : remettreAZero(e, maintenant);
    } catch {
        return nouvelleSauvegarde();
    }
}

export function sauver(etat, storage = globalThis.localStorage) {
    try {
        storage.setItem(CLE, JSON.stringify(etat));
    } catch {
        // Stockage plein ou bloqué : on continue à jouer sans sauvegarder.
    }
}

export function enregistrerPartie(etat, idJeu, points, maintenant = new Date()) {
    const aujourdhui = jourIndex(maintenant);
    return {
        ...etat,
        jour: { index: aujourdhui, points: pointsDuJour(etat, maintenant) + points },
        total: etat.total + points,
        parties: etat.parties + 1,
        meilleurs: { ...etat.meilleurs, [idJeu]: Math.max(etat.meilleurs[idJeu] ?? 0, points) },
    };
}

// Points gagnés aujourd'hui (0 si la dernière partie date d'un autre jour).
export function pointsDuJour(etat, maintenant = new Date()) {
    return etat.jour?.index === jourIndex(maintenant) ? etat.jour.points : 0;
}

export function validerPseudo(s) {
    const p = String(s ?? '').trim();
    return p.length >= 1 && p.length <= PSEUDO_MAX ? p : null;
}
