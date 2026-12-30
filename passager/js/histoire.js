// Toute l'histoire. {nom} = prénom de la joueuse. Une étape par ligne :
//  dire: [[qui, texte, voix?]…]   aller: lieu    course: circuit   ramasser: [lieux]   fuir: lieu   tunnel: true
//  question: {texte, choix, bon, mauvais}   evt: [[nom, …args]]  (voir EVENEMENTS dans main.js)
//  but: texte affiché en haut de l'écran
export const LEO = 'Léo', NORA = '???', RADIO = 'Radio Phare';
export const CASSETTES = [
    { x: -110, z: 548 }, { x: 384, z: 482 }, { x: -60, z: 128 }, { x: 160, z: 350 },
];
export const NUITS = [
    {
        titre: 'Nuit 1 — Bienvenue à Port-Sombre', ciel: 'soir', depart: [-300, 420.5, 1.35],
        intro: ['Port-Sombre. Une petite ville entre la mer et la montagne.', 'Ici, chaque année, il y avait une grande course, à minuit. La plus belle du pays.', 'Personne ne l’a plus jamais courue depuis 1987.', 'Cette année, elle revient. Et toi, {nom}, tu veux la gagner.'],
        etapes: [
            { dire: [[LEO, 'Allô {nom} ? C’est Léo, du garage ! Suis la ligne bleue sur la route, je t’attends en ville.']] },
            { aller: 'garage', but: 'Suis la ligne bleue jusqu’au garage de Léo' },
            { dire: [[LEO, 'Te voilà ! Jolie petite Puce. Elle n’est pas rapide, mais elle est courageuse.'], [LEO, 'La Course de Minuit a lieu dans trois nuits. Pour t’inscrire, il faut d’abord finir une course dans la ville.'], [LEO, 'Ah, et un conseil : ne prends jamais personne en stop, ici. Jamais.']] },
            { course: 'centre', but: 'Va au départ de la course du Centre' },
            { dire: [[LEO, 'Pas mal du tout ! Avec tes pièces, passe me voir au garage : on peut peindre, changer les roues, ou même acheter une autre voiture.'], [LEO, 'Avant de rentrer, tu peux déposer ce colis au port ? Merci !']] },
            { aller: 'port', but: 'Dépose le colis au port' },
            { evt: [['ciel', 'nuit']], dire: [[RADIO, '… Il est minuit pile, sur Radio Phare. Bonne nuit à tous ceux qui roulent seuls.', 'radio1'], [RADIO, '… Et bonne nuit à celle qui est assise derrière.', 'radio2']] },
            { evt: [['nora', 1]], aller: 'garage', but: 'Rentre au garage… (et ne regarde pas trop le rétroviseur)' },
            { evt: [['nora', 0]], dire: [[LEO, 'Tu en fais une tête ! On dirait que tu as vu un fantôme.'], [LEO, 'Tiens, c’est drôle… Ton siège arrière est tout mouillé.']] },
        ],
    },
    {
        titre: 'Nuit 2 — La place de derrière', ciel: 'nuit', depart: [-90, 433, 1.57],
        intro: ['La nuit suivante.', 'Tu as séché le siège arrière. Tu as fermé les portières à clé.', 'Et sur la vitre, de l’intérieur, il y a la trace d’une main.'],
        etapes: [
            { dire: [[LEO, 'Salut {nom} ! Le gardien du phare attend une pièce de moteur. Tu veux bien la lui apporter ?']] },
            { evt: [['nora', 1]], aller: 'phare', but: 'Apporte la pièce au phare' },
            { dire: [['Le gardien', 'Ah, merci ! C’est gentil d’être venues jusqu’ici, toutes les deux.'], ['Le gardien', '… Comment ça, « toutes les deux » ? Eh bien, toi, et la jeune fille à l’arrière.'], ['Le gardien', 'Elle a froid, la pauvre. Elle devrait enlever son ciré mouillé.']] },
            { evt: [['nora', 2], ['voix', 'nora1']], dire: [[NORA, '« Tourne. Vers le bois. »', 'nora1']] },
            { aller: 'cinema', but: 'Quelqu’un veut que tu ailles au vieux drive-in, dans le bois' },
            { evt: [['ecran', true], ['bruit', 'projecteur']], dire: [['', 'Le vieux projecteur se rallume tout seul. L’écran s’éclaire.'], ['', '« LA COURSE DE MINUIT, 13 octobre 1987. N° 13 : Victor Morane, pilote (et une passagère). »'], ['', 'La voiture n° 13 est entrée dans le tunnel, ce soir-là. Elle n’en est jamais ressortie.']] },
            { evt: [['noire', 70], ['nora', 0], ['bruit', 'moteurNoir']], fuir: 'garage', but: 'UNE VOITURE NOIRE TE SUIT ! Retourne vite au garage !' },
            { evt: [['noireFin']], dire: [[LEO, 'Une voiture noire ? Sans conducteur ? … La n° 13 ?'], [LEO, 'Non. Non, non, non. Elle est au fond du tunnel depuis presque quarante ans, {nom}.']] },
            { evt: [['screamer']], dire: [['', 'Tu regardes dans le rétroviseur. La place est vide.'], ['', 'Sur le siège, il y a une vieille cassette. Dessus, au feutre : « ÉCOUTE-MOI ».']] },
        ],
    },
    {
        titre: 'Nuit 3 — Le tunnel', ciel: 'nuit', brume: 1, depart: [-90, 433, 1.57],
        intro: ['Troisième nuit. Le brouillard est descendu de la montagne.', 'Tu as mis la cassette dans l’autoradio. On n’entend que la pluie, et une respiration.', 'Il en manque quatre autres.'],
        etapes: [
            { ramasser: CASSETTES, but: 'Trouve les 4 cassettes perdues dans la ville et le bois', chacune: [
                [[NORA, '« Je m’appelle Nora. J’ai dix-neuf ans. Et je conduis plus vite que tout le monde ici. »', 'nora2']],
                [[NORA, '« Ils ont dit : une fille ne peut pas être pilote. Alors ils ont écrit le nom de Victor sur la voiture. »', 'nora3']],
                [[NORA, '« Mais Victor n’est jamais monté dedans. Il avait trop peur du tunnel. »', 'nora4']],
                [[NORA, '« Cette nuit-là, j’étais seule. J’étais première. Et personne ne l’a jamais su. »', 'nora5']],
            ] },
            { evt: [['nora', 2]], dire: [[LEO, 'Alors… ce n’était pas la passagère. C’était LA PILOTE ?'], [LEO, 'Et la voiture noire… elle ne te poursuit pas, {nom}. Elle cherche quelqu’un.'], [NORA, '« Le tunnel. »', 'nora6']] },
            { aller: 'tunnel', but: 'Monte au tunnel de Port-Sombre' },
            { tunnel: true, but: 'Traverse le tunnel' },
            { evt: [['screamer'], ['nora', 0], ['noire', 80], ['bruit', 'moteurNoir']], fuir: 'phare', but: 'ELLE EST SORTIE DU TUNNEL DERRIÈRE TOI ! Fonce jusqu’à la lumière du phare !' },
            { evt: [['noireFin']], dire: [['Le gardien', 'Elle s’arrête toujours devant la lumière. Elle a peur, je crois. Comme un chien qui a perdu sa maîtresse.'], ['Le gardien', 'Demain, c’est la Course de Minuit. Si tu veux que ça s’arrête… rends-lui son volant.']] },
        ],
    },
    {
        titre: 'Nuit 4 — La Course de Minuit', ciel: 'nuit', pluie: 1, depart: [-140, 433, 1.57],
        intro: ['Dernière nuit. L’orage est sur Port-Sombre.', 'Les autres pilotes ont abandonné. Il fait trop noir. Il pleut trop fort.', 'Sur la ligne de départ, il n’y a que toi.', 'Et, juste à côté, une voiture noire, sans personne au volant.'],
        etapes: [
            { evt: [['nora', 2]], dire: [[RADIO, '… Il est minuit, sur Radio Phare. La course va commencer. Deux voitures au départ. Trois pilotes.', 'radio3']] },
            { course: 'boucle', duel: true, jusqua: 'tunnel', but: 'Va sur la ligne de départ de la Grande Boucle' },
            { evt: [['arret']], dire: [['', 'Au milieu du tunnel, la voiture noire freine. Elle s’arrête. Toi aussi.'], ['', 'Sa portière s’ouvre toute seule. Derrière toi, quelqu’un respire.'], [NORA, '« … »']] },
            { question: { texte: 'Nora te regarde dans le rétroviseur. Que lui dis-tu ?', choix: ['« Sors de ma voiture ! »', '« C’est toi, la pilote. Reprends ton volant. »', '« Tu es une passagère, reste derrière. »'], bon: 1 } },
            { evt: [['noraSort']], dire: [[NORA, '« Merci, {nom}. »', 'nora7'], ['', 'La portière arrière claque. Et pour la première fois depuis 1987, les phares de la n° 13 s’allument.'], [NORA, '« On finit la course ? »', 'nora8']] },
            { course: 'boucle', duel: true, reprise: true, but: 'Finis la course avec Nora !' },
            { evt: [['ciel', 'soir'], ['nora', 0]], dire: [[RADIO, '… Il est sept heures, sur Radio Phare. Et la Course de Minuit a enfin une gagnante.', 'radio4']] },
        ],
        fin: ['Au lever du soleil, la voiture noire a disparu.', 'Sur la ligne d’arrivée, il reste seulement deux traces de pneus… et un ciré jaune, bien plié. Il est sec.', 'Au garage, Léo a décroché la vieille coupe de 1987. Il a gratté le nom de Victor.', 'À la place, il a gravé : « NORA, pilote. »', 'Et en dessous : « {nom}, pilote. »', 'Certaines nuits, à minuit pile, on voit encore deux phares sur la route de la côte.', 'Maintenant, tu sais qui conduit.'],
    },
];
