import type {
  HomeAcquisition,
  RoomLayout,
  SeasonalEventId,
  HomeItem,
  HomeItemId,
  ItemCategory,
  OutfitItem,
  RoomId,
  ShopItem,
  SlotId,
} from './home.types';

const prix = (seeds: number): HomeAcquisition => ({ kind: 'prix', seeds });
const serie = (days: number): HomeAcquisition => ({
  kind: 'palier',
  unlock: { kind: 'serie', days },
});
const seances = (count: number): HomeAcquisition => ({
  kind: 'palier',
  unlock: { kind: 'seances', count },
});
const recettes = (count: number): HomeAcquisition => ({
  kind: 'palier',
  unlock: { kind: 'recettes', count },
});
const quiz = (count: number): HomeAcquisition => ({
  kind: 'palier',
  unlock: { kind: 'quiz', count },
});
const niveau = (level: number): HomeAcquisition => ({
  kind: 'palier',
  unlock: { kind: 'niveau', level },
});

const SOL: readonly SlotId[] = ['sol-gauche', 'sol-droit'];

function deco(
  id: HomeItemId,
  category: ItemCategory,
  label: string,
  emoji: string,
  slots: readonly SlotId[],
  acquisition: HomeAcquisition,
  line: string,
  plant = false,
  extra: { readonly rooms?: readonly RoomId[]; readonly event?: SeasonalEventId } = {},
): HomeItem {
  return {
    kind: 'deco',
    id,
    category,
    label,
    emoji,
    slots,
    acquisition,
    line,
    ...(plant ? { plant: true } : {}),
    ...extra,
  };
}

/** Objet de l'édition Noël : prix en graines, achetable en décembre, gardé pour toujours. */
const noel = (
  id: HomeItemId,
  label: string,
  emoji: string,
  slots: readonly SlotId[],
  seeds: number,
  line: string,
): HomeItem => deco(id, 'noel', label, emoji, slots, prix(seeds), line, false, { event: 'noel' });

/**
 * Objets de décoration (ADR 0016, section 3) : prix en graines OU palier. Les prix vont de 15 à
 * 120 graines (une bonne journée en rapporte une trentaine).
 */
