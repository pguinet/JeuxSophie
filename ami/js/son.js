// Tous les sons sont fabriqués par le navigateur (aucun fichier audio).
let ctx = null, sortie, bruitBuf, spatial;

export function demarrerSon() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext();
    const limite = ctx.createDynamicsCompressor(); // évite les sons trop forts
    limite.threshold.value = -14; limite.ratio.value = 14;
    sortie = ctx.createGain();
    sortie.gain.value = 0.6;
    sortie.connect(limite).connect(ctx.destination);
    bruitBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = bruitBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    spatial = ctx.createPanner();
    spatial.panningModel = 'HRTF';
    spatial.refDistance = 1.5; spatial.rolloffFactor = 1.3;
    spatial.connect(sortie);
    // Nappe grave et vent
    for (const f of [41, 43.5, 61.7]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = f; g.gain.value = 0.09;
        o.connect(g).connect(sortie); o.start();
    }
    const vent = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    vent.buffer = bruitBuf; vent.loop = true;
    f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 3; g.gain.value = 0.06;
    lfo.frequency.value = 0.07; lg.gain.value = 170;
    lfo.connect(lg).connect(f.frequency); lfo.start();
    vent.connect(f).connect(g).connect(sortie); vent.start();
}

function enveloppe(volume, duree, attaque = 0.005) {
    const g = ctx.createGain(), t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + attaque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    return g;
}
function souffle(freq, volume, duree, cible = sortie, q = 1, attaque) {
    if (!ctx) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = bruitBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    s.connect(f).connect(enveloppe(volume, duree, attaque)).connect(cible);
    s.start(0, Math.random()); s.stop(ctx.currentTime + duree);
}
function note(freq, volume, duree, type = 'sine', vers = freq, cible = sortie) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = type; o.frequency.value = freq;
    o.frequency.exponentialRampToValueAtTime(vers, ctx.currentTime + duree);
    o.connect(enveloppe(volume, duree)).connect(cible);
    o.start(); o.stop(ctx.currentTime + duree);
}

/** Place l'oreille du joueur et la source des pas de l'ami. */
export function placerSons(joueur, yaw, ami) {
    if (!ctx) return;
    const e = ctx.listener, dx = -Math.sin(yaw), dz = -Math.cos(yaw);
    if (e.positionX) {
        e.positionX.value = joueur.x; e.positionZ.value = joueur.z;
        e.forwardX.value = dx; e.forwardY.value = 0; e.forwardZ.value = dz;
    } else { e.setPosition(joueur.x, 0, joueur.z); e.setOrientation(dx, 0, dz, 0, 1, 0); }
    spatial.positionX.value = ami.x; spatial.positionZ.value = ami.z;
}
export const monPas = () => souffle(130, 0.35, 0.13);
export const pasPapier = () => {
    if (!ctx) return;
    for (let i = 0; i < 4; i++) setTimeout(() => souffle(1800 + Math.random() * 3000, 1.1, 0.09, spatial, 1.5), i * 35);
    note(70, 0.7, 0.16, 'sine', 45, spatial);
};
export const respire = () => souffle(700, 0.9, 1.5, spatial, 2, 0.7);
export const coeur = (v) => { note(62, v, 0.17, 'sine', 38); setTimeout(() => note(54, v * 0.7, 0.17, 'sine', 34), 190); };
export const clic = () => souffle(2600, 0.3, 0.04);
export const papier = () => { for (let i = 0; i < 6; i++) setTimeout(() => souffle(3000 + Math.random() * 2500, 0.3, 0.07), i * 45); };
export const porte = () => { note(85, 1, 0.5, 'triangle', 32); souffle(190, 1, 0.35); };
export const grincement = () => note(210 + Math.random() * 120, 0.05, 1.6, 'sawtooth', 330 + Math.random() * 200);
export const repere = () => { for (const f of [233, 247, 370]) note(f, 0.13, 1.7, 'sawtooth', f * 1.35); };
export const sursaut = () => {
    for (const f of [311, 329, 466, 622, 659]) note(f, 0.28, 1.2, 'sawtooth', f * 0.6);
    souffle(1500, 1, 0.8, sortie, 0.5); note(90, 1, 0.9, 'triangle', 28);
};
export const boiteMusique = (juste = false) => {
    [659, 784, 659, 523, 587, 494].forEach((f, i) =>
        setTimeout(() => note(f * (juste ? 1 : 0.97 + Math.random() * 0.05), 0.13, 1.3), i * (juste ? 380 : 430)));
};
