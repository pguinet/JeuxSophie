// challenge/js/ui-plateforme.js
// Écran du jeu de plateforme « Le parcours » : canvas 2D, clavier ou boutons à toucher, fenêtre de question.
// Le monde vit dans plateforme/moteur.js et les combats dans plateforme/combat.js ;
// ce module ne fait que dessiner, lire le clavier et afficher les questions.
import { NIVEAU_1 } from './plateforme/niveau.js';
import {
    creerMonde, pas, rangMonstre, LARGEUR_JOUEUR, HAUTEUR_JOUEUR, LARGEUR_MONSTRE, HAUTEUR_MONSTRE,
} from './plateforme/moteur.js';
import { creerCombats, ouvrirCombat, repondreCombat, pointsParcours, resultatParcours } from './plateforme/combat.js';
import { creerEntrees, toucheBas, toucheHaut, lire, vider, appuyer, largeurVue } from './plateforme/entrees.js';
import { creer, creerEntete, bonusVolant } from './ui-commun.js';
import { avatarSVG } from './avatar.js';
import * as audio from './audio.js';

const DELAI_BON = 900;
const DELAI_FAUX = 1400;
const DELAI_FIN = 1600;
const COULEURS_MONSTRES = ['#a855f7', '#ef4444', '#f97316', '#0ea5e9', '#22c55e', '#ec4899', '#eab308'];

