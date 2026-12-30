// Affichage : compteur, carte, dialogues, choix, garage.
import { ROUTES, LIEUX, TAILLE } from './geo.js';
import { MODELES, JANTES } from './catalogue.js';
import { COULEURS, PRIX, payer, acheterVoiture, ameliorer, sauver } from './save.js';
import * as son from './son.js';

export const $ = (id) => document.getElementById(id);
export const ecrire = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const el = (genre, texte, classe) => { const e = document.createElement(genre); if (texte) e.textContent = texte; if (classe) e.className = classe; return e; };

let minuteur;
export function message(texte, duree = 4) { ecrire('message', texte); $('message').classList.add('visible'); clearTimeout(minuteur); minuteur = setTimeout(() => $('message').classList.remove('visible'), duree * 1000); }
export function continuer() {
    return new Promise((fini) => {
        const t0 = performance.now(), f = (e) => { if (performance.now() - t0 < 350 || e.repeat || !['pointerdown', 'KeyE', 'Space', 'Enter'].includes(e.code || e.type)) return; removeEventListener('pointerdown', f); removeEventListener('keydown', f); fini(); };
        addEventListener('pointerdown', f); addEventListener('keydown', f);
    });
}
export async function raconter(lignes, nom, titre = '') {
    $('noir').hidden = false; ecrire('titre', titre);
    for (const l of lignes) { const p = $('recit'); p.textContent = l.replaceAll('{nom}', nom); p.classList.remove('apparait'); void p.offsetWidth; p.classList.add('apparait'); await continuer(); }
    $('noir').hidden = true;
}
export async function dialoguer(lignes, nom) {
    $('dialogue').hidden = false;
    for (const [qui, texte, v] of lignes) { ecrire('qui', qui); $('qui').hidden = !qui; ecrire('replique', texte.replaceAll('{nom}', nom)); if (v) son.voix(v); await continuer(); }
    $('dialogue').hidden = true;
}
export function demander({ texte, choix, bon }, rate) {
    $('question').hidden = false; ecrire('question-texte', texte);
    return new Promise((fini) => $('choix').replaceChildren(...choix.map((c, i) => { const b = el('button', c); b.onclick = async () => { if (i === bon) { $('question').hidden = true; fini(); } else { b.disabled = true; $('question').hidden = true; await rate(); $('question').hidden = false; } }; return b; })));
}

const carte = {}; // fond de carte dessiné une fois
export function dessinerCarte(j, but, chemin, autres) {
    const cv = $('carte'), c = cv.getContext('2d'), w = cv.width, e = 0.55;
    if (!carte.fond) {
        const f = carte.fond = document.createElement('canvas'), k = carte.k = e; f.width = f.height = TAILLE * 2 * k; const q = f.getContext('2d'); q.translate(TAILLE * k, TAILLE * k); q.scale(k, k); q.lineCap = q.lineJoin = 'round';
        for (const [l, couleur] of [[9, '#0b0f16'], [3, '#aeb8c4']]) for (const r of ROUTES) { q.strokeStyle = couleur; q.lineWidth = r.l * 1.5 + l; q.beginPath(); r.pts.forEach((p, i) => (i ? q.lineTo(p.x, p.z) : q.moveTo(p.x, p.z))); if (r.ferme) q.closePath(); q.stroke(); }
    }
    c.clearRect(0, 0, w, w); c.save(); c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 2, 0, 7); c.clip(); c.fillStyle = 'rgba(14,20,30,.78)'; c.fillRect(0, 0, w, w);
    c.translate(w / 2, w * 0.62); c.rotate(j.cap + Math.PI); const p = (x, z) => [(x - j.x) * e, (z - j.z) * e];
    c.drawImage(carte.fond, (-TAILLE - j.x) * e, (-TAILLE - j.z) * e);
    if (chemin.length) { c.strokeStyle = '#35a7ff'; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); chemin.forEach((q, i) => (i ? c.lineTo(...p(q.x, q.z)) : c.moveTo(...p(q.x, q.z)))); c.stroke(); }
    const point = (q, couleur, r) => { let [x, z] = p(q.x, q.z); const d = Math.hypot(x, z), m = w * 0.36; if (d > m) { x *= m / d; z *= m / d; } c.fillStyle = couleur; c.beginPath(); c.arc(x, z, r, 0, 7); c.fill(); };
    for (const q of autres) point(q, q.couleur ?? '#ffb13d', 6); for (const b of but) point(b, '#ffd84a', 8);
    c.restore(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2, w * 0.62 - 11); c.lineTo(w / 2 + 8, w * 0.62 + 9); c.lineTo(w / 2, w * 0.62 + 4); c.lineTo(w / 2 - 8, w * 0.62 + 9); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 2, 0, 7); c.stroke();
}
export { LIEUX };

