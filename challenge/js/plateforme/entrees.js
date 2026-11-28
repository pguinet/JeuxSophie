// challenge/js/plateforme/entrees.js
// État des touches du parcours (pur) : ←/→ pour avancer, Espace ou ↑ pour sauter.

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