export const HOME_ITEMS: readonly HomeItem[] = [
  // Meubles
  deco('pouf', 'meubles', 'Pouf tressé', '🧺', SOL, prix(15), 'Mon coin préféré pour rêvasser.'),
  deco('canape', 'meubles', 'Canapé sauge', '🛋️', SOL, prix(90), 'On se fait une sieste ?'),
  deco('fauteuil', 'meubles', 'Fauteuil moutarde', '💺', SOL, prix(60), 'Parfait pour lire.'),
  deco(
    'bibliotheque',
    'meubles',
    'Bibliothèque',
    '📚',
    SOL,
    quiz(10),
    'Tous ces quiz, ça donne envie de lire !',
  ),
  deco('commode', 'meubles', 'Commode en bois', '🗄️', SOL, prix(55), 'J’y range mes chaussettes.'),
  deco(
    'panier-dodo',
    'meubles',
    'Panier douillet',
    '🛏️',
    SOL,
    prix(40),
    'Mon lit pour la nuit, tout doux.',
  ),
  // Plantes
  deco(
    'monstera',
    'plantes',
    'Monstera',
    '🪴',
    SOL,
    prix(45),
    'Ses feuilles ont des petites fenêtres !',
    true,
  ),
  deco(
    'olivier',
    'plantes',
    'Olivier en pot',
    '🫒',
    SOL,
    serie(14),
    'Un olivier, ça pousse tranquillement, comme nous.',
    true,
  ),
  deco(
    'cactus',
    'plantes',
    'Cactus',
    '🌵',
    ['etagere'],
    prix(15),
    'Il ne pique que si on insiste.',
    true,
  ),
  deco(
    'succulentes',
    'plantes',
    'Succulentes',
    '🌱',
    ['etagere'],
    prix(20),
    'Trois petites plantes grassouillettes.',
    true,
  ),
  deco('bonsai', 'plantes', 'Bonsaï', '🌳', ['etagere'], prix(50), 'Un arbre en miniature.', true),
  deco('lavande', 'plantes', 'Lavande', '💜', ['etagere'], prix(25), 'Hmm, ça sent bon !', true),
  deco(
    'pothos',
    'plantes',
    'Pothos suspendu',
    '🍃',
    ['plafond'],
    prix(35),
    'Il descend, il descend…',
    true,
  ),
  // Lumières
  deco(
    'suspension-rotin',
    'lumieres',
    'Suspension en rotin',
    '💡',
    ['plafond'],
    prix(40),
    'Une lumière toute douce.',
  ),
  deco(
    'guirlande',
    'lumieres',
    'Guirlande lumineuse',
    '✨',
    ['plafond'],
    serie(7),
    'Ça scintille, comme notre série !',
  ),
  deco('lampadaire', 'lumieres', 'Lampadaire arc', '🛋️', SOL, prix(50), 'Lumière pour le soir.'),
  deco(
    'lampe-champignon',
    'lumieres',
    'Lampe champignon',
    '🍄',
    ['etagere'],
    prix(30),
    'Une veilleuse rigolote.',
  ),
  // Murs : décoration
  deco(
    'poster-legumes',
    'murs',
    'Affiche des légumes',
    '🥕',
    ['mur'],
    prix(20),
    'Mes légumes préférés, en grand !',
  ),
  deco(
    'tableau-montagne',
    'murs',
    'Tableau montagne',
    '🏔️',
    ['mur'],
    prix(45),
    'Un jour, on ira marcher là-haut.',
  ),
  deco('horloge', 'murs', 'Horloge ronde', '🕰️', ['mur'], quiz(25), 'Tic-tac, l’heure du quiz ?'),
  deco('miroir-soleil', 'murs', 'Miroir soleil', '🌞', ['mur'], prix(55), 'Coucou, c’est moi !'),
  deco('macrame', 'murs', 'Macramé', '🪢', ['mur'], prix(35), 'Fait de nœuds tout doux.'),
  deco(
    'poster-agrumes',
    'murs',
    'Affiche des agrumes',
    '🍋',
    ['mur'],
    recettes(5),
    'Un peu de soleil acidulé.',
  ),
  // Murs : papiers peints
  deco(
    'papier-rayures',
    'murs',
    'Papier peint rayé',
    '〰️',
    ['murs'],
    prix(40),
    'Des rayures sauge, très chic.',
  ),
  deco(
    'papier-feuillage',
    'murs',
    'Papier peint feuillage',
    '🌿',
    ['murs'],
    prix(70),
    'On se croirait dans une serre.',
  ),
  deco(
    'papier-pois',
    'murs',
    'Papier peint à pois',
    '🫧',
    ['murs'],
    prix(50),
    'Des petits pois pêche !',
  ),
  deco(
    'papier-nuit',
    'murs',
    'Papier peint étoilé',
    '🌌',
    ['murs'],
    niveau(6),
    'Des étoiles même en plein jour.',
  ),
  // Sols et tapis
  deco('sol-damier', 'sols', 'Carrelage damier', '🏁', ['sol'], prix(50), 'Un damier pour danser.'),
  deco(
    'sol-chevrons',
    'sols',
    'Parquet à chevrons',
    '🪵',
    ['sol'],
    prix(70),
    'Un parquet d’autrefois.',
  ),
  deco(
    'sol-terracotta',
    'sols',
    'Tomettes',
    '🧱',
    ['sol'],
    prix(60),
    'Des tomettes comme dans le Sud.',
  ),
  deco(
    'tapis-sauge',
    'sols',
    'Tapis rond sauge',
    '🟢',
    ['tapis'],
    prix(25),
    'Tout doux sous les pieds.',
  ),
  deco('tapis-berbere', 'sols', 'Tapis berbère', '🔶', ['tapis'], prix(55), 'Plein de motifs.'),
  deco(
    'tapis-arc',
    'sols',
    'Tapis arc-en-ciel',
    '🌈',
    ['tapis'],
    niveau(5),
    'Toutes les couleurs !',
  ),
  deco(
    'tapis-nuage',
    'sols',
    'Tapis nuage',
    '☁️',
    ['tapis'],
    prix(45),
    'Comme marcher sur un nuage.',
  ),
  // Fenêtres
  deco(
    'fenetre-arrondie',
    'fenetres',
    'Fenêtre arrondie',
    '🪟',
    ['fenetre'],
    prix(45),
    'Regarde le ciel avec moi.',
  ),
  deco(
    'fenetre-hublot',
    'fenetres',
    'Hublot',
    '⭕',
    ['fenetre'],
    prix(40),
    'On dirait un bateau !',
  ),
  deco(
    'fenetre-atelier',
    'fenetres',
    'Verrière d’atelier',
    '🔲',
    ['fenetre'],
    niveau(8),
    'Plein de lumière !',
  ),
  // Cuisine
  deco('theiere', 'cuisine', 'Théière', '🫖', ['etagere'], prix(20), 'Une petite infusion ?'),
  deco('bocaux', 'cuisine', 'Bocaux', '🫙', ['etagere'], prix(25), 'Lentilles, pois chiches, riz…'),
  deco(
    'corbeille-fruits',
    'cuisine',
    'Corbeille de fruits',
    '🍎',
    ['etagere'],
    recettes(10),
    'Des fruits de saison, miam.',
  ),
  deco('frigo-retro', 'cuisine', 'Frigo rétro', '🧊', SOL, recettes(25), 'Plein de bonnes choses.'),
  // Sport (accessoires sportifs, ADR 0015)
  deco(
    'tapis-yoga',
    'sport',
    'Tapis de yoga',
    '🧘',
    ['tapis'],
    seances(1),
    'On s’étire ensemble ?',
  ),
  deco('halteres', 'sport', 'Haltères', '🏋️', SOL, seances(3), 'Hop, une petite série !'),
  deco('ballon', 'sport', 'Ballon de gym', '⚪', SOL, seances(5), 'Boing, boing !'),
  deco(
    'espalier',
    'sport',
    'Espalier',
    '🪜',
    ['mur'],
    seances(10),
    'Pour grimper vers le plafond.',
  ),
  deco(
    'coupe',
    'sport',
    'Coupe',
    '🏆',
    ['etagere'],
    seances(20),
    'Vingt séances, quelle régularité !',
  ),
  // Animaux
  deco(
    'poisson',
    'animaux',
    'Poisson rouge',
    '🐟',
    ['animal'],
    prix(60),
    'Bloup ! Il dit bonjour.',
  ),
  deco(
    'chat-plante',
    'animaux',
    'Chat-plante',
    '🐱',
    ['animal'],
    prix(100),
    'Un chat qui pousse dans un pot. Il ronronne !',
  ),
  deco('escargot', 'animaux', 'Escargot', '🐌', ['animal'], prix(40), 'Il prend son temps.'),
  deco(
    'oiseau',
    'animaux',
    'Petit oiseau',
    '🐦',
    ['animal'],
    prix(80),
    'Cui-cui ! Il chante le matin.',
  ),
  // Chambre et salle de bain (section 12) : le lit et la baignoire sont les cadeaux d'ouverture.
  deco(
    'lit-douillet',
    'meubles',
    'Lit douillet',
    '🛏️',
    ['sol-gauche'],
    niveau(6),
    'Un vrai lit, avec une couette toute gonflée !',
    false,
    { rooms: ['chambre'] },
  ),
  deco(
    'veilleuse-lune',
    'lumieres',
    'Veilleuse lune',
    '🌙',
    ['etagere'],
    prix(30),
    'Une petite lune pour faire de beaux rêves.',
  ),
  deco(
    'baignoire',
    'meubles',
    'Baignoire à pieds',
    '🛁',
    ['sol-gauche'],
    niveau(8),
    'Plein de mousse, et hop, au bain !',
    false,
    { rooms: ['salle-de-bain'] },
  ),
  deco('canard', 'animaux', 'Canard de bain', '🦆', ['etagere'], prix(15), 'Coin coin !'),
  // Édition Noël (section 13) : huit objets limités, dont le pull de Nutry (tenues).
  noel('sapin-noel', 'Sapin de Noël', '🎄', SOL, 60, 'Il sent bon la forêt !'),
  noel('boules-noel', 'Boules de Noël', '🔴', ['plafond'], 25, 'Elles brillent comme des bonbons.'),
  noel('chaussettes-noel', 'Chaussettes au mur', '🧦', ['mur'], 30, 'Une pour toi, une pour moi.'),
  noel('couronne-noel', 'Couronne de porte', '💚', ['porte'], 35, 'Bienvenue chez nous !'),
  noel('lampe-flocon', 'Lampe flocon', '❄️', ['etagere'], 30, 'Un flocon qui ne fond jamais.'),
  noel('bonhomme-neige', 'Bonhomme de neige', '⛄', SOL, 45, 'Il a une carotte en guise de nez !'),
  noel(
    'chocolat-chaud',
    'Chocolat chaud',
    '☕',
    ['etagere'],
    15,
    'Tout chaud, avec de la cannelle.',
  ),
];