/** Le garage. `montrer(id, look)` change la voiture présentée ; se termine quand on repart. */
export function ouvrirGarage(save, montrer) {
    $('garage').hidden = false; const ids = Object.keys(MODELES).filter((i) => Number.isFinite(MODELES[i].prix) || save.voitures[i]); let vue = save.actuelle, essai = '#c8232c';
    return new Promise((fini) => {
        const maj = () => {
            const possede = save.voitures[vue], m = MODELES[vue], p = $('garage-options'); ecrire('garage-pieces', `🪙 ${save.pieces}`); ecrire('garage-nom', m.nom); montrer(vue, possede ?? { couleur: essai, jante: JANTES[0] });
            const jauge = (nom, v) => { const d = el('div', '', 'jauge'), b = el('i'); b.style.width = `${Math.min(100, v)}%`; d.append(el('span', nom), b); return d; };
            const boost = possede ?? { moteur: 0, pneus: 0 }, groupe = (titre, ...enfants) => { const d = el('div', '', 'groupe'); d.append(el('h3', titre), ...enfants); return d; };
            const bouton = (t, agir, actif = true, choisi = false) => { const b = el('button', t, choisi ? 'choisi' : ''); b.disabled = !actif; b.onclick = () => { son.clic(); agir(); sauver(save); maj(); }; return b; };
            const pastille = (c, agir, choisi) => { const b = bouton('', agir, true, choisi); b.classList.add('pastille'); b.style.background = c ?? 'repeating-linear-gradient(45deg,#333 0 6px,#555 6px 12px)'; b.ariaLabel = c ?? 'aucune'; return b; };
            const stats = groupe('', jauge('Vitesse', m.vitesse * (1 + boost.moteur * 0.07) * 1.5), jauge('Accélération', m.reprise * (1 + boost.moteur * 0.1) * 5), jauge('Tenue de route', m.tenue * (1 + boost.pneus * 0.09) * 68));
            p.replaceChildren(stats);
            if (!possede) { p.append(groupe('Couleur', ...COULEURS.map((c) => pastille(c, () => { essai = c; }, c === essai))), bouton(`Acheter 🪙 ${m.prix}`, () => { if (acheterVoiture(save, vue, essai)) son.valide(); }, save.pieces >= m.prix)); return; }
            save.actuelle = vue;
            const option = (nom, quoi) => { const prix = PRIX[quoi][possede[quoi]]; return bouton(prix === undefined ? `${nom} au maximum` : `${nom} ${'★'.repeat(possede[quoi])}${'☆'.repeat(3 - possede[quoi])} · 🪙 ${prix}`, () => { if (ameliorer(save, quoi)) son.valide(); }, prix !== undefined && save.pieces >= prix); };
            const achete = (cle, prix, change) => () => { possede.acquis ??= []; if (possede.acquis.includes(cle) || payer(save, prix)) { if (!possede.acquis.includes(cle)) possede.acquis.push(cle); change(); } };
            const eu = (cle) => cle === 'j0' || possede.acquis?.includes(cle);
            p.append(groupe('Peinture (gratuite)', ...COULEURS.map((c) => pastille(c, () => { possede.couleur = c; }, c === possede.couleur))),
                groupe('Jantes', ...JANTES.map((n, i) => bouton(eu(`j${i}`) ? { etoile: 'étoile' }[n] ?? n : `${n} · 🪙 ${PRIX.jante}`, achete(`j${i}`, i ? PRIX.jante : 0, () => { possede.jante = n; }), eu(`j${i}`) || save.pieces >= PRIX.jante, possede.jante === n))),
                groupe(`Bandes de course${eu('bande') ? '' : ` · 🪙 ${PRIX.bande}`}`, pastille(null, () => { possede.bande = null; }, !possede.bande), ...['#f2f0ea', '#14161a', '#ffd23c', '#ff4b8b'].map((c) => pastille(c, achete('bande', PRIX.bande, () => { possede.bande = c; }), possede.bande === c))),
                groupe('Aileron', bouton(possede.aileron ? 'Enlever' : eu('aileron') ? 'Mettre' : `Acheter · 🪙 ${PRIX.aileron}`, possede.aileron ? () => { possede.aileron = false; } : achete('aileron', PRIX.aileron, () => { possede.aileron = true; }), possede.aileron || eu('aileron') || save.pieces >= PRIX.aileron)),
                groupe('Mécanique', option('Moteur', 'moteur'), option('Pneus', 'pneus')));
        };
        const tourner = (k) => { vue = ids[(ids.indexOf(vue) + k + ids.length) % ids.length]; son.clic(); maj(); };
        $('garage-avant').onclick = () => tourner(-1); $('garage-apres').onclick = () => tourner(1); $('garage-sortir').onclick = () => { $('garage').hidden = true; sauver(save); fini(); }; maj();
    });
}
