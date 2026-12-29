// Comportement du dessin échappé (module pur, testé sous Node).
import { casesLibres, chemin, versCase, versMonde } from './carte.js';

export const DISTANCE_ATTRAPE = 0.95;
export const DISTANCE_CACHETTE = 2.2; // plus près que ça, c'est trop tard pour se cacher

// Un réglage par nombre de pages trouvées : il devient plus rapide et entend plus loin.
export const NIVEAUX = [
    { rode: 1.0, chasse: 0, ouie: 0 },     // il ne chasse pas encore
    { rode: 1.3, chasse: 2.3, ouie: 4 },
    { rode: 1.5, chasse: 2.6, ouie: 5 },
    { rode: 1.6, chasse: 2.8, ouie: 6 },
    { rode: 1.8, chasse: 3.0, ouie: 6 },
    { rode: 2.0, chasse: 3.1, ouie: 7 },
];

export class Ombre {
    constructor(depart, hasard = Math.random) {
        this.hasard = hasard;
        this.placer(depart);
    }

    placer(cellule) {
        Object.assign(this, versMonde(cellule));
        this.mode = 'rode';
        this.but = null;
        this.attente = 3;
    }

    /** Va se remettre dans une case éloignée du joueur. */
    eloigner(joueur) {
        const loin = casesLibres().filter((k) => {
            const p = versMonde(k);
            return Math.hypot(p.x - joueur.x, p.z - joueur.z) > 12;
        });
        this.placer(loin[Math.floor(this.hasard() * loin.length)]);
    }

    /** joueur = { x, z, cache, court } ; renvoie 'repere', 'perdu', 'attrape' ou null. */
    update(dt, joueur, pages) {
        const reglage = NIVEAUX[Math.min(pages, NIVEAUX.length - 1)];
        const ici = versCase(this.x, this.z), la = versCase(joueur.x, joueur.z);
        const dist = Math.hypot(joueur.x - this.x, joueur.z - this.z);
        let evenement = null;

        if (reglage.ouie > 0) {
            const invisible = joueur.cache && (this.mode !== 'chasse' || dist > DISTANCE_CACHETTE);
            if (this.mode === 'chasse') {
                if (dist < DISTANCE_ATTRAPE && !invisible) return 'attrape';
                if (invisible) {
                    this.mode = 'cherche'; this.but = la; this.attente = 0; evenement = 'perdu';
                } else this.but = la;
            } else if (!invisible) {
                const pas = chemin(ici, la)?.length ?? Infinity;
                if (pas <= reglage.ouie * (joueur.court ? 1.7 : 1)) {
                    this.mode = 'chasse'; this.but = la; this.attente = 0.8; evenement = 'repere';
                }
            }
        }

        if (this.attente > 0) { this.attente -= dt; return evenement; }
        if (!this.but) {
            const cases = casesLibres();
            this.but = cases[Math.floor(this.hasard() * cases.length)];
        }
        const vitesse = this.mode === 'chasse' ? reglage.chasse : reglage.rode;
        const route = chemin(ici, this.but);
        const cible = route?.length ? versMonde(route[0])
            : this.mode === 'chasse' ? joueur : versMonde(this.but);
        const dx = cible.x - this.x, dz = cible.z - this.z, d = Math.hypot(dx, dz);
        const avance = Math.min(d, vitesse * dt);
        if (d > 0.001) { this.x += dx / d * avance; this.z += dz / d * avance; }
        if (this.mode !== 'chasse' && !route?.length && d <= avance + 0.01) {
            this.attente = this.mode === 'cherche' ? 2.5 : 1 + this.hasard() * 2;
            this.mode = 'rode';
            this.but = null;
        }
        return evenement;
    }
}