/** Tenues de Nutry vendues en boutique (portées via « Personnaliser Nutry »). */
export const OUTFIT_ITEMS: readonly OutfitItem[] = [
  {
    kind: 'tenue',
    id: 'chapeau-de-paille',
    category: 'tenues',
    label: 'Chapeau de paille',
    emoji: '👒',
    acquisition: prix(60),
    line: 'Parfait pour le marché.',
  },
  {
    kind: 'tenue',
    id: 'couronne-de-fleurs',
    category: 'tenues',
    label: 'Couronne de fleurs',
    emoji: '🌸',
    acquisition: prix(70),
    line: 'Je sens le printemps !',
  },
  {
    kind: 'tenue',
    id: 'noeud-papillon',
    category: 'tenues',
    label: 'Nœud papillon',
    emoji: '🎀',
    acquisition: prix(35),
    line: 'Très élégant, non ?',
  },
  {
    kind: 'tenue',
    id: 'lunettes-de-soleil',
    category: 'tenues',
    label: 'Lunettes de soleil',
    emoji: '🕶️',
    acquisition: prix(45),
    line: 'Trop la classe.',
  },
  {
    kind: 'tenue',
    id: 'pull-tricot',
    category: 'tenues',
    label: 'Pull tricoté',
    emoji: '🧶',
    acquisition: prix(80),
    line: 'Tout chaud pour l’hiver.',
  },
  {
    kind: 'tenue',
    id: 'pull-de-noel',
    category: 'noel',
    label: 'Pull de Noël',
    emoji: '🧥',
    acquisition: prix(50),
    line: 'Avec des flocons et un sapin !',
    event: 'noel',
  },
];

