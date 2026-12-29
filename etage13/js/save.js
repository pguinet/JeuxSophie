// Progression (chapitre atteint) et prénom sur le badge.
const CLE = 'etage13_save';
export const PRENOM_MAX = 12;
export const nettoyerPrenom = (s) => String(s ?? '').trim().slice(0, PRENOM_MAX);

export function charger(stockage = globalThis.localStorage) {
    try {
        const d = JSON.parse(stockage.getItem(CLE)) ?? {};
        return { prenom: nettoyerPrenom(d.prenom), chapitre: Number.isInteger(d.chapitre) ? Math.max(0, Math.min(3, d.chapitre)) : 0 };
    } catch { return { prenom: '', chapitre: 0 }; }
}
export function sauver(etat, stockage = globalThis.localStorage) {
    try { stockage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage plein ou interdit */ }
}
/** Le prénom sur le badge, avec ses `n` dernières lettres effacées (il en reste toujours une). */
export function effacer(prenom, n) {
    const lettres = [...prenom], garde = Math.max(1, lettres.length - n);
    return lettres.map((x, i) => (i < garde ? x : '▒')).join('');
}
