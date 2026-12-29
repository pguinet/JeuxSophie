// Le Remplaçant quand il chasse (module pur) : il rôde, repère, poursuit, abandonne.
import { versCase, versMonde } from './carte.js';

export const DISTANCE_ATTRAPE = 1;
export const DISTANCE_CACHETTE = 2.2; // plus près, il t'a vue entrer dans la cachette

export class Chasseur {
    constructor(carte, { rode = 1.4, chasse = 2.6, ouie = 6 } = {}, hasard = Math.random) {
        Object.assign(this, { carte, rode, chasse, ouie, hasard, x: 0, z: 0, mode: 'rode', but: null, attente: 0 });
    }
    placer(c, l, attente = 2) {
        Object.assign(this, versMonde(c, l), { mode: 'rode', but: null, attente });
    }
    eloigner(joueur) {
        const loin = this.carte.explorer(versCase(joueur.x, joueur.z)).cases
            .map((k) => ({ k, d: Math.hypot(k.c * 1.6 - joueur.x, k.l * 1.6 - joueur.z) }))
            .sort((a, b) => b.d - a.d).slice(0, 12);
        const { k } = loin[Math.floor(this.hasard() * loin.length)];
        this.placer(k.c, k.l, 3);
    }
    /** joueur = { x, z, cache, court } ; renvoie 'repere', 'perdu', 'attrape' ou null. */
    update(dt, joueur) {
        const ici = versCase(this.x, this.z), la = versCase(joueur.x, joueur.z);
        const dist = Math.hypot(joueur.x - this.x, joueur.z - this.z);
        const invisible = joueur.cache && (this.mode !== 'chasse' || dist > DISTANCE_CACHETTE);
        let ev = null;
        if (this.mode === 'chasse') {
            if (!invisible && dist < DISTANCE_ATTRAPE) return 'attrape';
            this.but = la;
            if (invisible) { this.mode = 'cherche'; this.attente = 0; ev = 'perdu'; }
        } else if (!invisible) {
            const pas = this.carte.chemin(ici, la)?.length ?? Infinity;
            if (pas <= this.ouie * (joueur.court ? 1.6 : 1)) { this.mode = 'chasse'; this.but = la; this.attente = 0.8; ev = 'repere'; }
        }
        if (this.attente > 0) { this.attente -= dt; return ev; }
        if (!this.but) {
            const { cases } = this.carte.explorer(ici);
            const k = cases[Math.floor(this.hasard() * cases.length)];
            this.but = { c: k.c, l: k.l };
        }
        const route = this.carte.chemin(ici, this.but);
        const cible = route?.length ? versMonde(route[0].c, route[0].l)
            : this.mode === 'chasse' ? joueur : versMonde(this.but.c, this.but.l);
        const dx = cible.x - this.x, dz = cible.z - this.z, d = Math.hypot(dx, dz);
        const avance = Math.min(d, (this.mode === 'chasse' ? this.chasse : this.rode) * dt);
        if (d > 0.001) { this.x += dx / d * avance; this.z += dz / d * avance; }
        if (this.mode !== 'chasse' && !route?.length && d <= avance + 0.01) {
            this.attente = this.mode === 'cherche' ? 2.2 : 1 + this.hasard();
            this.mode = 'rode'; this.but = null;
        }
        return ev;
    }
}
