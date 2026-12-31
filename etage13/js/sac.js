// Le sac de la joueuse et sa tasse de café : règles pures, sans affichage.
// `dos` : ce qu'on découvre en retournant l'objet. {nom} = prénom de la joueuse.
export const OBJETS = {
    lampe: { nom: 'Lampe torche', texte: 'La lampe de l’équipe de nuit. Sur le manche, quelqu’un a gravé un petit « 13 ».' },
    badge: { nom: 'Ton badge', texte: 'Ton prénom s’efface, lettre par lettre. Ne le perds pas.', dos: 'Au dos : « En cas d’oubli, ne pas rapporter. »' },
    cafe: { nom: 'Café brûlant', texte: 'Trois gorgées. Chacune te réveille : tu cours plus vite et tu vois mieux.', action: 'Boire' },
    photo: { nom: 'Photocopie', texte: 'C’est toi, de dos, devant la photocopieuse. Il y a une grande forme pâle au fond.', dos: 'Au dos, à l’encre : « PLUS PRÈS, LA PROCHAINE FOIS. »' },
    dossier: { nom: 'Dossier « {nom} »', texte: 'Il était vide tout à l’heure. Maintenant, il y a une feuille dedans.', dos: 'Au dos, trente et un noms rayés. Le tien est le trente-deuxième.' },
    cle: { nom: 'Clé de chez toi', texte: 'Il n’en existe qu’une seule. C’est ce qu’on t’avait dit.' },
    badgeCamille: { nom: 'Badge de Camille', texte: 'CAMILLE ROUX. Casier 13, station Terminus. La photo a été grattée avec un ongle.', dos: 'Au dos : « Si tu lis ça, il habite déjà chez toi. »' },
    ticket: { nom: 'Ticket de métro', texte: 'Aller simple. Destination : 13e étage. Il était prêt avant que tu arrives.', dos: 'Au dos : « PAS DE RETOUR. »' },
    lettre: { nom: 'Lettre de Camille', texte: '« Quand plus personne ne dit ton nom, IL prend ta place. Reviens. Et dis nos noms. »', dos: 'Au dos, une écriture d’enfant : « moi aussi j’ai un nom ».' },
    fusible: { nom: 'Fusible', texte: 'Il est tiède, comme si quelqu’un venait de le tenir. Il en faut trois.' },
    plaque: { nom: 'Plaque dorée', texte: 'Le nom d’un oublié. Tant que tu la gardes, tu t’en souviens.' },
};
export const DEPART = ['lampe', 'badge'];
export const GORGEES = 3, ENERGIE_GORGEE = 12, ENERGIE_MAX = 30, TASSES_PAR_CAFETIERE = 2;

export class Sac {
    constructor(ids = []) { this.contenu = new Map(); for (const id of ids) this.ajouter(id); }
    ajouter(id) {
        if (!OBJETS[id]) throw new Error(`Objet inconnu : ${id}`);
        this.contenu.set(id, this.nombre(id) + 1);
    }
    /** Enlève tous les exemplaires. */
    retirer(id) { return this.contenu.delete(id); }
    nombre(id) { return this.contenu.get(id) ?? 0; }
    liste() { return [...this.contenu.keys()]; }
}
/** Le sac au début d'un chapitre : tout ce que l'histoire a donné avant (rien à sauvegarder). */
export function sacInitial(chapitres, numero) {
    const sac = new Sac(DEPART);
    for (const t of chapitres.slice(0, numero).flatMap((ch) => ch.taches)) {
        for (const id of Object.values(t.donne ?? {})) if (id !== 'cafe') sac.ajouter(id);
        if (t.retire) sac.retirer(t.retire);
    }
    return sac;
}

export class Tasse {
    constructor() { this.gorgees = GORGEES; }
    get niveau() { return this.gorgees / GORGEES; }
    get vide() { return this.gorgees === 0; }
    /** Une gorgée : renvoie la nouvelle énergie (en secondes). */
    boire(energie) {
        if (this.vide) return energie;
        this.gorgees--;
        return Math.min(ENERGIE_MAX, Math.max(0, energie) + ENERGIE_GORGEE);
    }
}
