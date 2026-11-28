# The Biggest Challenge — Paramètres et jeu de plateforme 2D (design)

Date : 2026-11-28 — demande de Sophie.

## Intention

Sophie veut, dans *The Biggest Challenge* (`challenge/`), un bouton **⚙️ Paramètres** avec une
option **« Jeux 2D »**. Quand elle est activée, une nouvelle famille **« 🕹️ Jeux 2D »** apparaît
dans le menu, avec un premier mini-jeu : **un parcours de plateforme façon « jeu à la Mario »**
(genre seulement : personnage, décor et monstres sont originaux, aucun élément d'un jeu existant).

Pourquoi : rendre la révision de l'anglais plus « jeu vidéo » — on court, on saute, et l'anglais
sert à se défendre contre les monstres.

## Règles du jeu (décidées par Sophie)

- Le personnage (la figurine Pop de Sophie, `avatarSVG(etat.profil.look)`) parcourt un **petit
  parcours** de plateformes, de gauche à droite.
- Des **monstres** l'attaquent. Quand un monstre la touche, **le jeu se fige** et une
  **fenêtre de question en anglais à choix multiples** s'ouvre par-dessus le parcours.
- **Bonne réponse** → le monstre est **éliminé** (petite animation, son « bon »), le jeu reprend.
- **Mauvaise réponse** → **une vie en moins** et **un petit bruit** (`sfxFaux`).
- Plus de vie → partie terminée (écran de résultat habituel, bouton Rejouer).
- Le paramètre est un **interrupteur OUI/NON** ; NON cache la famille « Jeux 2D ».
- **On ne peut pas éviter un monstre** : pas de saut par-dessus, pas d'écrasement en lui sautant
  dessus. Tout contact (y compris en retombant dessus) déclenche le combat ; les monstres sont
  placés pour qu'on ne puisse pas les enjamber (ex. plus hauts que le saut, ou sur un passage obligé).

## Propositions validées par Sophie (« oui »)

- Contrôles clavier (Sophie joue sur ordinateur) : ←/→ pour avancer, Espace ou ↑ pour sauter.
  Réponses : clic sur un bouton, ou touches 1 à 4.
- Questions : les QCM existants du jeu (vocabulaire, grammaire, contraires, heure, pièges, culture,
  vrai/faux), avec anti-doublon (`creerFiltre`). *Call de Claude* : le niveau suit le **rang du
  monstre** dans le parcours (premier tiers niveau 1, deuxième tiers niveau 2, dernier tiers niveau 3),
  et non `NIVEAU_SURVIE` (qui resterait au niveau 1 avec seulement ~10 questions). `genererPartie`
  fournit donc une réserve de questions par niveau (fonction qui prend le niveau en paramètre).
- Premier niveau : **1 parcours**, **3 vies**, quelques monstres, **pièces 🪙** à ramasser,
  **drapeau 🏁** à la fin = victoire. D'autres niveaux plus tard si Sophie aime.
- Points : monstres éliminés → points comptés dans le total et les classements, comme les autres jeux.

## Objectifs / non-objectifs / anti-objectifs

- Objectifs : jeu fluide au clavier sur l'ordinateur de Sophie ; on passe plus de temps à répondre à
  des questions d'anglais qu'à mourir sur des sauts ; réutiliser les banques de questions existantes.
- Non-objectifs (pour cette version) : plusieurs niveaux, éditeur de niveaux, commandes tactiles,
  boss, power-ups, musique de fond.
- Anti-objectifs : sauts trop difficiles qui frustrent (une chute dans un trou ne doit pas être la
  principale cause de défaite) ; copier l'apparence ou les personnages d'un jeu existant ; casser
  les 16 jeux actuels ou la sauvegarde.

## Contraintes

- Pages statiques, ES modules vanilla, pas de build, pas de dépendance externe (cf. CLAUDE.md).
- Tests `node --test challenge/test/` et ESLint `challenge/tools/lint.sh` doivent passer.
- Textes saisis via `textContent`, jamais `innerHTML`.
- Chemins relatifs uniquement (le jeu tourne sous `/challenge/` en dev et à la racine de
  `challenge.local`).

## Approches envisagées

1. **Canvas 2D dans `challenge/` (retenue).** Un `<canvas>` dessiné à la main (décor en formes
   simples, avatar SVG converti en image une fois), moteur minimal pur et testable (physique,
   collisions, monstres), fenêtre de question en HTML par-dessus. Cohérent avec le reste de
   `challenge/` (pas de Three.js), léger, testable sous Node.
2. Réutiliser le moteur de `saut/` (« Monte tout en haut ! »). Écarté : jeu vertical, autre structure,
   on importerait un code qui n'est pas pensé pour ce jeu et on couplerait deux jeux autonomes.
3. Plateforme en DOM/CSS (div positionnées). Écarté : moins fluide et plus pénible pour le
   défilement et les collisions qu'un canvas.

Choix fait par Claude (Sophie a laissé le « comment »).

## Conception

### Paramètres

- Sauvegarde (`save.js`) : nouveau champ `jeux2d: boolean` (défaut `false`), validé dans `charger()`
  comme `muet`. Pas de changement de version.
- Accueil : nouveau bouton rond **⚙️** à côté de ✏️ et 🔊, qui ouvre un petit écran (ou panneau)
  **Paramètres** avec l'interrupteur « Jeux 2D 🕹️ OUI/NON » et un bouton retour.
- `FAMILLES` gagne `{ id: 'jeux2d', titre: '🕹️ Jeux 2D' }`, affichée seulement si `etat.jeux2d`.
- `?ecran=parametres` ouvre l'écran (test). `?jeu=parcours` lance le jeu même si l'option est sur NON.

### Le jeu « parcours »

- Entrée dans `JEUX` : `{ id: 'parcours', famille: 'jeux2d', nom: 'Le parcours', emoji: '🏃‍♀️',
  type: 'plateforme', vies: 3, aide: … }`. `genererPartie('parcours')` renvoie une réserve de
  questions façon Survie (on en consomme autant que nécessaire).
- Modules :
  - `js/plateforme/niveau.js` (pur) : description du parcours (sol, plateformes, trous, pièces,
    monstres, drapeau) en unités de tuiles.
  - `js/plateforme/moteur.js` (pur, testé) : état du monde et `pas(etat, entrees, dt)` : gravité,
    saut, collisions avec les plateformes, ramassage des pièces, déplacement des monstres
    (aller-retour), détection « monstre touche le joueur » → état `combat`, drapeau → `gagne`.
    Chute dans un trou → une vie en moins et retour au dernier point sûr (pas de mort instantanée).
  - `js/plateforme/combat.js` (pur, testé) : réponse à une question pendant un combat (réutilise
    `repondre`/`pointsQuestion` de `partie.js`/`points.js`), monstre éliminé ou vie perdue.
  - `js/ui-plateforme.js` : canvas, boucle `requestAnimationFrame`, caméra qui suit le joueur,
    dessin, clavier, fenêtre de question en HTML, HUD (vies ❤️, pièces, points), fin de partie →
    `onFin({ bonnes, repondues, points })`.
- Rendu : décor original simple et coloré (ciel, collines, blocs d'herbe/terre), monstres originaux
  dessinés en formes simples (ex. petites boules à yeux), avatar = image du SVG de la figurine.

## Laissé au constructeur

Dimensions exactes du niveau, valeurs de physique (gravité, vitesse, hauteur de saut — à régler pour
que ce soit facile), nombre de monstres (≈ 6–8), dessin précis des monstres et du décor, barème des
pièces et du drapeau (voir *Calls* ci-dessous), comportement après une mauvaise réponse.

## Calls de Claude (à vérifier)

- Mauvaise réponse : vie en moins, puis **nouvelle question du même monstre** (il faut le battre pour
  passer) ; le joueur reste figé tant que le combat dure.
- Points : barème habituel par bonne réponse (`pointsQuestion`), **+1 point par pièce**, **+20 au
  drapeau**.
- Chute dans un trou : −1 vie, retour au dernier sol touché.
