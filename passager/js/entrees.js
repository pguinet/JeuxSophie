// Clavier (flèches ou Z Q S D) et boutons à toucher.
export class Entrees {
    constructor(actions) {
        this.t = new Set(); this.actif = false;
        addEventListener('keydown', (e) => {
            if (e.target instanceof HTMLInputElement) return;
            if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
            if (!e.repeat) actions[{ KeyC: 'camera', KeyR: 'replacer', KeyF: 'phares', KeyE: 'agir', Enter: 'agir', Escape: 'pause', KeyH: 'klaxon' }[e.code]]?.();
            this.t.add(e.code);
        });
        addEventListener('keyup', (e) => this.t.delete(e.code)); addEventListener('blur', () => this.t.clear());
        for (const b of document.querySelectorAll('[data-touche]')) {
            const c = b.dataset.touche, non = () => this.t.delete(c);
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (actions[c]) actions[c](); else this.t.add(c); }); b.addEventListener('pointerup', non); b.addEventListener('pointercancel', non);
        }
    }
    commande() {
        const o = (...c) => (c.some((x) => this.t.has(x)) ? 1 : 0); if (!this.actif) return { gaz: 0, frein: 0, dir: 0, main: false };
        return { gaz: o('ArrowUp', 'KeyW', 'KeyZ'), frein: o('ArrowDown', 'KeyS'), dir: o('ArrowRight', 'KeyD') - o('ArrowLeft', 'KeyA', 'KeyQ'), main: !!o('Space') };
    }
}
