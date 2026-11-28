// challenge/js/ecran-parametres.js
// Écran des paramètres : pour l'instant, l'interrupteur « Jeux 2D ».
import { creer } from './ui-commun.js';
import * as audio from './audio.js';

// afficherParametres(app, { jeux2d, onChanger(valeur), onRetour })
export function afficherParametres(app, { jeux2d, onChanger, onRetour }) {
    const ecran = creer('div', 'ecran parametres');
    const carte = creer('div', 'carte parametres-carte');

    let actif = jeux2d === true;
    const ligne = creer('div', 'parametre-ligne');
    const nom = creer('span', 'parametre-nom', 'Jeux 2D 🕹️');
    const bascule = creer('button', 'btn-gros bascule');
    const maj = () => {
        bascule.textContent = actif ? 'OUI ✅' : 'NON';
        bascule.setAttribute('aria-pressed', String(actif));
        bascule.classList.toggle('btn-vert', actif);
        bascule.classList.toggle('bascule-non', !actif);
    };
    bascule.addEventListener('click', () => {
        actif = !actif;
        maj();
        onChanger(actif);
    });
    maj();
    ligne.append(nom, bascule);

    const retour = creer('button', 'btn-gros btn-blanc', '🏠 Retour');
    retour.addEventListener('click', () => { audio.sfxClic(); onRetour(); });

    carte.append(creer('h1', 'parametres-titre', '⚙️ Paramètres'), ligne, retour);
    ecran.append(carte);
    app.replaceChildren(ecran);
}
