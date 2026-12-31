// Bruitages fabriqués par le navigateur ; voix enregistrées dans audio/ (tools/gen-voix.sh).
let ctx = null, sortie, bruitBuf, spatial;

let dos, nappe, fort, loin;
const voixPretes = new Map();
const VOIX = ['lui1', 'lui2', 'lui3', 'lui4', 'lui5', 'lui6', 'enfant1', 'enfant2', 'enfant3', 'tel1', 'tel2'];
export function demarrerSon() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext();
    const limite = ctx.createDynamicsCompressor(); // évite les sons trop forts
    limite.threshold.value = -14; limite.ratio.value = 14;
    sortie = ctx.createGain();
    sortie.gain.value = 0.6;
    sortie.connect(limite).connect(ctx.destination);
    fort = ctx.createGain(); fort.gain.value = 0.95; fort.connect(limite); // cris : échappent au silence
    // Écho d'un grand couloir vide
    const echo = ctx.createConvolver(), n = ctx.sampleRate * 3, imp = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const q = imp.getChannelData(c); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * Math.exp(-4.5 * i / n) * (i < 900 ? i / 900 : 1); }
    echo.buffer = imp;
    const envoi = ctx.createGain(); envoi.gain.value = 0.22;
    sortie.connect(envoi).connect(echo).connect(limite);
    loin = ctx.createGain(); loin.gain.value = 0.8; loin.connect(echo);
    fort.connect(envoi);
    for (const nom of VOIX) {
        fetch(`audio/${nom}.ogg`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => voixPretes.set(nom, b)).catch(() => { /* le jeu marche sans les voix */ });
    }
    bruitBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = bruitBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    spatial = ctx.createPanner();
    spatial.panningModel = 'HRTF';
    spatial.refDistance = 1.5; spatial.rolloffFactor = 1.3;
    spatial.connect(sortie);
    dos = ctx.createPanner(); // juste derrière la joueuse
    dos.panningModel = 'HRTF'; dos.connect(sortie);
    // Accord dissonant qui monte avec la tension
    nappe = ctx.createGain(); nappe.gain.value = 0; nappe.connect(sortie);
    for (const [fr, tr] of [[110, 0.13], [116.5, 0.17], [155.6, 0.09], [233, 0.21], [247, 0.11]]) {
        const o = ctx.createOscillator(), v = ctx.createGain(), l = ctx.createOscillator(), lv = ctx.createGain();
        o.frequency.value = fr; v.gain.value = 0.05; l.frequency.value = tr; lv.gain.value = 0.045;
        l.connect(lv).connect(v.gain); o.connect(v).connect(nappe); o.start(); l.start();
    }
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
    dos.positionX.value = joueur.x - dx * 1.3; dos.positionZ.value = joueur.z - dz * 1.3;
    spatial.positionX.value = ami.x; spatial.positionZ.value = ami.z;
}
export const monPas = () => souffle(130, 0.35, 0.13);
export const pasLui = () => {
    if (!ctx) return;
    for (let i = 0; i < 4; i++) setTimeout(() => souffle(500 + Math.random() * 700, 0.5, 0.06, spatial, 1.5), i * 12);
    note(95, 1.6, 0.18, 'triangle', 45, spatial);
};
export const respire = () => souffle(700, 0.9, 1.5, spatial, 2, 0.7);
export const coeur = (v) => { note(62, v, 0.17, 'sine', 38); setTimeout(() => note(54, v * 0.7, 0.17, 'sine', 34), 190); };
export const clic = () => souffle(2600, 0.3, 0.04);
/** Le café qui coule : filet d'eau dont le son monte à mesure que la tasse se remplit. */
let coule = null;
export function verser(duree) {
    if (!ctx) return;
    stopVerser();
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = bruitBuf; s.loop = true;
    for (const [de, a, q, v] of [[420, 1050, 5, 0.5], [1500, 2600, 3, 0.16]]) {
        const f = ctx.createBiquadFilter(), k = ctx.createGain(); f.type = 'bandpass'; f.Q.value = q; k.gain.value = v;
        f.frequency.setValueAtTime(de, t); for (let i = 1; i < duree * 20; i++) f.frequency.linearRampToValueAtTime((de + (a - de) * i / duree / 20) * (0.9 + Math.random() * 0.2), t + i / 20);
        s.connect(f).connect(k).connect(g);
    }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.4); g.gain.setValueAtTime(0.9, t + duree - 0.35); g.gain.linearRampToValueAtTime(0, t + duree);
    g.connect(sortie); s.start(); s.stop(t + duree);
    coule = g;
}
export function stopVerser() { if (coule) { coule.disconnect(); coule = null; } }
export const gorgee = () => {
    souffle(2300, 0.5, 0.45, sortie, 3, 0.3); // on aspire
    for (const [t, f] of [[520, 210], [660, 170]]) setTimeout(() => { note(f, 0.5, 0.11, 'sine', f * 1.9); souffle(420, 0.4, 0.08); }, t);
    setTimeout(() => souffle(850, 0.35, 0.8, sortie, 1.2, 0.25), 1150); // ahhh…
};
/** Fermeture éclair du sac. */
export const fermeture = (ouvre) => { for (let i = 0; i < 16; i++) setTimeout(() => souffle(1700 + (ouvre ? i : 16 - i) * 130, 0.3, 0.03, sortie, 4), i * 17); };
export const ranger = (volume = 1) => { souffle(700, 0.4 * volume, 0.16, sortie, 0.8); if (volume < 1) return; note(660, 0.07, 0.2); setTimeout(() => note(990, 0.07, 0.35), 90); };
export const papier = () => { for (let i = 0; i < 6; i++) setTimeout(() => souffle(3000 + Math.random() * 2500, 0.3, 0.07), i * 45); };
export const porte = () => { note(85, 1, 0.5, 'triangle', 32); souffle(190, 1, 0.35); };
export const grincement = () => note(210 + Math.random() * 120, 0.05, 1.6, 'sawtooth', 330 + Math.random() * 200);
export const repere = () => { for (const f of [233, 247, 370]) note(f, 0.13, 1.7, 'sawtooth', f * 1.35); };
/** Hurlement : plusieurs gorges désaccordées, saturées, à travers des formants. */
function hurler(volume, duree, cible) {
    if (!ctx) return;
    const env = enveloppe(volume, duree, 0.012), t = ctx.currentTime, sature = ctx.createWaveShaper();
    sature.curve = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i / 256 - 1) * 5));
    sature.connect(env).connect(cible);
    const formants = [[1050, 5, 1], [1750, 7, 0.9], [3100, 8, 0.7], [4300, 9, 0.35]].map(([fq, q, g]) => {
        const b = ctx.createBiquadFilter(), v = ctx.createGain();
        b.type = 'bandpass'; b.frequency.setValueAtTime(fq * 0.75, t); b.frequency.linearRampToValueAtTime(fq, t + 0.12); b.frequency.linearRampToValueAtTime(fq * 0.8, t + duree);
        b.Q.value = q; v.gain.value = g * 1.6; b.connect(v).connect(sature);
        return b;
    });
    for (const f of [540, 571, 813, 1094, 1131]) {
        const o = ctx.createOscillator(), pas = 0.03;
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.6, t);
        for (let k = pas; k < duree; k += pas) { // voix qui déraille
            const courbe = 0.95 + 0.35 * Math.sin(Math.min(1, k / duree * 1.4) * Math.PI) - 0.3 * k / duree;
            o.frequency.linearRampToValueAtTime(f * courbe * (0.95 + Math.random() * 0.1), t + k);
        }
        for (const b of formants) o.connect(b);
        o.start(); o.stop(t + duree);
    }
    const s = ctx.createBufferSource(); s.buffer = bruitBuf; s.loop = true;
    for (const b of formants) s.connect(b);
    s.start(); s.stop(t + duree);
}
export const sursaut = () => {
    hurler(0.85, 1.7, fort ?? sortie);
    note(120, 1, 1.4, 'sine', 24, fort); souffle(2600, 0.8, 0.5, fort, 0.4); souffle(120, 1, 0.8, fort, 0.6);
    for (const f of [1480, 1567, 2093, 2217]) note(f, 0.1, 1.3, 'sawtooth', f * 1.12, fort);
};
export const criLointain = () => hurler(0.35, 2.2, loin);
/** Coupe toute l'ambiance : le vide juste avant le cri. */
export function silence(duree) {
    if (!ctx) return;
    const g = sortie.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.02, t + 0.06); g.setValueAtTime(0.02, t + duree); g.linearRampToValueAtTime(0.6, t + duree + 2.5);
}
/** Râle de gorge : des claquements irréguliers qui résonnent, comme un dernier souffle. */
export function rale(cible = dos, volume = 1, duree = 2.2) {
    if (!ctx) return;
    const sr = ctx.sampleRate, buf = ctx.createBuffer(1, sr * duree, sr), d = buf.getChannelData(0);
    for (let t = 0.02; t < duree - 0.05;) {
        const force = Math.sin(Math.PI * t / duree) * (0.5 + Math.random() * 0.5), debut = Math.floor(t * sr);
        const ton = 0.9 + Math.random() * 0.2;
        for (let i = 0; i < sr * 0.03 && debut + i < d.length; i++) {
            const x = i / sr, e = Math.exp(-x * 190);
            d[debut + i] += force * e * (Math.sin(6.283 * 520 * ton * x) + 0.7 * Math.sin(6.283 * 1150 * ton * x) + 0.4 * Math.sin(6.283 * 2600 * x) + (Math.random() - 0.5) * 0.5) * 0.5;
        }
        t += (0.028 + 0.03 * t / duree) * (0.6 + Math.random() * 0.9);
    }
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf; g.gain.value = volume; s.connect(g).connect(cible); s.start();
}
/** Violons qui glissent vers l'aigu, tous faux. */
export function violons(duree = 5) {
    if (!ctx) return;
    const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 3200;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + duree * 0.92); g.gain.linearRampToValueAtTime(0, t + duree);
    f.connect(g); g.connect(sortie); g.connect(loin);
    for (let i = 0; i < 12; i++) {
        const o = ctx.createOscillator(), v = ctx.createGain(), base = 420 + i * 37 + Math.random() * 25;
        o.type = 'sawtooth'; v.gain.value = 0.12;
        o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * (1.5 + Math.random() * 0.8), t + duree);
        o.connect(v).connect(f); o.start(); o.stop(t + duree);
    }
}
/** Métal traîné sur du béton. */
export function metal() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const f of [310, 743, 1187, 1930, 2741]) {
        const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), e = enveloppe(1.4, 2.8, 0.7);
        s.buffer = bruitBuf; s.loop = true; b.type = 'bandpass'; b.Q.value = 70; b.frequency.setValueAtTime(f, t);
        for (let k = 0.1; k < 2.8; k += 0.1) b.frequency.linearRampToValueAtTime(f * (1 + 0.12 * k + (Math.random() - 0.5) * 0.08), t + k);
        s.connect(b).connect(e).connect(loin); s.start(); s.stop(t + 2.8);
    }
}
export const troisCoups = () => { for (let i = 0; i < 3; i++) setTimeout(() => { note(72, 1.6, 0.3, 'sine', 40, loin); souffle(230, 2, 0.14, loin); }, i * 620); };
/** Un enfant rit, quelque part. */
export const rire = () => { for (let i = 0; i < 8; i++) setTimeout(() => {
    if (!ctx) return;
    const o = ctx.createOscillator(), e = enveloppe(0.8, 0.13, 0.02), f = 560 - i * 18 + Math.random() * 40;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.15, ctx.currentTime); o.frequency.linearRampToValueAtTime(f * 0.85, ctx.currentTime + 0.13);
    for (const [fq, q] of [[950, 6], [1500, 8], [3000, 8]]) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = q; o.connect(b).connect(e); }
    e.connect(loin); o.start(); o.stop(ctx.currentTime + 0.14);
}, i * 165 + Math.random() * 25); };
/** Voix enregistrée. lieu : 'dos', 'loin' ou 'pres'. */
export function voix(nom, lieu = 'dos', volume = 1) {
    const buffer = voixPretes.get(nom);
    if (!ctx || !buffer) return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffer; g.gain.value = volume;
    s.connect(g).connect({ dos, loin, pres: sortie }[lieu]); s.start();
}
export const boiteMusique = (juste = false) => {
    [659, 784, 659, 523, 587, 494].forEach((f, i) =>
        setTimeout(() => note(f * (juste ? 1 : 0.97 + Math.random() * 0.05), 0.13, 1.3), i * (juste ? 380 : 430)));
};
export const sonnerie = () => { for (let i = 0; i < 12; i++) setTimeout(() => note(i % 2 ? 880 : 1050, 0.16, 0.07, 'square'), i * 60); };
export const bip = (f = 900) => note(f, 0.12, 0.12, 'square');
export const fait = () => { note(440, 0.1, 0.25); setTimeout(() => note(587, 0.1, 0.4), 120); };
export const metro = () => { souffle(240, 1, 5, sortie, 0.8, 3); note(48, 0.6, 5, 'sawtooth', 70); };
export const panne = () => { note(120, 0.5, 0.9, 'sawtooth', 28); souffle(900, 0.4, 0.15); };
export const tension = (v) => { if (nappe) nappe.gain.setTargetAtTime(v, ctx.currentTime, 1.5); };
export const pasDerriere = () => { for (const t of [250, 720]) setTimeout(() => { souffle(170, 2, 0.15, dos); note(80, 1.2, 0.14, 'triangle', 45, dos); }, t); };
export const souffleCou = () => { souffle(900, 1.1, 1.3, dos, 1.5, 0.8); };
export const gresille = () => { for (let i = 0; i < 9; i++) setTimeout(() => souffle(4200, 0.18, 0.04), i * 55 + Math.random() * 40); };
export const gratte = () => { for (let i = 0; i < 6; i++) setTimeout(() => souffle(2400 + Math.random() * 900, 0.7, 0.13, dos, 5), i * 170); };
export const fredonner = () => [392, 466, 440, 392, 370, 392].forEach((f, i) => setTimeout(() => { note(f, 0.09, 0.75, 'sine', f * 0.985, dos ?? sortie); note(f * 1.007, 0.05, 0.75, 'triangle', f, dos ?? sortie); }, i * 620));
/** Chuchotement incompréhensible ; et, si une voix installée le permet, le prénom. */
export function chuchoter(prenom = '') {
    for (let i = 0; i < 9; i++) setTimeout(() => souffle(1400 + Math.random() * 2600, 0.9, 0.08 + Math.random() * 0.12, dos ?? sortie, 4, 0.03), i * 130 + Math.random() * 60);
    // localService : le prénom ne doit jamais partir vers un service en ligne.
    const voix = globalThis.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.startsWith('fr'));
    if (!voix || !prenom) return;
    const p = new SpeechSynthesisUtterance(prenom);
    Object.assign(p, { voice: voix, lang: voix.lang, volume: 0.3, rate: 0.55, pitch: 0.1 });
    speechSynthesis.speak(p);
}
/** Sortie qui n'est pas coupée par silence(). */
export const busCri = () => fort;
