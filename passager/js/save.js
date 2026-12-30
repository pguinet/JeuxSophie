// Sauvegarde (module pur) : prénom, pièces, voitures et nuit atteinte.
import { MODELES, JANTES } from './catalogue.js';

const CLE = 'passager_save';
export const COULEURS = ['#c8232c', '#0f6fd1', '#f2c230', '#e8590c', '#1f8a4c', '#7b2fbe', '#e84a8a', '#eceae4', '#14b8b0', '#23262b'];
export const PRIX = { jante: 150, bande: 200, aileron: 300, moteur: [400, 900, 1600], pneus: [300, 700, 1300] };
const neuve = (couleur) => ({ couleur, jante: JANTES[0], bande: null, aileron: false, moteur: 0, pneus: 0 });
export const partieNeuve = () => ({ prenom: '', pieces: 0, voitures: { puce: neuve('#f2c230') }, actuelle: 'puce', nuit: 0, records: {} });
export const nettoyerPrenom = (s) => String(s ?? '').trim().slice(0, 10);

export function charger(stockage = globalThis.localStorage) {
    const base = partieNeuve();
    try {
        const d = JSON.parse(stockage.getItem(CLE)); if (!d) return base;
        const voitures = Object.fromEntries(Object.entries(d.voitures ?? {}).filter(([id]) => MODELES[id]).map(([id, v]) => [id, { ...neuve('#c8232c'), ...v }]));
        if (!voitures.puce) voitures.puce = base.voitures.puce;
        return { prenom: nettoyerPrenom(d.prenom), pieces: Math.max(0, Math.floor(Number(d.pieces) || 0)), voitures, actuelle: voitures[d.actuelle] ? d.actuelle : 'puce', nuit: Math.max(0, Math.min(4, Math.floor(Number(d.nuit) || 0))), records: d.records ?? {} };
    } catch { return base; }
}
export function sauver(etat, stockage = globalThis.localStorage) { try { stockage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage plein ou interdit */ } }

/** Achats : renvoient true si tout s'est bien passé, sans jamais passer sous zéro. */
export function payer(etat, prix) { if (!(prix >= 0) || etat.pieces < prix) return false; etat.pieces -= prix; return true; }
export function acheterVoiture(etat, id, couleur = '#c8232c') { if (etat.voitures[id] || !payer(etat, MODELES[id].prix)) return false; etat.voitures[id] = neuve(couleur); etat.actuelle = id; return true; }
export function ameliorer(etat, quoi) { const v = etat.voitures[etat.actuelle], prix = PRIX[quoi][v[quoi]]; if (prix === undefined || !payer(etat, prix)) return false; v[quoi]++; return true; }
/** Gain d'une course selon la place (1 = premier). */
export const gain = (circuit, place) => Math.round(({ centre: 260, bois: 380, boucle: 520 }[circuit] ?? 200) * ([1, 0.55, 0.35, 0.2][place - 1] ?? 0.1));
