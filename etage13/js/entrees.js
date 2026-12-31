// Clavier + souris, ou doigts sur écran tactile.
export class Entrees {
    constructor(canvas, { lampe, action, pause, sac, boire, choisir, defiler }) {
        this.touches = new Set();
        this.yaw = 0; this.pitch = 0;
        this.stick = { x: 0, y: 0 };
        this.actif = false;
        this.canvas = canvas;
        addEventListener('keydown', (e) => {
            if ((e.code === 'KeyI' || e.code === 'Tab') && !e.repeat && sac()) { e.preventDefault(); return; }
            if (!this.actif) return;
            if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
            if (!e.repeat && e.code === 'KeyF') lampe();
            if (!e.repeat && e.code === 'KeyC') boire();
            const rang = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
            if (rang && !e.repeat) choisir((Number(rang[1]) + 9) % 10);
            if (!e.repeat && (e.code === 'KeyE' || e.code === 'Space')) action();
            this.touches.add(e.code);
        });
        addEventListener('keyup', (e) => this.touches.delete(e.code));
        let cran = 0; // une seule case à la fois, même avec un pavé tactile
        addEventListener('wheel', (e) => { if (this.actif && e.deltaY && e.timeStamp - cran > 120) { cran = e.timeStamp; defiler(Math.sign(e.deltaY)); } }, { passive: true });
        addEventListener('blur', () => this.touches.clear());
        document.addEventListener('pointerlockchange', () => {
            if (!document.pointerLockElement && this.actif) pause();
        });
        const doigts = new Map();
        canvas.addEventListener('pointerdown', (e) => {
            if (!this.actif) return;
            if (document.pointerLockElement) { action(); return; }
            if (e.pointerType === 'mouse') this.verrouiller();
            doigts.set(e.pointerId, { x: e.clientX, y: e.clientY, marche: e.pointerType !== 'mouse' && e.clientX < innerWidth / 2 });
        });
        addEventListener('pointermove', (e) => {
            if (!this.actif) return;
            if (document.pointerLockElement) { this.tourner(e.movementX, e.movementY, 0.0022); return; }
            const d = doigts.get(e.pointerId);
            if (!d) return;
            if (d.marche) {
                this.stick.x = Math.max(-1, Math.min(1, (e.clientX - d.x) / 60));
                this.stick.y = Math.max(-1, Math.min(1, (e.clientY - d.y) / 60));
            } else { this.tourner(e.clientX - d.x, e.clientY - d.y, 0.005); d.x = e.clientX; d.y = e.clientY; }
        });
        const lacher = (e) => {
            if (doigts.get(e.pointerId)?.marche) this.stick.x = this.stick.y = 0;
            doigts.delete(e.pointerId);
        };
        addEventListener('pointerup', lacher);
        addEventListener('pointercancel', lacher);
    }

    verrouiller() {
        if (document.pointerLockElement || matchMedia('(pointer: coarse)').matches) return;
        // Refus possible (navigateur, délai) : on regarde alors en glissant la souris.
        try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* idem */ }
    }

    tourner(dx, dy, k) {
        this.yaw -= dx * k;
        this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - dy * k));
    }

    /** Déplacement voulu : x = droite, y = avant, longueur <= 1. */
    direction() {
        const t = (...codes) => codes.some((c) => this.touches.has(c)) ? 1 : 0;
        let x = t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft') + this.stick.x;
        let y = t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown') - this.stick.y;
        const n = Math.hypot(x, y);
        if (n > 1) { x /= n; y /= n; }
        const court = t('ShiftLeft', 'ShiftRight') === 1 || Math.hypot(this.stick.x, this.stick.y) > 0.95;
        return { x, y, court: court && n > 0.1, bouge: n > 0.1 };
    }
}
