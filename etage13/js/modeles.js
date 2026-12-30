// Vrais objets 3D (Poly Haven, CC0), allégés par tools/alleger.sh et chargés une seule fois.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODELES = ['GothicBed_01', 'SchoolChair_01', 'Television_01', 'WetFloorSign_01', 'alarm_clock_01', 'binder_notebook', 'boombox', 'cardboard_box_01',
    'desk_lamp_arm_01', 'drawer_cabinet', 'fire_alarm', 'korean_fire_extinguisher_01', 'mantel_clock_01', 'metal_office_desk',
    'metal_trash_can', 'modern_arm_chair_01', 'office_notepads', 'ornate_mirror_01', 'painted_wooden_bench', 'pot_enamel_01',
    'potted_plant_02', 'potted_plant_04', 'power_box_01', 'sofa_02', 'steel_frame_shelves_01', 'trashbag', 'utility_box_01',
    'vintage_microwave', 'wall_clock', 'wooden_bookshelf_worn'];
const prets = new Map();
let promesse = null;

/** Charge tous les objets. Un objet manquant est simplement absent du décor. */
export function chargerModeles() {
    const gltf = new GLTFLoader();
    promesse ??= Promise.all(MODELES.map(async (id) => {
        try {
            const { scene } = await gltf.loadAsync(new URL(`../assets/objets/${id}.glb`, import.meta.url).href);
            scene.traverse((o) => {
                if (!o.isMesh) return;
                o.material.vertexColors = false;
                if (o.material.transmission) { // la vraie réfraction redessine toute la scène : simple transparence
                    o.material = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.05, transparent: true, opacity: 0.12 });
                }
            });
            if (id === 'cardboard_box_01') scene.position.y = -0.177; // recentré : on le pose par son milieu
            prets.set(id, scene);
        } catch (e) { console.warn(`Objet ${id} indisponible`, e); }
    }));
    return promesse;
}
/** Copie d'un objet posée dans `parent` ; ses maillages sont mis à plat pour pouvoir être fusionnés. */
export function poser(parent, id, x, y, z, { tour = 0, taille = 1, ombre = true } = {}) {
    const source = prets.get(id);
    if (!source) return;
    const e = Array.isArray(taille) ? new THREE.Vector3(...taille) : new THREE.Vector3(taille, taille, taille);
    const place = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, tour, 0)), e);
    source.updateMatrixWorld(true);
    source.traverse((o) => {
        if (!o.isMesh) return;
        const copie = new THREE.Mesh(o.geometry, o.material);
        copie.matrix.multiplyMatrices(place, o.matrixWorld);
        copie.matrix.decompose(copie.position, copie.quaternion, copie.scale);
        copie.castShadow = ombre; copie.receiveShadow = true;
        parent.add(copie);
    });
}
