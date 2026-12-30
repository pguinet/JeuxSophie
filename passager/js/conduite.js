// Conduite (module pur) : une voiture d'arcade avec glisse, obstacles et relief.
import { sol, glissiere, routeProche, PAS } from './geo.js';

const borne = (a, b, v) => Math.max(a, Math.min(b, v));
/** Obstacles rangés par cases : cercles { x, z, r } et pavés { x0, z0, x1, z1 }. */
export class Obstacles {
    constructor(cercles, paves) {
        this.cases = new Map();
        for (const o of cercles) this.ranger(o, o.x, o.z, o.x, o.z);
        for (const o of paves) this.ranger(o, o.x0, o.z0, o.x1, o.z1);
    }
    ranger(o, x0, z0, x1, z1) {
        for (let i = Math.floor((x0 - 4) / 16); i <= Math.floor((x1 + 4) / 16); i++) for (let j = Math.floor((z0 - 4) / 16); j <= Math.floor((z1 + 4) / 16); j++) { const k = i * 4096 + j; if (!this.cases.has(k)) this.cases.set(k, []); this.cases.get(k).push(o); }
    }
    /** Écart à appliquer à un disque pour le sortir des obstacles, ou null. */
    pousser(x, z, r) {
        let px = 0, pz = 0;
        for (const o of this.cases.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)) ?? []) {
            const dx = x + px - (o.r ? o.x : borne(o.x0, o.x1, x + px)), dz = z + pz - (o.r ? o.z : borne(o.z0, o.z1, z + pz)), d = Math.hypot(dx, dz), m = r + (o.r ?? 0);
            if (d >= m) continue;
            if (d > 0.001) { px += dx / d * (m - d); pz += dz / d * (m - d); } else { // dans le mur : on sort par le côté le plus proche
                const s = [[o.x0 - x - r, 0], [o.x1 - x + r, 0], [0, o.z0 - z - r], [0, o.z1 - z + r]].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))[0]; px += s[0]; pz += s[1];
            }
        }
        return px || pz ? { x: px, z: pz } : null;
    }
}
export class Conduite {
    constructor(def, reglages = {}) { this.regler(def, reglages); Object.assign(this, { x: 0, z: 0, y: 0, cap: 0, v: 0, lat: 0, dir: 0, tangage: 0, roulis: 0, choc: 0, derape: 0, route: null, eau: false }); }
    regler(def, { moteur = 0, pneus = 0 } = {}) { this.max = def.vitesse * (1 + moteur * 0.07); this.reprise = def.reprise * (1 + moteur * 0.1); this.tenue = def.tenue * (1 + pneus * 0.09); this.demi = def.L / 2 - 0.85; this.empat = def.roues[1] - def.roues[0]; }
    placer(x, z, cap) { Object.assign(this, { x, z, cap, v: 0, lat: 0, dir: 0, eau: false, choc: 0 }); this.y = sol(x, z).h; this.incliner(1); }
    /** cmd : gaz, frein (0..1), dir (-1 gauche .. 1 droite), main (frein à main). */
    update(dt, cmd, obstacles) {
        this.choc = 0;
        const n = Math.max(1, Math.ceil(Math.abs(this.v) * dt / 0.6));
        for (let i = 0; i < n; i++) this.pas(dt / n, cmd, obstacles);
        const s = sol(this.x, this.z);
        this.route = s.route; this.eau = s.h < -0.35;
        this.y += (Math.max(s.h, -0.5) - this.y) * Math.min(1, dt * 22);
        this.incliner(Math.min(1, dt * 11));
    }
    pas(dt, { gaz = 0, frein = 0, dir = 0, main = false }, obstacles) {
        const horsPiste = !this.route, max = this.max * (horsPiste ? 0.5 : 1), cible = dir * 0.56 / (1 + Math.abs(this.v) * 0.052);
        this.dir += borne(-dt * 2.6, dt * 2.6, cible - this.dir);
        let a = 0;
        if (gaz) a += this.v < -0.5 ? 20 * gaz : this.reprise * gaz * Math.max(0, 1 - (this.v / max) ** 2);
        if (frein) a -= this.v > 0.5 ? 21 * frein : 6 * frein * Math.max(0, 1 + this.v / 9);
        a -= this.v * 0.035 + Math.sign(this.v) * (gaz ? 0.1 : 1) + (Math.abs(this.v) > max ? Math.sign(this.v) * 9 : 0);
        if (main) a -= Math.sign(this.v) * 9;
        const avant = this.v; this.v += a * dt;
        if (!gaz && !frein && avant * this.v < 0) this.v = 0;
        // Tourner ; les pneus ne tiennent que jusqu'à une certaine force latérale.
        const prise = this.tenue * (horsPiste ? 7.5 : 14) * (main ? 1.35 : 1), voulu = this.v * Math.tan(this.dir) / this.empat, limite = prise / Math.max(4, Math.abs(this.v)), tourne = borne(-limite, limite, voulu);
        this.cap -= tourne * dt;
        const c = Math.cos(tourne * dt), s = Math.sin(tourne * dt), v = this.v;
        this.v = v * c + this.lat * s; this.lat = this.lat * c - v * s; // l'élan continue tout droit
        this.lat *= Math.exp(-dt * (main ? 1.3 : horsPiste ? 4 : 6.5) * this.tenue);
        this.derape = Math.abs(this.lat);
        const sx = Math.sin(this.cap), cz = Math.cos(this.cap);
        this.x += (sx * this.v - cz * this.lat) * dt; this.z += (cz * this.v + sx * this.lat) * dt;
        for (const k of [this.demi, -this.demi]) { const p = obstacles?.pousser(this.x + sx * k, this.z + cz * k, 0.92); if (p) this.heurter(p.x, p.z, k); }
        const p = routeProche(this.x, this.z, 1);
        if (p && glissiere(p.route, p.i)) { const bord = p.route.l - 0.35, exces = Math.abs(p.lat) - bord; if (exces > 0 && exces < 4) { const k = -Math.sign(p.lat) * exces; this.heurter(-p.tz * k, p.tx * k, 0); } }
    }
    heurter(dx, dz, levier) {
        const d = Math.hypot(dx, dz); if (d < 1e-6) return;
        const nx = dx / d, nz = dz / d, sx = Math.sin(this.cap), cz = Math.cos(this.cap), vx = sx * this.v - cz * this.lat, vz = cz * this.v + sx * this.lat, vn = vx * nx + vz * nz;
        this.x += dx; this.z += dz;
        if (vn >= 0) return;
        this.choc = Math.max(this.choc, -vn);
        const wx = vx - nx * vn * 1.25, wz = vz - nz * vn * 1.25;
        this.v = (wx * sx + wz * cz) * (1 - Math.min(0.25, -vn * 0.012)); this.lat = -wx * cz + wz * sx;
        this.cap += borne(-0.06, 0.06, (nx * cz - nz * sx) * -vn * 0.004) * (levier < 0 ? -1 : 1);
    }
    incliner(k) {
        const sx = Math.sin(this.cap), cz = Math.cos(this.cap), h = (a, b) => sol(this.x + sx * a - cz * b, this.z + cz * a + sx * b).h;
        this.tangage += (Math.atan2(h(-1.3, 0) - h(1.3, 0), 2.6) - this.tangage) * k; this.roulis += (Math.atan2(h(0, 0.8) - h(0, -0.8), 1.6) - this.roulis) * k;
    }
}

