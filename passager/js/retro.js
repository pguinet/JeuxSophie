// Le rétroviseur : la route derrière la voiture, vue par la lunette… et la place arrière.
import * as THREE from 'three';
import { creerNora } from './nora.js';

export class Retro {
    constructor(renderer) {
        this.cible = new THREE.WebGLRenderTarget(640, 176, { type: THREE.HalfFloatType, samples: 2 });
        this.route = new THREE.PerspectiveCamera(15, 640 / 176, 0.3, 230); this.dedans = new THREE.PerspectiveCamera(13.5, 640 / 176, 0.05, 10); this.dedans.position.set(0, 1.18, 0.5); this.dedans.lookAt(0, 1.12, -1.5);
        const s = this.habitacle = new THREE.Scene(), tissu = new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: 0.95 });
        // Lunette arrière : une cloison percée
        const f = new THREE.Shape(); f.moveTo(-3, -1.5); f.lineTo(3, -1.5); f.lineTo(3, 1.5); f.lineTo(-3, 1.5);
        const t = new THREE.Path(); t.moveTo(-0.62, -0.08); t.quadraticCurveTo(-0.68, -0.1, -0.66, -0.04); t.lineTo(-0.54, 0.2); t.quadraticCurveTo(-0.52, 0.25, -0.46, 0.25); t.lineTo(0.46, 0.25); t.quadraticCurveTo(0.52, 0.25, 0.54, 0.2); t.lineTo(0.66, -0.04); t.quadraticCurveTo(0.68, -0.1, 0.62, -0.08); f.holes.push(t);
        const cloison = new THREE.Mesh(new THREE.ShapeGeometry(f, 8), new THREE.MeshStandardMaterial({ color: '#0f1013', roughness: 0.9 })); cloison.position.set(0, 1.08, -1.55); s.add(cloison);
        const b = (w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 1, 1, 1), tissu); o.position.set(x, y, z); s.add(o); }; b(1.5, 0.5, 0.2, 0, 0.72, -1.35); for (const x of [-0.4, 0.4]) { const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.13, 6, 12).rotateZ(Math.PI / 2), tissu); o.position.set(x, 1.04, -1.33); s.add(o); }
        this.lampe = new THREE.PointLight('#ffc48a', 0, 4, 1.2); this.lampe.position.set(-0.7, 1.5, -0.35); this.face = new THREE.PointLight('#9fc0e0', 0.85, 3, 1.4); this.face.position.set(0.2, 0.95, 0.2); s.add(this.lampe, this.face);
        this.nora = creerNora(); this.nora.visible = false; s.add(this.nora);
        // Le miroir à l'écran, coins arrondis et cadre
        const cv = document.createElement('canvas'); cv.width = 640; cv.height = 176; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 640, 176); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(5, 5, 630, 166, 46); c.fill();
        this.ecran = new THREE.Scene(); this.plat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.cadre = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#0a0b0d', alphaMap: new THREE.CanvasTexture(cv), transparent: true, depthTest: false, toneMapped: false }));
        this.verre = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cible.texture, alphaMap: this.cadre.material.alphaMap, transparent: true, depthTest: false })); this.verre.renderOrder = 1;
        const uv = this.verre.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); // image inversée : c'est un miroir
        this.verre.material.alphaMap = this.cadre.material.alphaMap; this.ecran.add(this.cadre, this.verre);
        this.renderer = renderer; this.presence = 0; this.visible = true; this.regard = 0; this.tic = 0;
        this.placer(0);
    }
    /** 0 absente, 1 au fond du siège, 2 penchée en avant, 3 juste derrière toi. */
    placer(n) { this.presence = n; this.nora.visible = n > 0; const p = [[0, 0, 0], [0.4, 1.12, -1.12], [0.24, 1.13, -0.8], [0.06, 1.15, -0.36]][n]; this.but = new THREE.Vector3(...p); if (n < 2) this.nora.position.copy(this.but); }
    redimensionner(w, h) { const l = Math.min(0.42, 460 / w) * 2, k = l * w / h * 176 / 640; for (const [o, m] of [[this.cadre, 1.035], [this.verre, 1]]) { o.scale.set(l * m, k * (m === 1 ? 1 : 1.1), 1); o.position.set(0, 1 - k / 2 - 0.03, -0.5); } }
    /** Dessine l'intérieur du miroir. `eclat` : lumière qui entre (lampadaires). */
    rendre(scene, voiture, temps, eclat, cahot) {
        if (!this.visible || (this.tic = (this.tic + 1) % 3)) return;
        const r = this.renderer, tm = r.toneMapping, ombres = r.shadowMap.autoUpdate;
        voiture.updateMatrixWorld(); this.route.position.set(0, 1.25, -1.6).applyMatrix4(voiture.matrixWorld); this.route.quaternion.copy(voiture.quaternion); // une caméra regarde vers -z : c'est déjà l'arrière
        const n = this.nora; n.position.lerp(this.but, 0.03); n.rotation.set(0.12 + cahot * 0.02, this.regard ? -0.12 : 0.42, Math.sin(temps * 0.7) * 0.03); n.userData.tete.rotation.set(this.regard ? -0.08 : 0.25, 0, 0.1 + Math.sin(temps * 0.4) * 0.05);
        this.lampe.intensity = eclat * 2.2; this.lampe.position.z = -1.4 + ((temps * 1.7) % 2);
        voiture.visible = false; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.cible); r.clear(); r.render(scene, this.route); const a = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(this.habitacle, this.dedans); r.autoClear = a; r.setRenderTarget(null); r.toneMapping = tm; r.shadowMap.autoUpdate = ombres; voiture.visible = true;
    }
    afficher() { if (!this.visible) return; const r = this.renderer, a = r.autoClear; r.autoClear = false; r.render(this.ecran, this.plat); r.autoClear = a; }
}
