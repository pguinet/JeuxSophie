// Catalogue des voitures (données pures) : performances et profils de carrosserie.
/**
 * Modèles. Profils le long de z (arrière négatif, avant positif) :
 * coque [z, bas, épaule, dessus, largeur] ; cabine [z, hauteur du toit, demi-largeur en haut].
 */
export const MODELES = {
    puce: {
        nom: 'Puce', prix: 0, vitesse: 34, reprise: 9.5, tenue: 1, L: 3.75, W: 1.68, roues: [-1.17, 1.2], r: 0.31, large: 0.19,
        coque: [[-1.87, 0.42, 0.66, 0.74, 0.8], [-1.8, 0.27, 0.8, 0.9, 0.93], [-1.4, 0.22, 0.85, 0.95, 1], [0, 0.2, 0.84, 0.92, 1], [1, 0.21, 0.79, 0.9, 1], [1.5, 0.22, 0.7, 0.8, 0.97], [1.78, 0.25, 0.6, 0.67, 0.89], [1.87, 0.36, 0.5, 0.55, 0.78]],
        cabine: { base: [-1.72, 1.12], toit: [-1.35, 0.32], haut: 1.46, serre: 0.8, montants: [-0.32] }, phare: 'rond',
    },
    mistral: {
        nom: 'Mistral', prix: 900, vitesse: 42, reprise: 11.5, tenue: 1.05, L: 4.3, W: 1.78, roues: [-1.3, 1.36], r: 0.335, large: 0.22,
        coque: [[-2.15, 0.45, 0.7, 0.84, 0.82], [-2.05, 0.28, 0.82, 0.95, 0.94], [-1.4, 0.2, 0.85, 0.96, 1], [0, 0.18, 0.8, 0.9, 0.98], [1.2, 0.19, 0.76, 0.86, 1], [1.75, 0.2, 0.67, 0.75, 0.97], [2.05, 0.23, 0.56, 0.61, 0.88], [2.15, 0.33, 0.46, 0.5, 0.76]],
        cabine: { base: [-1.78, 1.05], toit: [-0.72, 0.12], haut: 1.32, serre: 0.76, montants: [-0.52] }, phare: 'fin',
    },
    cobalt: {
        nom: 'Cobalt 72', prix: 2200, vitesse: 47, reprise: 13, tenue: 0.95, L: 4.75, W: 1.88, roues: [-1.35, 1.45], r: 0.35, large: 0.25,
        coque: [[-2.37, 0.48, 0.74, 0.86, 0.88], [-2.28, 0.32, 0.8, 0.92, 0.97], [-1.6, 0.24, 0.87, 0.95, 1], [-0.6, 0.22, 0.83, 0.92, 0.97], [0.6, 0.22, 0.81, 0.93, 0.98], [1.7, 0.23, 0.79, 0.9, 1], [2.25, 0.27, 0.75, 0.84, 0.97], [2.37, 0.4, 0.68, 0.74, 0.9]],
        cabine: { base: [-1.9, 0.72], toit: [-0.72, 0.02], haut: 1.32, serre: 0.77, montants: [-0.62] }, phare: 'double', bandes: true,
    },
    eclipse: {
        nom: 'Éclipse', prix: 4500, vitesse: 54, reprise: 15.5, tenue: 1.15, L: 4.5, W: 1.95, roues: [-1.32, 1.4], r: 0.35, large: 0.28,
        coque: [[-2.25, 0.45, 0.76, 0.86, 0.86], [-2.12, 0.24, 0.84, 0.93, 0.97], [-1.35, 0.15, 0.86, 0.94, 1.02], [-0.2, 0.13, 0.72, 0.84, 0.95], [0.8, 0.13, 0.75, 0.79, 0.97], [1.35, 0.14, 0.79, 0.77, 1], [1.95, 0.15, 0.62, 0.62, 0.95], [2.25, 0.22, 0.42, 0.45, 0.8]],
        cabine: { base: [-1.85, 1.22], toit: [-0.45, 0.02], haut: 1.14, serre: 0.7, montants: [-0.55] }, phare: 'fin',
    },
    fantome: { // la voiture noire n° 13
        nom: 'N° 13', prix: Infinity, vitesse: 52, reprise: 14, tenue: 1.1, L: 4.85, W: 1.9, roues: [-1.4, 1.48], r: 0.36, large: 0.26,
        coque: [[-2.42, 0.5, 0.76, 0.86, 0.88], [-2.32, 0.34, 0.82, 0.93, 0.97], [-1.7, 0.25, 0.89, 0.97, 1], [-0.7, 0.23, 0.82, 0.92, 0.96], [0.5, 0.23, 0.8, 0.93, 0.97], [1.7, 0.24, 0.81, 0.92, 1], [2.3, 0.28, 0.77, 0.86, 0.97], [2.42, 0.42, 0.7, 0.76, 0.9]],
        cabine: { base: [-2.05, 0.62], toit: [-0.8, -0.08], haut: 1.3, serre: 0.76, montants: [-0.68] }, phare: 'double',
    },
};
export const JANTES = ['etoile', 'rayons', 'turbine', 'pleine'];
