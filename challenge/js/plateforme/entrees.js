// challenge/js/plateforme/entrees.js
// État des commandes du parcours (pur) : ←/→ pour avancer, Espace ou ↑ pour sauter, ou boutons à toucher.

const TOUCHES = { ArrowLeft: 'gauche', ArrowRight: 'droite', ArrowUp: 'saut', ' ': 'saut' };

export function creerEntrees() {
    return { gauche: false, droite: false, saut: false };
}

// Vrai si la touche sert au jeu (l'écran empêche alors le défilement de la page).
export function toucheBas(e, key) {
    const action = TOUCHES[key];
    if (action) e[action] = true;
    return Boolean(action);
}

export function toucheHaut(e, key) {
    const action = TOUCHES[key];
    if (action) e[action] = false;
    return Boolean(action);
}

export function lire(e) {
    return { gauche: e.gauche, droite: e.droite, saut: e.saut };
}

// Après une question : plus aucune touche n'est considérée comme enfoncée.
export function vider(e) {
    e.gauche = false;
    e.droite = false;
    e.saut = false;
}

// Boutons à toucher (téléphone) : `action` = 'gauche' | 'droite' | 'saut'.
export function appuyer(e, action, enfonce) {
    if (Object.hasOwn(e, action)) e[action] = enfonce;
}

// Nombre de tuiles visibles en largeur selon la forme de l'écran : 20 sur un écran large,
// 11 sur un téléphone tenu en hauteur (sinon le décor serait minuscule).
export const VUE_LARGE = 20;
export const VUE_ETROITE = 11;
export function largeurVue(largeurEcran, hauteurEcran) {
    const r = largeurEcran / Math.max(1, hauteurEcran);
    const f = Math.min(1, Math.max(0, (r - 0.6) / 0.7));
    return Math.round(VUE_ETROITE + f * (VUE_LARGE - VUE_ETROITE));
}
