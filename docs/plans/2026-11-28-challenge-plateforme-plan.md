# Paramètres et jeu de plateforme « Le parcours » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers-extended-cc:subagent-driven-development (recommended) or superpowers-extended-cc:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter à *The Biggest Challenge* un écran ⚙️ Paramètres avec l'interrupteur « Jeux 2D » et un premier jeu de plateforme 2D, « Le parcours », où chaque monstre se bat en répondant à une question d'anglais.

**Architecture:** Moteur de plateforme **pur** (niveau, physique, collisions, combat) testé sous Node, rendu dans un `<canvas>` 2D par `ui-plateforme.js`, fenêtre de question en HTML par-dessus. Les questions viennent des banques existantes via `genererPartie('parcours')`, rangées par niveau.

**Tech Stack:** ES modules vanilla, Canvas 2D, `node --test`, ESLint 9 via Docker (`challenge/tools/lint.sh`). Pas de build, pas de dépendance.

**Spec:** `docs/plans/2026-11-28-challenge-plateforme-design.md`

## Global Constraints

- Pages statiques, chemins **relatifs** uniquement (le jeu tourne sous `/challenge/` et à la racine de `challenge.local`).
- Tout texte venant des données ou de la saisie passe par `textContent`, jamais `innerHTML` (exception existante : SVG généré par `avatarSVG`/`horlogeSVG`).
- `node --test challenge/test/` et `challenge/tools/lint.sh` passent à la fin de chaque tâche.
- Les 16 jeux actuels et la sauvegarde `biggest_save` (v1) continuent de marcher ; aucun changement de `v`.
- Décor, personnage et monstres **originaux** : aucune reprise de l'apparence d'un jeu existant.
- Unités du moteur : **tuiles** (1 tuile = `TUILE` = 48 px à l'écran), temps en **secondes**, axe y vers le **bas**.

**User decisions (already made):**
- Bouton ⚙️ Paramètres avec un interrupteur « Jeux 2D 🕹️ » OUI/NON ; OUI affiche la famille « 🕹️ Jeux 2D » dans le menu, NON la cache.
- Un monstre qui touche le joueur → le jeu se fige, question QCM en anglais.
- Bonne réponse → monstre éliminé. Mauvaise réponse → une vie en moins + petit bruit (`sfxFaux`).
- **On ne peut pas éviter un monstre** : chaque monstre exige une question.
- Clavier : ←/→ pour avancer, Espace ou ↑ pour sauter ; réponses par clic ou touches 1 à 4.
- 1 parcours, 3 vies, pièces 🪙, drapeau 🏁 = victoire ; points comptés dans le total et les classements.

## Review Focus

1. **Touche maintenue pendant la question** : si ← ou → est encore enfoncée quand la fenêtre se ferme, le personnage ne doit pas repartir tout seul vers le monstre suivant ni rester « collé » ; à la reprise, les entrées sont remises à zéro. (Task 5, test du contrôleur d'entrées.)
2. **Retouché aussitôt après une victoire** : le monstre éliminé ne doit plus déclencher de combat ; un monstre vaincu disparaît du monde. (Task 3.)
3. **Onglet caché / gros `dt`** : après un changement d'onglet, `dt` énorme ne doit pas faire traverser le sol ou un monstre ; `dt` plafonné à `DT_MAX` = 1/30 s et intégration en sous-pas. (Task 3.)
4. **Dernière vie perdue dans un trou** : la partie se termine (pas de réapparition avec 0 vie). (Task 3.)
5. **Sauvegarde ancienne sans `jeux2d`** ou valeur abîmée → `false`, sans erreur. (Task 1.)

---

### Task 1: Paramètres (sauvegarde, écran, famille Jeux 2D)

**Goal:** Un bouton ⚙️ à l'accueil ouvre un écran Paramètres avec l'interrupteur « Jeux 2D », sauvegardé, qui montre/cache la famille « 🕹️ Jeux 2D ».

**Files:**
- Modify: `challenge/js/save.js` (champ `jeux2d`)
- Create: `challenge/js/ecran-parametres.js`
- Modify: `challenge/js/main.js` (bouton ⚙️, `FAMILLES`, `?ecran=parametres`)
- Modify: `challenge/css/style.css` (interrupteur)
- Test: `challenge/test/save.test.js`

**Acceptance Criteria:**
- [ ] `nouvelleSauvegarde().jeux2d === false` ; `charger` rend `jeux2d === true` seulement si la valeur sauvée est exactement `true`.
- [ ] Bouton ⚙️ (classe `btn-rond`, title « Paramètres ») dans `.accueil-outils`, entre ✏️ et 🔊.
- [ ] L'écran Paramètres affiche « Jeux 2D 🕹️ » avec un bouton bascule `OUI ✅` / `NON` (attribut `aria-pressed`), et un bouton « 🏠 Retour » vers l'accueil.
- [ ] `FAMILLES` contient `{ id: 'jeux2d', titre: '🕹️ Jeux 2D' }` en dernier ; la section n'est rendue que si `etat.jeux2d`.
- [ ] `?ecran=parametres` ouvre l'écran (si un profil existe).

**Verify:** `node --test challenge/test/save.test.js` → tous `ok` ; puis capture headless de `?ecran=parametres` (voir `CLAUDE.md`, outil `chat2/tools/screenshot.sh`).

**Steps:**

- [ ] **Step 1: Test** `test('jeux2d : faux par défaut, vrai seulement si sauvé à true', …)` : `nouvelleSauvegarde().jeux2d === false` ; `charger` de `{"v":1,"jeux2d":true,"remise":1}` → `true` ; de `{"v":1,"jeux2d":"oui","remise":1}` → `false` ; de `{"v":1,"remise":1}` → `false`.
- [ ] **Step 2:** lancer, constater l'échec.
- [ ] **Step 3:** `save.js` : `jeux2d: false` dans `nouvelleSauvegarde()`, `e.jeux2d = e.jeux2d === true;` dans `charger` (comme `muet`).
- [ ] **Step 4:** `ecran-parametres.js` : `export function afficherParametres(app, { jeux2d, onChanger(valeur), onRetour })`, construit avec `creer` de `ui-commun.js`. `main.js` : fonction `parametres()` qui appelle `enregistrer({ ...etat, jeux2d })` à chaque bascule (et `audio.sfxClic()`), bouton ⚙️ dans `outils`, famille filtrée sur `etat.jeux2d`, branche `ecran === 'parametres'` dans `demarrer()`.
- [ ] **Step 5:** tests + lint verts, capture visuelle de l'écran, commit `feat(challenge): écran Paramètres et option Jeux 2D`.

---

### Task 2: Le jeu « parcours » dans `JEUX` et ses questions par niveau

**Goal:** `JEUX` gagne le jeu `parcours` (famille `jeux2d`, type `plateforme`) et `genererPartie('parcours')` fournit une réserve de questions QCM rangées par niveau.

**Files:**
- Modify: `challenge/js/jeux.js`
- Test: `challenge/test/jeux.test.js`

**Acceptance Criteria:**
- [ ] Entrée `{ id: 'parcours', famille: 'jeux2d', nom: 'Le parcours', emoji: '🏃‍♀️', couleur: '#16a34a', type: 'plateforme', vies: 3, aide: 'Cours, saute et bats les monstres en anglais !' }` (couleur libre si déjà prise visuellement).
- [ ] `genererPartie('parcours', rng)` renvoie `{ 1: Question[], 2: Question[], 3: Question[] }`, au moins **15** questions par niveau, chacune au format QCM habituel (`consigne`, `choix` de 4 avec une seule `juste`, `niveau` égal à la clé), sans question audio, sans doublon (`cle` distinctes, filtre `creerFiltre` commun aux trois niveaux).
- [ ] Le test « 16 jeux et leurs familles » devient « 17 jeux » avec la famille `jeux2d: ['parcours']` et le type `plateforme: ['parcours']`.

**Verify:** `node --test challenge/test/jeux.test.js` → tous `ok`.

**Steps:**

- [ ] **Step 1: Tests** : mettre à jour `test('17 jeux et leurs familles', …)` ; ajouter `test('parcours : 15 questions QCM par niveau, sans doublon', …)` avec `mulberry32(7)` : pour `n` de 1 à 3, `r[n].length >= 15`, `r[n].every(q => q.niveau === n && q.choix.length === 4 && q.choix.filter(c => c.juste).length === 1 && !q.audio)`, et `new Set(all.map(q => q.cle)).size === all.length`.
- [ ] **Step 2:** constater l'échec.
- [ ] **Step 3:** dans `jeux.js`, extraire de `survie()` le tirage d'une question d'un niveau donné (piles par `type:niveau`, tourniquet sur `TYPES_SURVIE`, heure seulement au niveau 2) en une fonction interne réutilisée par `survie()` (comportement de la Survie inchangé — ses tests existants le gardent) et par `function parcours(rng)` qui remplit 15 questions par niveau. Brancher `case 'parcours'` dans `genererPartie`.
- [ ] **Step 4:** tests + lint verts, commit `feat(challenge): jeu parcours et questions par niveau`.

**Interfaces:** `genererPartie('parcours') → { 1: Question[], 2: Question[], 3: Question[] }`.

---

### Task 3: Niveau et moteur de plateforme (purs)

**Goal:** Décrire le parcours et faire avancer le monde : gravité, saut, collisions, pièces, trous, monstres qui patrouillent, contact → combat, drapeau → victoire.

**Files:**
- Create: `challenge/js/plateforme/niveau.js`
- Create: `challenge/js/plateforme/moteur.js`
- Test: `challenge/test/plateforme-moteur.test.js`

**Acceptance Criteria:**
- [ ] `niveau.js` exporte `NIVEAU_1` : `{ largeur, hauteur, blocs: [{x,y,l,h}], trous: [{x,l}], pieces: [{x,y}], monstres: [{x,y,min,max}], depart: {x,y}, drapeau: {x} }` en tuiles ; 7 monstres ; trous d'au plus 2 tuiles de large ; parcours d'environ 120 tuiles.
- [ ] Chaque monstre est sur un passage obligé : sa hauteur (`HAUTEUR_MONSTRE`) plus le décor qui l'entoure empêchent de l'enjamber avec le saut (`HAUTEUR_SAUT` ≈ 3 tuiles) — vérifié par un test qui simule un joueur qui saute en continu en tenant → : il entre en combat avec chacun des 7 monstres dans l'ordre (en éliminant chaque monstre au fur et à mesure via `eliminerMonstre`).
- [ ] `creerMonde(niveau, { vies })` → état ; `pas(monde, entrees, dt)` où `entrees = { gauche, droite, saut }` (booléens) ; `dt` plafonné à `DT_MAX = 1/30` et découpé en sous-pas ≤ 1/120 s.
- [ ] Le joueur ne traverse jamais un bloc (ni par le dessus, ni sur les côtés, ni par le dessous), même avec `dt = 5`.
- [ ] Saut seulement depuis le sol ; ramasser une pièce → `monde.pieces` +1 et la pièce disparaît.
- [ ] Contact avec un monstre vivant (y compris en lui tombant dessus) → `monde.mode = 'combat'`, `monde.combat = indexMonstre` ; en mode `combat` ou `fini`, `pas()` ne bouge plus rien.
- [ ] `eliminerMonstre(monde)` retire le monstre du combat en cours, `mode = 'jeu'`. `perdreVie(monde)` : −1 vie ; à 0 → `mode = 'fini'`, `gagne = false`.
- [ ] Chute sous le bas du niveau → `perdreVie` puis réapparition sur le dernier sol touché (si vies > 0).
- [ ] Atteindre `drapeau.x` → `mode = 'fini'`, `gagne = true`.
- [ ] `rangMonstre(monde, i)` → niveau de question 1, 2 ou 3 selon le tiers du monstre dans l'ordre du parcours (monstres 0–1 → 1, 2–4 → 2, 5–6 → 3 pour 7 monstres ; formule générale `1 + Math.floor(3 * i / n)`).

**Verify:** `node --test challenge/test/plateforme-moteur.test.js` → tous `ok`.

**Steps:**

- [ ] **Step 1: Tests** (dans un petit niveau de test écrit dans le fichier, plus `NIVEAU_1` pour le passage obligé) :
  - `tombe puis se pose sur le sol` : après 2 s sans entrée, `joueur.auSol === true` et `joueur.y` = haut du bloc − hauteur du joueur.
  - `ne traverse pas un mur, même avec un dt énorme` : tenir → contre un mur pendant `pas(…, 5)` → `joueur.x + LARGEUR_JOUEUR <= mur.x`.
  - `saute seulement depuis le sol` ; `ramasse une pièce`.
  - `contact avec un monstre → combat, plus rien ne bouge`, et `en lui tombant dessus aussi`.
  - `monstre éliminé : plus de combat avec lui`.
  - `trou : une vie en moins et retour sur le dernier sol` ; `dernière vie dans un trou → fini, perdu`.
  - `drapeau → gagné`.
  - `NIVEAU_1 : impossible d'éviter un monstre` (simulation décrite plus haut, `pas` à 1/60 s, au plus 120 s simulées).
  - `rangMonstre` : `[0..6].map(i => rangMonstre(m, i))` → `[1,1,2,2,2,3,3]`.
- [ ] **Step 2:** constater l'échec.
- [ ] **Step 3:** implémenter `niveau.js` et `moteur.js`. Constantes exportées : `GRAVITE`, `VITESSE`, `VITESSE_SAUT`, `HAUTEUR_SAUT`, `LARGEUR_JOUEUR`, `HAUTEUR_JOUEUR`, `HAUTEUR_MONSTRE`, `DT_MAX`. Collisions AABB axe par axe (x puis y). Monstres : aller-retour entre `min` et `max` à vitesse lente. Valeurs réglées pour que ce soit **facile** (Sophie doit surtout répondre aux questions).
- [ ] **Step 4:** tests + lint verts, commit `feat(challenge): moteur du jeu de plateforme`.

**Interfaces:** `creerMonde`, `pas`, `eliminerMonstre`, `perdreVie`, `rangMonstre`, `TUILE`, constantes ci-dessus ; `monde = { joueur: {x,y,vx,vy,auSol}, monstres: [{x,y,vivant,…}], pieces, piecesRestantes, vies, mode: 'jeu'|'combat'|'fini', combat, gagne }`.

---

### Task 4: Combat et points (pur)

**Goal:** Gérer les questions d'un combat et le score du parcours.

**Files:**
- Create: `challenge/js/plateforme/combat.js`
- Test: `challenge/test/plateforme-combat.test.js`

**Acceptance Criteria:**
- [ ] `creerCombats(reserve)` (réserve de la Task 2) → état `{ reserve, points, bonnes, repondues, serie, question }`.
- [ ] `ouvrirCombat(c, niveau)` prend la question suivante du niveau demandé (et si la pile est vide, du niveau le plus proche) et la met dans `c.question`.
- [ ] `repondreCombat(c, monde, indexChoix, ms)` : points via `pointsQuestion({ juste, ms, serie })` ; juste → `eliminerMonstre(monde)` ; faux → `perdreVie(monde)` puis, si `monde.mode` reste `'combat'`, `ouvrirCombat` avec **une nouvelle question** du même niveau. Renvoie `{ juste, points, bonneIndex }`.
- [ ] Points finaux `pointsParcours(c, monde)` = points des questions + `POINTS_PIECE` (1) × pièces + `POINTS_DRAPEAU` (20) si gagné.
- [ ] `resultatParcours(c, monde)` → `{ bonnes, repondues, points }` (format attendu par `main.js`).

**Verify:** `node --test challenge/test/plateforme-combat.test.js` → tous `ok`.

**Steps:**

- [ ] **Step 1: Tests** : `bonne réponse → monstre éliminé, points`, `mauvaise réponse → vie en moins et nouvelle question`, `mauvaise réponse sur la dernière vie → fini sans nouvelle question`, `pile vide → niveau voisin`, `points finaux avec pièces et drapeau`.
- [ ] **Step 2:** constater l'échec. **Step 3:** implémenter. **Step 4:** tests + lint verts, commit `feat(challenge): combats du jeu de plateforme`.

**Interfaces:** `creerCombats`, `ouvrirCombat`, `repondreCombat`, `pointsParcours`, `resultatParcours`, `POINTS_PIECE`, `POINTS_DRAPEAU`.

---

### Task 5: Écran du parcours (canvas, clavier, fenêtre de question)

**Goal:** Jouer au parcours dans le navigateur, du menu jusqu'à l'écran de résultat.

**Files:**
- Create: `challenge/js/ui-plateforme.js`
- Create: `challenge/js/plateforme/entrees.js` (pur : état des touches)
- Modify: `challenge/js/main.js` (branche `type === 'plateforme'`, texte du résultat)
- Modify: `challenge/css/style.css`
- Test: `challenge/test/plateforme-entrees.test.js`

**Acceptance Criteria:**
- [ ] `entrees.js` : `creerEntrees()`, `toucheBas(e, key)`, `toucheHaut(e, key)`, `lire(e)` → `{ gauche, droite, saut }` (ArrowLeft / ArrowRight / ArrowUp, ` `), `vider(e)` remet tout à faux. Test : après `vider`, une touche relâchée plus tard ne casse rien et `lire` rend tout faux.
- [ ] `lancerPlateforme(app, jeu, reserve, { onFin, onQuitter })` : en-tête habituel (`creerEntete`, 🏠 qui quitte proprement), HUD ❤️ vies (comme la Survie), 🪙 pièces, ⭐ points ; canvas qui remplit la largeur de l'écran (ratio fixe, net sur écran haute densité), caméra qui suit le joueur horizontalement.
- [ ] Dessin original et coloré : ciel dégradé, collines, blocs herbe/terre, pièces, monstres « boules à yeux » de couleurs variées, drapeau ; joueur = image de `avatarSVG(etat.profil.look, { taille })` (le profil est passé par `main.js`), petit rebond quand il court.
- [ ] Combat : la boucle se fige, une carte HTML par-dessus affiche « 👾 Le monstre attaque ! », la consigne (`textContent`), le visuel éventuel (`visuel` emoji / `visuelSVG` horloge, comme `ui-qcm.js`) et 4 boutons (clic ou touches 1–4). Juste → `sfxBon`, bouton vert, « +N » (`bonusVolant`), le monstre disparaît en petite animation ; faux → `sfxFaux`, bouton rouge, bonne réponse montrée, cœur perdu, nouvelle question après ~1,4 s. À la fermeture : `vider(entrees)`.
- [ ] Espace/flèches n'agissent pas sur la page (`preventDefault` pendant le jeu) ; la boucle s'arrête et les écouteurs sont retirés en quittant ou à la fin.
- [ ] Fin : victoire → « 🏁 Bravo ! » bref puis `onFin(resultatParcours(...))` ; défaite → idem avec « Oh non ! ». `main.js` : `texteBonnes` affiche pour `parcours` « 👾 N monstre(s) battu(s) ».
- [ ] `?jeu=parcours` lance le jeu même si l'option Jeux 2D est sur NON.

**Verify:** `node --test challenge/test/` et `challenge/tools/lint.sh` verts ; captures headless de `?jeu=parcours` (début du parcours) et d'un combat ouvert ; partie jouée à la main au clavier jusqu'au drapeau.

**Steps:**

- [ ] **Step 1:** test de `entrees.js`, échec, implémentation, vert.
- [ ] **Step 2:** `ui-plateforme.js` : boucle `requestAnimationFrame` → `pas(monde, lire(entrees), dt)` ; sur passage en `combat` → `ouvrirCombat(c, rangMonstre(monde, monde.combat))` et carte de question ; sur `fini` → fin.
- [ ] **Step 3:** branchement `main.js` (`jouer` passe `etat.profil.look`), CSS de la carte de combat et du canvas.
- [ ] **Step 4:** captures headless, vérification à la main, commit `feat(challenge): écran du jeu de plateforme`.

---

### Task 6: Documentation et mise en ligne

**Goal:** Documenter le nouveau jeu et le déployer.

**Files:**
- Modify: `CLAUDE.md` (section *Spécificités challenge/* : 17 jeux, famille jeux2d, `plateforme/`, `?ecran=parametres`, `?jeu=parcours`, champ `jeux2d`)

**Acceptance Criteria:**
- [ ] `CLAUDE.md` décrit les paramètres, le parcours et ses modules.
- [ ] `./deploy/deploy.sh` terminé et `curl -s http://challenge.local/js/ui-plateforme.js` renvoie le fichier.

**Verify:** `curl -s -o /dev/null -w '%{http_code}' http://challenge.local/js/ui-plateforme.js` → `200`.

**Steps:**

- [ ] **Step 1:** mettre à jour `CLAUDE.md`, commit `docs: jeu de plateforme de challenge`.
- [ ] **Step 2:** déployer, vérifier avec `curl`.