/** Un adversaire qui suit une ligne de points, freine avant les virages et se décale pour doubler. */
export class Rival {
    constructor(ligne, i, decalage, { max, reprise = 9, adresse = 1 }) { Object.assign(this, { ligne, s: i * PAS, d: decalage, cible: decalage, v: 0, max, reprise, adresse, tour: 0, cap: 0, x: 0, z: 0, y: 0 }); this.poser(1); }
    point(s) { const n = this.ligne.pts.length, k = s / PAS, i = Math.floor(k), f = k - i, a = this.ligne.pts[((i % n) + n) % n], b = this.ligne.pts[(((i + 1) % n) + n) % n]; return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, h: a.h + (b.h - a.h) * f, tx: a.tx, tz: a.tz, pente: a.pente, courbe: a.courbe }; }
    get distance() { return this.s; }
    /** `ecart` : avance de la joueuse (m) ; on lève le pied ou on accélère un peu pour garder la course serrée. */
    update(dt, ecart = 0, go = true) {
        let courbe = 0; for (const q of [6, 16, 30, 46]) courbe = Math.max(courbe, Math.abs(this.point(this.s + q).courbe) * (1 - q / 130));
        const lien = borne(0.76, 1.1, 1 + ecart * (ecart < 0 ? 0.0055 : 0.0018)), v = go ? Math.min(this.max * lien, Math.sqrt(12.5 * this.adresse / Math.max(0.0015, courbe))) : 0;
        this.v += borne(-22 * dt, this.reprise * dt, v - this.v); this.s += this.v * dt; this.d += borne(-dt * 2.2, dt * 2.2, this.cible - this.d);
        this.poser(Math.min(1, dt * 7));
    }
    poser(k) {
        const p = this.point(this.s), q = this.point(this.s + 5), cap = Math.atan2(q.x - p.x, q.z - p.z);
        this.x = p.x - p.tz * this.d; this.z = p.z + p.tx * this.d; this.y = p.h + 0.03; this.cap += Math.atan2(Math.sin(cap - this.cap), Math.cos(cap - this.cap)) * k; this.tangage = -Math.atan(p.pente); this.roulis = 0;
    }
}
/** La voiture noire : elle repasse exactement par où tu es passée. */
export class Poursuite {
    constructor() { this.trace = []; this.long = 0; this.actif = false; }
    noter(x, z, y, cap) { const d = this.trace.at(-1); if (d && Math.hypot(d.x - x, d.z - z) < 1) return; if (d) this.long += Math.hypot(d.x - x, d.z - z); this.trace.push({ x, z, y, cap, s: this.long }); if (this.trace.length > 600) this.trace.shift(); }
    lancer(retard) { this.actif = true; this.retard = Math.min(retard, this.long - (this.trace[0]?.s ?? 0)); this.colle = 0; }
    /** Renvoie sa position ; `retard` = distance derrière toi. Rend 'attrape' après trois secondes collée à toi. */
    update(dt, vitesse, allure) {
        this.retard = borne(5.5, 160, this.retard - (allure - Math.abs(vitesse)) * dt);
        this.colle = this.retard < 7 ? this.colle + dt : Math.max(0, this.colle - dt * 2);
        const s = this.long - this.retard; let i = this.trace.length - 1; while (i > 0 && this.trace[i].s > s) i--;
        const a = this.trace[i], b = this.trace[Math.min(this.trace.length - 1, i + 1)]; if (!a) return null;
        const f = b.s > a.s ? borne(0, 1, (s - a.s) / (b.s - a.s)) : 0;
        Object.assign(this, { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f, cap: a.cap + Math.atan2(Math.sin(b.cap - a.cap), Math.cos(b.cap - a.cap)) * f });
        return this.colle > 3 ? 'attrape' : 'suit';
    }
}