// lancerPlateforme(app, jeu, reserve, { look, onFin(resultat), onQuitter })
export function lancerPlateforme(app, jeu, reserve, { look, onFin, onQuitter }) {
    const monde = creerMonde(NIVEAU_1, { vies: jeu.vies ?? 3 });
    const combats = creerCombats(reserve);
    const entrees = creerEntrees();
    const niveau = monde.niveau;
    let fini = false;
    let raf = null;
    let attente = null;
    let dernier = null;
    let cameraX = 0;
    let temps = 0;
    const disparitions = [];   // monstres vaincus : petite animation { x, y, couleur, t }

    // --- Construction de l'écran ---
    const ecran = creer('div', 'ecran jeu plateforme');
    ecran.style.setProperty('--couleur-jeu', jeu.couleur);
    const { entete, maison, progression, score } = creerEntete(jeu);
    const vies = creer('div', 'pastille vies');
    entete.insertBefore(vies, score);
    const zone = creer('div', 'plateforme-zone');
    const canvas = creer('canvas', 'plateforme-canvas');
    const ctx = canvas.getContext('2d');
    const aide = creer('div', 'plateforme-aide', '⬅️ ➡️ pour avancer · Espace ou ⬆️ pour sauter');
    const carte = creer('div', 'carte plateforme-question');
    carte.hidden = true;
    const bandeau = creer('div', 'plateforme-bandeau');
    bandeau.hidden = true;
    // Boutons à toucher (téléphone), posés sur le décor ; cachés pendant une question.
    const tactile = creer('div', 'plateforme-tactile');
    const BOUTONS_TACTILES = [
        { action: 'gauche', texte: '⬅️', classe: 'gauche' },
        { action: 'droite', texte: '➡️', classe: 'droite' },
        { action: 'saut', texte: '⬆️', classe: 'saut' },
    ];
    for (const { action, texte, classe } of BOUTONS_TACTILES) {
        const b = creer('button', `plateforme-tactile-btn ${classe}`, texte);
        b.type = 'button';
        b.setAttribute('aria-label', { gauche: 'Reculer', droite: 'Avancer', saut: 'Sauter' }[action]);
        const relacher = () => { appuyer(entrees, action, false); b.classList.remove('appuye'); };
        b.addEventListener('pointerdown', ev => {
            ev.preventDefault();
            audio.initAudio();
            b.setPointerCapture?.(ev.pointerId);
            appuyer(entrees, action, true);
            b.classList.add('appuye');
        });
        b.addEventListener('pointerup', relacher);
        b.addEventListener('pointercancel', relacher);
        b.addEventListener('lostpointercapture', relacher);
        b.addEventListener('contextmenu', ev => ev.preventDefault());   // appui long : pas de menu
        tactile.append(b);
    }
    zone.append(canvas, carte, bandeau, tactile);
    ecran.append(entete, zone, aide);

    // Mode tactile : écran tactile détecté, ou dès qu'un doigt touche l'écran.
    function passerTactile() {
        ecran.classList.add('tactile');
        aide.textContent = '⬅️ ➡️ pour avancer · ⬆️ pour sauter';
    }
    if (window.matchMedia?.('(any-pointer: coarse)').matches) passerTactile();
    const surToucher = ev => { if (ev.pointerType === 'touch') passerTactile(); };
    document.addEventListener('pointerdown', surToucher);
    app.replaceChildren(ecran);

    // Avatar : le SVG de la figurine, converti une fois en image.
    const imgAvatar = new Image();
    // Sans le carré de fond de la carte d'avatar : la figurine seule court dans le décor.
    const svgAvatar = avatarSVG(look, { taille: 120 }).replace(/<rect width="200" height="270"[^>]*\/>/, '');
    imgAvatar.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgAvatar)}`;

    // --- Taille du canvas (net sur écran haute densité) ---
    function redimensionner() {
        const largeur = zone.clientWidth || 800;
        // Hauteur : celle d'une vue de largeurVue() tuiles, sans dépasser l'écran (en-tête et aide compris).
        const place = Math.max(240, window.innerHeight - zone.getBoundingClientRect().top - 50);
        const vue = largeurVue(window.innerWidth, window.innerHeight);
        const hauteur = Math.round(Math.min(largeur * niveau.hauteur / vue, place));
        const dpr = window.devicePixelRatio || 1;
        canvas.style.height = `${hauteur}px`;
        canvas.width = Math.round(largeur * dpr);
        canvas.height = Math.round(hauteur * dpr);
    }
    redimensionner();
    window.addEventListener('resize', redimensionner);

    function majEntete() {
        const restantes = Math.max(0, monde.vies);
        const total = jeu.vies ?? 3;
        vies.textContent = '❤️'.repeat(restantes) + '🖤'.repeat(Math.max(0, total - restantes));
        progression.textContent = `🪙 ${monde.pieces}`;
        score.textContent = `⭐ ${pointsParcours(combats, monde)}`;
    }

    // --- Dessin ---
    function dessiner() {
        const echelle = canvas.height / niveau.hauteur;   // pixels par tuile dans le canvas
        const vue = canvas.width / echelle;
        const cible = monde.joueur.x + LARGEUR_JOUEUR / 2 - vue / 3;
        cameraX = Math.min(Math.max(cible, 0), niveau.largeur - vue);
        const X = x => (x - cameraX) * echelle;
        const Y = y => y * echelle;

        // Ciel
        const ciel = ctx.createLinearGradient(0, 0, 0, canvas.height);
        ciel.addColorStop(0, '#7dd3fc');
        ciel.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = ciel;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Collines au loin (défilement plus lent)
        ctx.fillStyle = '#86efac';
        for (let i = -1; i < 12; i++) {
            const cx = (i * 9 - cameraX * 0.4) * echelle;
            ctx.beginPath();
            ctx.ellipse(cx, Y(10), echelle * 5, echelle * 3, 0, Math.PI, 0);
            ctx.fill();
        }
        // Nuages
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        for (let i = 0; i < 10; i++) {
            const nx = ((i * 13 - cameraX * 0.2) % 130) * echelle;
            const ny = Y(1.2 + (i % 3) * 0.8);
            ctx.beginPath();
            ctx.arc(nx, ny, echelle * 0.6, 0, Math.PI * 2);
            ctx.arc(nx + echelle * 0.7, ny - echelle * 0.2, echelle * 0.7, 0, Math.PI * 2);
            ctx.arc(nx + echelle * 1.4, ny, echelle * 0.55, 0, Math.PI * 2);
            ctx.fill();
        }

        // Blocs : voûtes de pierre (partent du haut) ou sol/plateformes herbe + terre
        for (const b of niveau.blocs) {
            if (X(b.x + b.l) < 0 || X(b.x) > canvas.width) continue;
            if (b.y === 0) {
                ctx.fillStyle = '#78716c';
                ctx.fillRect(X(b.x), Y(b.y), b.l * echelle, b.h * echelle);
                ctx.save();
                ctx.beginPath();
                ctx.rect(X(b.x), Y(b.y), b.l * echelle, b.h * echelle);
                ctx.clip();
                ctx.fillStyle = '#a8a29e';
                for (let gx = 0; gx <= b.l; gx++) {
                    for (let gy = 0; gy < b.h; gy++) {
                        const dec = gy % 2 ? 0.5 : 0;
                        ctx.fillRect(X(b.x + gx - dec) + 2, Y(b.y + gy) + 2, echelle - 4, echelle - 4);
                    }
                }
                ctx.restore();
                ctx.fillStyle = '#57534e';
                ctx.fillRect(X(b.x), Y(b.y + b.h) - echelle * 0.15, b.l * echelle, echelle * 0.15);
            } else {
                ctx.fillStyle = '#a16207';
                ctx.fillRect(X(b.x), Y(b.y), b.l * echelle, b.h * echelle);
                ctx.fillStyle = '#22c55e';
                ctx.fillRect(X(b.x), Y(b.y), b.l * echelle, Math.min(b.h, 0.35) * echelle);
            }
        }

        // Drapeau
        const fx = X(niveau.drapeau.x);
        ctx.fillStyle = '#475569';
        ctx.fillRect(fx, Y(3), echelle * 0.15, Y(7));
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(fx + echelle * 0.15, Y(3));
        ctx.lineTo(fx + echelle * 1.6, Y(3.6));
        ctx.lineTo(fx + echelle * 0.15, Y(4.2));
        ctx.fill();

        // Pièces (qui tournent un peu)
        for (const p of monde.piecesRestantes) {
            const l = Math.abs(Math.cos(temps * 3 + p.x)) * 0.32 + 0.06;
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#ca8a04';
            ctx.lineWidth = echelle * 0.06;
            ctx.beginPath();
            ctx.ellipse(X(p.x + 0.5), Y(p.y + 0.5), echelle * l, echelle * 0.36, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        // Monstres : boules à yeux qui sautillent
        monde.monstres.forEach((m, i) => {
            if (!m.vivant) return;
            dessinerMonstre(X(m.x), Y(m.y), echelle, COULEURS_MONSTRES[i % COULEURS_MONSTRES.length], m.sens, i);
        });
        for (const d of disparitions) {
            const f = Math.min(1, d.t / 0.5);
            ctx.globalAlpha = 1 - f;
            dessinerMonstre(X(d.x), Y(d.y) - f * echelle, echelle * (1 + f), d.couleur, 1, 0);
            ctx.globalAlpha = 1;
        }

        // Joueur
        const j = monde.joueur;
        const rebond = j.auSol && j.vx !== 0 ? Math.abs(Math.sin(temps * 14)) * 0.12 : 0;
        const h = HAUTEUR_JOUEUR * echelle;
        const w = h * 0.75;
        const px = X(j.x + LARGEUR_JOUEUR / 2) - w / 2;
        const py = Y(j.y - rebond);
        if (imgAvatar.complete && imgAvatar.naturalWidth) {
            ctx.save();
            if (j.vx < 0) { ctx.translate(px + w, py); ctx.scale(-1, 1); ctx.drawImage(imgAvatar, 0, 0, w, h); }
            else ctx.drawImage(imgAvatar, px, py, w, h);
            ctx.restore();
        } else {
            ctx.fillStyle = '#ec4899';
            ctx.fillRect(X(j.x), py, LARGEUR_JOUEUR * echelle, h);
        }
    }

    function dessinerMonstre(x, y, echelle, couleur, sens, i) {
        const w = LARGEUR_MONSTRE * echelle;
        const h = HAUTEUR_MONSTRE * echelle;
        const saut = Math.abs(Math.sin(temps * 5 + i)) * echelle * 0.1;
        const cx = x + w / 2;
        const cy = y + h * 0.58 - saut;
        ctx.fillStyle = couleur;
        ctx.beginPath();
        ctx.ellipse(cx, cy, w * 0.55, h * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        // petites cornes
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.35, cy - h * 0.3);
        ctx.lineTo(cx - w * 0.2, cy - h * 0.55);
        ctx.lineTo(cx - w * 0.05, cy - h * 0.35);
        ctx.moveTo(cx + w * 0.05, cy - h * 0.35);
        ctx.lineTo(cx + w * 0.2, cy - h * 0.55);
        ctx.lineTo(cx + w * 0.35, cy - h * 0.3);
        ctx.fill();
        // yeux
        for (const dx of [-0.18, 0.18]) {
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(cx + dx * w, cy - h * 0.1, w * 0.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#111827';
            ctx.beginPath();
            ctx.arc(cx + dx * w + sens * w * 0.05, cy - h * 0.08, w * 0.07, 0, Math.PI * 2);
            ctx.fill();
        }
        // bouche
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = echelle * 0.05;
        ctx.beginPath();
        ctx.arc(cx, cy + h * 0.08, w * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
    }

    // --- Boucle ---
    function boucle(t) {
        if (fini) return;
        const dt = dernier === null ? 0 : (t - dernier) / 1000;
        dernier = t;
        temps += dt;
        for (const d of disparitions) d.t += dt;
        while (disparitions.length && disparitions[0].t > 0.5) disparitions.shift();
        const avant = monde.mode;
        if (carte.hidden) pas(monde, lire(entrees), dt);   // figé tant que la question est affichée
        if (avant === 'jeu' && monde.mode === 'combat') ouvrirQuestion();
        if (monde.mode === 'fini') terminer();
        majEntete();
        dessiner();
        raf = requestAnimationFrame(boucle);
    }

    // --- Combat ---
    let debutQuestion = 0;
    let boutons = [];

    function ouvrirQuestion() {
        vider(entrees);
        const q = ouvrirCombat(combats, rangMonstre(monde, monde.combat));
        if (!q) return;   // réserve vide (n'arrive pas) : le combat reste figé
        afficherQuestion(q);
    }

    function afficherQuestion(q) {
        carte.replaceChildren();
        const titre = creer('div', 'plateforme-question-titre', '👾 Le monstre attaque !');
        const consigne = creer('div', 'consigne', q.consigne);
        carte.append(titre);
        if (q.sousConsigne) carte.append(creer('div', 'consigne-aide', q.sousConsigne));
        carte.append(consigne);
        if (q.visuelSVG) {
            // SVG généré par nous (horloge) : aucune donnée de l'utilisatrice, innerHTML sans risque.
            const svg = creer('div', 'visuel-svg');
            svg.innerHTML = q.visuelSVG;
            carte.append(svg);
        } else if (q.visuel) {
            carte.append(creer('div', 'visuel-emoji', q.visuel));
        }
        const choix = creer('div', 'choix');
        boutons = q.choix.map((c, i) => {
            const b = creer('button', 'choix-btn');
            b.append(creer('span', 'touche', String(i + 1)), creer('span', 'choix-texte', c.texte));
            b.addEventListener('click', () => choisir(i));
            return b;
        });
        choix.append(...boutons);
        const message = creer('div', 'message');
        carte.append(choix, message);
        carte.hidden = false;
        debutQuestion = performance.now();
    }

    function choisir(i) {
        if (fini || carte.hidden || attente) return;
        audio.initAudio();
        const idx = monde.combat;   // le monstre combattu (avant que la réponse ne l'efface)
        const r = repondreCombat(combats, monde, i, performance.now() - debutQuestion);
        if (!r) return;
        boutons.forEach(b => { b.disabled = true; });
        const message = carte.querySelector('.message');
        if (r.juste) {
            boutons[i].classList.add('correct');
            audio.sfxBon();
            message.textContent = 'Bravo ! Le monstre est battu ! 🎉';
            message.className = 'message bon';
            bonusVolant(ecran, boutons[i], r.points);
        } else {
            boutons[i].classList.add('faux');
            if (r.bonneIndex >= 0) boutons[r.bonneIndex].classList.add('correct');
            audio.sfxFaux();
            message.textContent = 'Aïe ! Tu perds une vie 💔';
            message.className = 'message faux';
        }
        majEntete();
        attente = setTimeout(() => {
            attente = null;
            if (fini) return;
            if (r.juste) {
                // Le monstre vaincu s'envole en disparaissant.
                const m = monde.monstres[idx];
                if (m) disparitions.push({ x: m.x, y: m.y, couleur: COULEURS_MONSTRES[idx % COULEURS_MONSTRES.length], t: 0 });
                carte.hidden = true;
                vider(entrees);
            } else if (monde.mode === 'combat' && combats.question) {
                afficherQuestion(combats.question);
            } else {
                carte.hidden = true;
            }
        }, r.juste ? DELAI_BON : DELAI_FAUX);
    }

    // --- Clavier ---
    function surToucheBas(ev) {
        if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
        if (!carte.hidden) {
            const n = Number(ev.key);
            if (!ev.repeat && n >= 1 && n <= boutons.length) choisir(n - 1);
            if (ev.key === ' ' || ev.key.startsWith('Arrow')) ev.preventDefault();
            return;
        }
        if (toucheBas(entrees, ev.key)) ev.preventDefault();
    }
    function surToucheHaut(ev) {
        if (toucheHaut(entrees, ev.key)) ev.preventDefault();
    }
    document.addEventListener('keydown', surToucheBas);
    document.addEventListener('keyup', surToucheHaut);
    const surFlou = () => vider(entrees);
    window.addEventListener('blur', surFlou);

    function fermer() {
        fini = true;
        cancelAnimationFrame(raf);
        clearTimeout(attente);
        document.removeEventListener('keydown', surToucheBas);
        document.removeEventListener('keyup', surToucheHaut);
        window.removeEventListener('blur', surFlou);
        window.removeEventListener('resize', redimensionner);
        document.removeEventListener('pointerdown', surToucher);
    }

    function terminer() {
        if (fini) return;
        fermer();
        majEntete();
        dessiner();
        const gagne = monde.gagne === true;
        bandeau.textContent = gagne ? '🏁 Bravo, tu as fini le parcours !' : 'Oh non ! Plus de vies 💔';
        bandeau.className = `plateforme-bandeau ${gagne ? 'bon' : 'faux'}`;
        bandeau.hidden = false;
        carte.hidden = true;
        setTimeout(() => onFin(resultatParcours(combats, monde)), DELAI_FIN);
    }

    maison.addEventListener('click', () => {
        audio.sfxClic();
        fermer();
        onQuitter();
    });

    majEntete();
    raf = requestAnimationFrame(boucle);
}
