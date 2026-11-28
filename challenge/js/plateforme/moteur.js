// challenge/js/plateforme/moteur.js
// Moteur du jeu de plateforme « Le parcours », sans affichage : l'écran appelle
// pas(monde, entrees, dt) à chaque image et dessine le monde.
//
// Unités : tuiles (1 tuile = TUILE pixels à l'écran), secondes, axe y vers le BAS.
// Toutes les boîtes sont décrites par leur coin haut-gauche (x, y).
//
// Forme du monde (lue par l'écran et par combat.js) :
// monde = {
//   niveau,                      // le niveau d'origine (blocs, trous, drapeau, largeur, hauteur)
//   joueur: { x, y, vx, vy, auSol },
//   monstres: [{ x, y, min, max, sens, vivant }],   // sens : +1 vers la droite, -1 vers la gauche
//   pieces,                      // nombre de pièces ramassées
//   piecesRestantes: [{ x, y }], // pièces encore à ramasser (case de 1 tuile)
//   vies,
//   mode: 'jeu' | 'combat' | 'fini',
//   combat,                      // index du monstre combattu (mode 'combat'), sinon null
//   gagne,                       // true au drapeau, false si plus de vie, null tant que ça joue
//   sur: { x, y },               // dernier sol sûr : point de réapparition après une chute
// }

export const TUILE = 48;                 // pixels par tuile (pour l'écran)
export const GRAVITE = 32;               // tuiles/s²
export const HAUTEUR_SAUT = 3;           // tuiles
export const VITESSE_SAUT = Math.sqrt(2 * GRAVITE * HAUTEUR_SAUT); // ≈ 13,9 tuiles/s
export const VITESSE = 5;                // tuiles/s, vitesse de course
export const VITESSE_CHUTE_MAX = 20;     // tuiles/s
export const LARGEUR_JOUEUR = 0.75;      // valeurs exactes en binaire : pas d'erreur d'arrondi
export const HAUTEUR_JOUEUR = 1.5;
export const LARGEUR_MONSTRE = 1;
export const HAUTEUR_MONSTRE = 1.5;
export const VITESSE_MONSTRE = 1.5;      // tuiles/s, lent
export const DT_MAX = 1 / 30;            // un onglet en pause ne fait pas de grand saut dans le temps
export const SOUS_PAS = 1 / 120;         // durée maximale d'un sous-pas

export function creerMonde(niveau, { vies = 3 } = {}) {
    const { x, y } = niveau.depart;
    return {
        niveau,
        joueur: { x, y, vx: 0, vy: 0, auSol: false },
        monstres: niveau.monstres.map(m => ({ x: m.x, y: m.y, min: m.min, max: m.max, sens: 1, vivant: true })),
        pieces: 0,
        piecesRestantes: niveau.pieces.map(p => ({ x: p.x, y: p.y })),
        vies,
        mode: 'jeu',
        combat: null,
        gagne: null,
        sur: { x, y },
    };
}

// Les boîtes se touchent seulement si elles se chevauchent vraiment (bord contre bord : non).
function chevauche(ax, ay, al, ah, bx, by, bl, bh) {
    return ax < bx + bl && ax + al > bx && ay < by + bh && ay + ah > by;
}

function deplacerX(monde, dx) {
    const j = monde.joueur;
    j.x += dx;
    for (const b of monde.niveau.blocs) {
        if (!chevauche(j.x, j.y, LARGEUR_JOUEUR, HAUTEUR_JOUEUR, b.x, b.y, b.l, b.h)) continue;
        if (dx > 0) j.x = b.x - LARGEUR_JOUEUR;
        else if (dx < 0) j.x = b.x + b.l;
    }
    // Bords gauche et droit du niveau.
    j.x = Math.min(Math.max(j.x, 0), monde.niveau.largeur - LARGEUR_JOUEUR);
}

function deplacerY(monde, dy) {
    const j = monde.joueur;
    j.y += dy;
    j.auSol = false;
    for (const b of monde.niveau.blocs) {
        if (!chevauche(j.x, j.y, LARGEUR_JOUEUR, HAUTEUR_JOUEUR, b.x, b.y, b.l, b.h)) continue;
        if (dy > 0) {
            j.y = b.y - HAUTEUR_JOUEUR;
            j.vy = 0;
            j.auSol = true;
            // Sol sûr seulement si le joueur tient entièrement sur le bloc (pas au bord d'un trou).
            if (b.x <= j.x && j.x + LARGEUR_JOUEUR <= b.x + b.l) monde.sur = { x: j.x, y: j.y };
        } else if (dy < 0) {
            j.y = b.y + b.h;
            j.vy = 0;
        }
    }
    // Plafond du niveau : on ne sort pas par le haut (les voûtes partent de y = 0).
    if (j.y < 0) { j.y = 0; j.vy = 0; }
}

