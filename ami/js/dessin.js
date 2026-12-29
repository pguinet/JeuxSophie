// La feuille où l'on dessine, et tout ce qui réutilise ces traits.
export const COULEURS = ['#1c1a22', '#a3201d', '#23508f', '#2d6b3a'];

/** Trace les traits (coordonnées 0..1) dans un rectangle. */
export function tracer(ctx, traits, x, y, w, h, { tremble = 0, coule = 0, epais = 1 } = {}) {
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    const bruit = () => (Math.random() - 0.5) * tremble * w;
    for (const t of traits) {
        ctx.strokeStyle = ctx.fillStyle = t.couleur;
        ctx.lineWidth = Math.max(1, w * 0.018 * epais);
        ctx.beginPath();
        t.points.forEach(([px, py], i) => {
            const X = x + px * w + bruit(), Y = y + py * h + bruit();
            if (i) ctx.lineTo(X, Y); else { ctx.moveTo(X, Y); ctx.lineTo(X + 0.1, Y); }
        });
        ctx.stroke();
        if (!coule) continue;
        ctx.lineWidth *= 0.45;
        for (let i = 0; i < t.points.length; i += 7) {
            if (Math.random() > 0.55) continue;
            const [px, py] = t.points[i];
            ctx.beginPath();
            ctx.moveTo(x + px * w, y + py * h);
            ctx.lineTo(x + px * w, y + py * h + Math.random() * coule * h);
            ctx.stroke();
        }
    }
    ctx.restore();
}

/** Feuille déchirée portant le dessin : le « corps » de l'ami. */
export function feuilleVivante(traits, pages) {
    const cv = document.createElement('canvas');
    cv.width = 384; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.beginPath();
    const bord = [];
    for (let i = 0; i <= 12; i++) bord.push([i / 12, 0]);
    for (let i = 1; i <= 16; i++) bord.push([1, i / 16]);
    for (let i = 11; i >= 0; i--) bord.push([i / 12, 1]);
    for (let i = 15; i > 0; i--) bord.push([0, i / 16]);
    bord.forEach(([u, v]) => ctx.lineTo(
        12 + u * 360 + (Math.random() - 0.5) * 22, 12 + v * 488 + (Math.random() - 0.5) * 22));
    ctx.closePath();
    ctx.fillStyle = '#d9d0b8';
    ctx.fill();
    ctx.clip();
    for (let i = 0; i < 26; i++) { // plis et taches
        ctx.strokeStyle = `rgba(60,45,30,${Math.random() * 0.22})`;
        ctx.lineWidth = 1 + Math.random() * 3;
        ctx.beginPath();
        ctx.moveTo(Math.random() * 384, Math.random() * 512);
        ctx.lineTo(Math.random() * 384, Math.random() * 512);
        ctx.stroke();
    }
    tracer(ctx, traits, 24, 24, 336, 448, { tremble: 0.006 + pages * 0.003, coule: 0.06 + pages * 0.05, epais: 1.3 });
    return cv;
}

/** Affiche la feuille à dessiner ; promesse des traits. `modele` = dessin déjà présent. */
export function demanderDessin(racine, titre, modele = null) {
    return new Promise((fini) => {
        const boite = document.createElement('div');
        boite.className = 'atelier';
        const h = document.createElement('h2');
        h.textContent = titre;
        const cv = document.createElement('canvas');
        const largeur = modele ? 1200 : 600;
        cv.width = largeur; cv.height = 800;
        cv.style.aspectRatio = `${largeur} / 800`;
        const barre = document.createElement('div');
        barre.className = 'barre';
        boite.append(h, cv, barre);
        racine.append(boite);

        const ctx = cv.getContext('2d');
        const traits = [];
        let trait = null, couleur = COULEURS[0];
        // Avec un modèle, la feuille est double : lui à gauche, son ami à droite.
        const x0 = modele ? 600 : 0;
        const peindre = () => {
            ctx.fillStyle = '#e8e0ca';
            ctx.fillRect(0, 0, largeur, 800);
            if (modele) tracer(ctx, modele, 0, 0, 600, 800);
            tracer(ctx, traits, x0, 0, 600, 800);
        };
        peindre();
        const point = (e) => {
            const r = cv.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width * largeur - x0;
            return [Math.max(0, Math.min(1, x / 600)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
        };
        cv.onpointerdown = (e) => {
            try { cv.setPointerCapture(e.pointerId); } catch { /* pointeur simulé */ }
            trait = { couleur, points: [point(e)] };
            traits.push(trait); ok.disabled = false; peindre();
        };
        cv.onpointermove = (e) => { if (trait) { trait.points.push(point(e)); peindre(); } };
        cv.onpointerup = cv.onpointercancel = () => { trait = null; };

        const bouton = (texte, action) => {
            const b = document.createElement('button');
            b.textContent = texte;
            b.onclick = action;
            barre.append(b);
            return b;
        };
        const pastilles = COULEURS.map((c) => {
            const b = bouton('', () => {
                couleur = c;
                pastilles.forEach((p) => p.classList.toggle('choisie', p === b));
            });
            b.className = 'pastille';
            b.style.background = c;
            b.setAttribute('aria-label', 'Couleur');
            return b;
        });
        pastilles[0].classList.add('choisie');
        bouton('Recommencer', () => { traits.length = 0; ok.disabled = true; peindre(); });
        const ok = bouton('J’ai fini', () => { boite.remove(); fini(traits); });
        ok.disabled = true;
    });
}