export const SHOP_ITEMS: readonly ShopItem[] = [...HOME_ITEMS, ...OUTFIT_ITEMS];

export const CATEGORY_LABELS: Readonly<Record<ItemCategory, string>> = {
  meubles: 'Meubles',
  plantes: 'Plantes',
  lumieres: 'Lumières',
  murs: 'Murs',
  sols: 'Sols et tapis',
  fenetres: 'Fenêtres',
  cuisine: 'Cuisine',
  sport: 'Sport',
  animaux: 'Animaux',
  tenues: 'Tenues',
  noel: 'Édition Noël',
};

export const ROOM_LABELS: Readonly<Record<RoomId, string>> = {
  salon: 'Salon',
  cuisine: 'Cuisine',
  balcon: 'Balcon',
  'salle-de-sport': 'Salle de sport',
  chambre: 'Chambre',
  'salle-de-bain': 'Salle de bain',
};

export const SLOT_LABELS: Readonly<Record<SlotId, string>> = {
  murs: 'les murs',
  sol: 'le sol',
  fenetre: 'la fenêtre',
  plafond: 'le plafond',
  mur: 'le mur',
  etagere: 'l’étagère',
  'sol-gauche': 'le sol, à gauche',
  'sol-droit': 'le sol, à droite',
  tapis: 'le tapis',
  animal: 'le coin des animaux',
  porte: 'la porte',
};

/** Niveau de maison qui ouvre chaque pièce (le salon dès le niveau 1). */
export const ROOM_LEVELS: Readonly<Record<RoomId, number>> = {
  salon: 1,
  cuisine: 2,
  balcon: 3,
  'salle-de-sport': 4,
  chambre: 6,
  'salle-de-bain': 8,
};

/** Emplacements d'une pièce intérieure (la porte reçoit une couronne). */
const INDOOR_SLOTS: readonly SlotId[] = [
  'murs',
  'sol',
  'fenetre',
  'plafond',
  'mur',
  'etagere',
  'sol-gauche',
  'sol-droit',
  'tapis',
  'animal',
  'porte',
];

/** Emplacements de chaque pièce (le balcon n'a ni murs, ni fenêtre, ni mur, ni porte à décorer). */
export const ROOM_SLOTS: Readonly<Record<RoomId, readonly SlotId[]>> = {
  salon: INDOOR_SLOTS,
  cuisine: INDOOR_SLOTS,
  balcon: ['sol', 'plafond', 'etagere', 'sol-gauche', 'sol-droit', 'tapis', 'animal'],
  'salle-de-sport': INDOOR_SLOTS,
  chambre: INDOOR_SLOTS,
  'salle-de-bain': INDOOR_SLOTS,
};

/**
 * Agencement d'une pièce à son ouverture, si elle n'a jamais été touchée : la chambre reçoit son
 * lit, la salle de bain sa baignoire (cadeaux du niveau qui les ouvre).
 */
export const ROOM_OPENING_LAYOUTS: Readonly<Partial<Record<RoomId, RoomLayout>>> = {
  chambre: { 'sol-gauche': 'lit-douillet' },
  'salle-de-bain': { 'sol-gauche': 'baignoire' },
};