function bougerMonstres(monde, h) {
    for (const m of monde.monstres) {
        if (!m.vivant || m.min === m.max) continue;
        m.x += m.sens * VITESSE_MONSTRE * h;
        if (m.x >= m.max) { m.x = m.max; m.sens = -1; }
        if (m.x <= m.min) { m.x = m.min; m.sens = 1; }
    }
}

function ramasserPieces(monde) {
    const j = monde.joueur;
    monde.piecesRestantes = monde.piecesRestantes.filter(p => {
        // Zone de la pièce : un peu plus petite que sa case.
        const prise = chevauche(j.x, j.y, LARGEUR_JOUEUR, HAUTEUR_JOUEUR, p.x + 0.1, p.y + 0.1, 0.8, 0.8);
        if (prise) monde.pieces++;
        return !prise;
    });
}

function monstreTouche(monde) {
    const j = monde.joueur;
    return monde.monstres.findIndex(m => m.vivant &&
        chevauche(j.x, j.y, LARGEUR_JOUEUR, HAUTEUR_JOUEUR, m.x, m.y, LARGEUR_MONSTRE, HAUTEUR_MONSTRE));
}

function reapparaitre(monde) {
    const j = monde.joueur;
    Object.assign(j, { x: monde.sur.x, y: monde.sur.y, vx: 0, vy: 0, auSol: true });
}

// Un sous-pas de durée h. Renvoie false si le pas doit s'arrêter (combat, chute, fin).
function sousPas(monde, entrees, h) {
    const j = monde.joueur;
    j.vx = ((entrees.droite ? 1 : 0) - (entrees.gauche ? 1 : 0)) * VITESSE;
    if (entrees.saut && j.auSol) { j.vy = -VITESSE_SAUT; j.auSol = false; }
    j.vy = Math.min(j.vy + GRAVITE * h, VITESSE_CHUTE_MAX);
    deplacerX(monde, j.vx * h);
    deplacerY(monde, j.vy * h);
    bougerMonstres(monde, h);
    ramasserPieces(monde);

    const touche = monstreTouche(monde);
    if (touche >= 0) { monde.mode = 'combat'; monde.combat = touche; return false; }

    if (j.y > monde.niveau.hauteur) {
        perdreVie(monde);
        if (monde.mode === 'jeu') reapparaitre(monde);
        return false;
    }
    if (j.x + LARGEUR_JOUEUR >= monde.niveau.drapeau.x) {
        monde.mode = 'fini';
        monde.gagne = true;
        return false;
    }
    return true;
}

// entrees = { gauche, droite, saut } (booléens). dt en secondes, plafonné à DT_MAX
// et découpé en sous-pas d'au plus SOUS_PAS : rien ne passe à travers un bloc ou un monstre.
export function pas(monde, entrees, dt) {
    if (monde.mode !== 'jeu' || !(dt > 0)) return;
    const duree = Math.min(dt, DT_MAX);
    const n = Math.ceil(duree / SOUS_PAS - 1e-9);
    const h = duree / n;
    for (let i = 0; i < n; i++) {
        if (!sousPas(monde, entrees, h)) return;
    }
}

// Bonne réponse : le monstre combattu disparaît pour de bon et le jeu reprend.
export function eliminerMonstre(monde) {
    if (monde.mode !== 'combat' || monde.combat == null) return;
    monde.monstres[monde.combat].vivant = false;
    monde.combat = null;
    monde.mode = 'jeu';
}

// Mauvaise réponse ou chute : une vie en moins ; à 0, partie perdue. Ne change pas le mode sinon
// (pendant un combat, le combat continue).
export function perdreVie(monde) {
    if (monde.mode === 'fini') return;
    monde.vies = Math.max(0, monde.vies - 1);
    if (monde.vies === 0) {
        monde.mode = 'fini';
        monde.gagne = false;
        monde.combat = null;
    }
}

// Niveau de question (1 à 3) selon le tiers du parcours où se trouve le monstre i.
// On prend le milieu de la case du monstre (i + 0,5) : pour 7 monstres, 0–1 → 1, 2–4 → 2, 5–6 → 3.
export function rangMonstre(monde, i) {
    const n = monde.monstres.length;
    return Math.min(3, 1 + Math.floor(3 * (i + 0.5) / n));
}
