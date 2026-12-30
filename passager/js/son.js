// Tous les sons : moteur, pneus, pluie, musique et frayeurs synthétisés ; voix enregistrées dans audio/.
let ctx, sortie, bruitTampon; const N = {}, voixPretes = new Map();
export function demarrerSon() {
    if (ctx) { ctx.resume(); return; }
    ctx = new (window.AudioContext ?? window.webkitAudioContext)();
    const limite = ctx.createDynamicsCompressor(); limite.threshold.value = -9; limite.ratio.value = 14; limite.attack.value = 0.002; limite.connect(ctx.destination);
    sortie = ctx.createGain(); sortie.gain.value = 0.75; sortie.connect(limite);
    bruitTampon = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = bruitTampon.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Moteur : trois oscillateurs dans un filtre qui s'ouvre avec les gaz
    N.filtre = filtre('lowpass', 400, 2); N.moteur = gain(0, sortie); N.filtre.connect(N.moteur); N.osc = [['sawtooth', 1, 0.4], ['square', 0.5, 0.35], ['sawtooth', 1.503, 0.16]].map(([t, k, v]) => { const o = ctx.createOscillator(), g = gain(v, N.filtre); o.type = t; o.connect(g); o.start(); return [o, k]; });
    N.pneus = souffle('bandpass', 1500, 5); N.vent = souffle('lowpass', 500, 0.5); N.pluie = souffle('highpass', 1800, 0.3); N.route = souffle('lowpass', 160, 0.7);
    // Voiture noire : grondement grave
    N.noir = gain(0, sortie); const f = filtre('lowpass', 190, 4); f.connect(N.noir); N.noirOsc = [38, 57.4].map((h) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.connect(f); o.start(); return o; });
    // Nappe d'ambiance de nuit
    N.nappe = gain(0, sortie); const g = filtre('lowpass', 420, 1); g.connect(N.nappe); for (const h of [55, 58.4, 82.4, 110.7]) { const o = ctx.createOscillator(), v = gain(0.16, g), l = ctx.createOscillator(), a = gain(0.09, v.gain); o.type = 'triangle'; o.frequency.value = h; l.frequency.value = 0.04 + h / 1500; l.connect(a); l.start(); o.connect(v); o.start(); }
    N.musique = gain(0, sortie); setInterval(musique, 400);
}
const gain = (v, vers) => { const g = ctx.createGain(); g.gain.value = v; g.connect(vers); return g; };
const filtre = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
function souffle(type, f, q) { const s = ctx.createBufferSource(), b = filtre(type, f, q), g = gain(0, sortie); s.buffer = bruitTampon; s.loop = true; s.connect(b); b.connect(g); s.start(0, Math.random() * 2); return { g, b }; }
const vers = (p, v, t = 0.08) => p.setTargetAtTime(v, ctx.currentTime, t);
/** Une note : fréquence de départ et d'arrivée, durée, volume. */
function note(type, f0, f1, duree, vol, retard = 0, dest = sortie) {
    if (!ctx) return; const t = ctx.currentTime + retard, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + duree);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + duree); o.connect(g); g.connect(dest); o.start(t); o.stop(t + duree + 0.05);
}
function fracas(type, f0, f1, duree, vol, retard = 0) {
    if (!ctx) return; const t = ctx.currentTime + retard, s = ctx.createBufferSource(), b = filtre(type, f0, 1), g = ctx.createGain(); s.buffer = bruitTampon; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + duree);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + duree); s.connect(b); b.connect(g); g.connect(sortie); s.start(t, Math.random()); s.stop(t + duree + 0.05);
}
/** Sons continus de la conduite. `regime` 0..1, `gaz` 0..1. */
export function rouler({ regime, gaz, derape, vitesse, pluie, noir, tunnel, actif }) {
    if (!ctx) return; const k = actif ? 1 : 0, h = 48 + regime * 135;
    for (const [o, m] of N.osc) vers(o.frequency, h * m, 0.04);
    vers(N.filtre.frequency, 220 + regime * 900 + gaz * 900); vers(N.moteur.gain, k * (0.05 + 0.075 * gaz + 0.04 * regime) * (tunnel ? 1.5 : 1));
    vers(N.pneus.g.gain, k * Math.min(0.16, Math.max(0, derape - 2) * 0.03)); vers(N.pneus.b.frequency, 1100 + derape * 60); vers(N.vent.g.gain, k * Math.min(0.16, vitesse * vitesse * 0.00007)); vers(N.route.g.gain, k * Math.min(0.25, vitesse * 0.006));
    vers(N.pluie.g.gain, pluie * (tunnel ? 0.02 : 0.11), 0.4); vers(N.noir.gain, noir * 0.5, 0.2); N.noirOsc.forEach((o, i) => vers(o.frequency, [38, 57.4][i] * (1 + noir * 0.5), 0.2));
}
export function humeur({ nappe = 0, musique: m = 0 }) { if (!ctx) return; vers(N.nappe.gain, nappe * 0.3, 1.5); vers(N.musique.gain, m, 1); N.joue = m > 0; }
let pas = 0; const ACCORDS = [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 370], [164.8, 207.7, 246.9, 329.6]];
function musique() { // petite boucle de route, le soir
    if (!N.joue || document.hidden) return; const a = ACCORDS[Math.floor(pas / 8) % 4], i = pas++ % 8;
    note('triangle', a[0] / 2, a[0] / 2, 0.35, i % 4 === 0 ? 0.22 : i % 2 ? 0.0002 : 0.1, 0, N.musique); note('sine', a[[0, 2, 1, 3, 2, 1, 3, 2][i]] * 2, a[[0, 2, 1, 3, 2, 1, 3, 2][i]] * 2, 0.7, 0.07, 0, N.musique);
    if (i === 0) for (const f of a) note('sine', f, f, 3, 0.045, 0, N.musique);
}
export async function voix(nom, vol = 1) {
    if (!ctx) return;
    if (!voixPretes.has(nom)) voixPretes.set(nom, fetch(new URL(`../audio/${nom}.ogg`, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null));
    const b = await voixPretes.get(nom); if (!b) return;
    N.parle?.stop(); const s = ctx.createBufferSource(); s.buffer = b; s.connect(gain(vol, sortie)); s.start(); N.parle = s;
}
export const piece = () => { note('sine', 1180, 1180, 0.09, 0.12); note('sine', 1770, 1770, 0.22, 0.12, 0.06); };
export const clic = () => note('square', 420, 300, 0.05, 0.05);
export const valide = () => [523, 659, 784].forEach((f, i) => note('triangle', f, f, 0.25, 0.14, i * 0.08));
export const victoire = () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => note('triangle', f, f, 0.4, 0.2, i * 0.13));
export const bip = (go) => note('square', go ? 880 : 440, go ? 880 : 440, go ? 0.6 : 0.2, 0.12);
export const choc = (f) => { fracas('lowpass', 900, 90, 0.3, Math.min(0.5, 0.06 + f * 0.03)); note('triangle', 130, 45, 0.18, Math.min(0.4, f * 0.025)); };
export const portiere = () => { fracas('bandpass', 500, 120, 0.2, 0.5); note('sine', 90, 45, 0.25, 0.4); };
export const klaxon = () => { note('square', 415, 415, 0.5, 0.09); note('square', 523, 523, 0.5, 0.09); };
export const tonnerre = () => { fracas('lowpass', 420, 40, 3.2, 0.6, 0.35); fracas('lowpass', 200, 30, 4, 0.4, 0.8); };
export const inquietude = () => { for (const f of [523, 554, 587]) note('sawtooth', f, f * 0.94, 2.6, 0.03); note('sine', 60, 38, 2.6, 0.3); };
export const projecteur = () => { for (let i = 0; i < 26; i++) fracas('bandpass', 2600, 1800, 0.03, 0.14, i * 0.085); };
export const moteurNoir = () => { note('sawtooth', 28, 95, 1.6, 0.3); fracas('lowpass', 200, 700, 1.6, 0.3); };
export function silence(s) { if (!ctx) return; for (const g of [N.moteur, N.nappe, N.musique, N.vent.g, N.noir]) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); } N.muet = ctx.currentTime + s; }
export function hurler() { // cri : plusieurs voix qui montent, plus un choc
    fracas('highpass', 700, 2600, 1.2, 0.5); note('sine', 85, 30, 0.9, 0.7);
    for (const [a, b] of [[620, 1250], [655, 1420], [930, 1980], [1240, 2300]]) { note('sawtooth', a, b, 1.15, 0.13); note('sawtooth', a * 1.02, b * 0.96, 1.15, 0.1, 0.02); }
}
