export type NiveauFormation = 'TS' | 'T' | 'Q'

export const NIVEAU_LIBELLE: Record<NiveauFormation, string> = {
  TS: 'Technicien spécialisé',
  T: 'Technicien',
  Q: 'Qualification',
}

export type CatalogueFiliereOffre = {
  id: string
  nom: string
  niveau: NiveauFormation
}

export type CataloguePoleOffre = {
  cle: string
  nom: string
  photo: string
  aliases: string[]
  filieres: CatalogueFiliereOffre[]
}

function slug(nom: string) {
  return nom
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function f(nom: string, niveau: NiveauFormation): CatalogueFiliereOffre {
  return { id: `${niveau}-${slug(nom)}`, nom, niveau }
}

/** Offre entreprises : pôles, filières et niveaux issus du fichier Excel CMC. */
export const CATALOGUE_DEMANDE_ENTREPRISE: CataloguePoleOffre[] = [
  {
    cle: 'agriculture',
    nom: 'Agriculture',
    photo: '/Agriculture.png',
    aliases: ['agriculture'],
    filieres: [
      f('Techniques Agricoles option Production végétale', 'TS'),
      f('Techniques Agricoles option Agriculture Biologique', 'TS'),
      f('Techniques Agricoles option Gestion des Sols et systèmes d’Irrigation', 'TS'),
      f('Management Agricole option Commercialisation des Produits Agricoles (Agrobusiness)', 'TS'),
      f('Opérateur Agricole option Serriste', 'Q'),
    ],
  },
  {
    cle: 'artisanat',
    nom: 'Artisanat',
    photo: '/Artisanat.png',
    aliases: ['artisanat'],
    filieres: [
      f('Haute couture', 'T'),
      f('Bijouterie', 'T'),
      f('Maroquinerie', 'T'),
      f('Tapisserie', 'T'),
    ],
  },
  {
    cle: 'arts-graphiques',
    nom: 'Arts et industrie Graphiques',
    photo: '/Arts et industrie Graphiques.png',
    aliases: ['graphique', 'arts et industrie'],
    filieres: [
      f('Infographie prépresse', 'TS'),
      f('Production Graphique option Support d’impression et d’emballage', 'TS'),
      f('Production Graphique option Impression Digitale', 'TS'),
    ],
  },
  {
    cle: 'btp',
    nom: 'Bâtiment et Travaux Publics',
    photo: '/Bâtiment et Travaux Publics.png',
    aliases: ['btp', 'batiment', 'travaux public'],
    filieres: [
      f('Génie Civil option méthodes en BTP', 'TS'),
      f('Génie Civil option Laboratoire BTP', 'TS'),
      f('Bâtiment option Métreur', 'T'),
      f('Menuiserie option Aluminium et Bois', 'Q'),
    ],
  },
  {
    cle: 'digital',
    nom: 'Digital et Intelligence Artificielle',
    photo: '/Digital et Intelligence Artificielle.png',
    aliases: ['digital', 'intelligence artificielle'],
    filieres: [
      f('Infrastructure Digitale option Systèmes et Réseaux', 'TS'),
      f('Infrastructure Digitale option Cyber sécurité', 'TS'),
      f('Infrastructure Digitale option Cloud Computing', 'TS'),
      f('Développement Digital option Web Full Stack', 'TS'),
      f('Développement Digital option Applications Mobiles', 'TS'),
      f('Digital Design option UI Designer', 'TS'),
      f('Digital Design option UX Designer', 'TS'),
    ],
  },
  {
    cle: 'gestion',
    nom: 'Gestion & Commerce',
    photo: '/Gestion & Commerce.png',
    aliases: ['gestion', 'commerce'],
    filieres: [
      f('Gestion des Entreprises option Office Manager', 'TS'),
      f('Gestion des Entreprises option Commerce et Marketing', 'TS'),
      f('Gestion des Entreprises option Comptabilité et Finance', 'TS'),
      f('Assistant Administratif option Gestion', 'T'),
    ],
  },
  {
    cle: 'industrie',
    nom: 'Industrie',
    photo: '/Industrie.png',
    aliases: ['industrie'],
    filieres: [
      f('Génie Mécanique option Etudes et Méthodes en Fabrication Mécanique', 'TS'),
      f('Qualité hygiène sécurité Environnement', 'TS'),
      f('Diagnostic et Electronique Embarquée Automobile', 'TS'),
      f('Génie Energétique option Fluide et énergie', 'TS'),
      f('Génie Energétique option Froid Industriel', 'TS'),
      f('Génie Energétique option Thermique industrielle', 'TS'),
      f('Génie électrique option Electromécanique des Systèmes Automatisés', 'TS'),
      f('Génie électrique option Mécatronique', 'TS'),
      f('Génie électrique option Electronique, Automatisme et Robotique', 'TS'),
      f('Technicien en peinture automobile', 'T'),
      f('Electromécanique des Engins Motorisés option Automobile', 'T'),
      f('Production mécanique option Régleur en Fabrication Mécanique', 'T'),
      f('Production mécanique option Construction Métallique', 'T'),
      f('Soudage multi procédés', 'Q'),
      f('Opérateur en Fabrication Mécanique', 'Q'),
    ],
  },
  {
    cle: 'peche',
    nom: 'Pêche',
    photo: '/Pêche.png',
    aliases: ['peche', 'halieut'],
    filieres: [
      f('Aquaculture', 'T'),
      f('Maintenance des instruments électro-navales', 'T'),
      f('Maintenance mécanique navire de pêche', 'T'),
    ],
  },
  {
    cle: 'sante',
    nom: 'Santé',
    photo: '/Santé.png',
    aliases: ['sante'],
    filieres: [
      f('Radiologie', 'TS'),
      f('Analyses médicales', 'TS'),
      f('Installation et maintenance biomédical', 'TS'),
      f('Auxiliaire de Soins option soins généraux', 'TS'),
      f('Ambulancier', 'T'),
      f('Aide-soignant', 'Q'),
      f('Agent brancardier', 'Q'),
    ],
  },
  {
    cle: 'tourisme',
    nom: 'Tourisme & Hôtellerie & Restauration',
    photo: '/Tourisme & Hôtellerie & Restauration.png',
    aliases: ['tourisme', 'hotel', 'restaurant'],
    filieres: [
      f('Management hôtelier option Majordome', 'TS'),
      f('Management hôtelier option Hébergement et Réception', 'TS'),
      f('Management Touristique option Organisateur d’évènements', 'TS'),
      f('Management Touristique option Management des destinations durables', 'TS'),
      f('Arts culinaires option Pâtisserie-Chocolaterie', 'T'),
      f('Arts culinaires option Cuisine Gastronomique', 'T'),
      f('Arts culinaires option Cuisine Marocaine', 'T'),
      f('Service de restauration « l’art de table »', 'T'),
    ],
  },
]

export function normalizePoleNom(nom: string) {
  return (nom || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function offrePourPoleDb(nomPole: string) {
  const n = normalizePoleNom(nomPole)
  if (n.includes('graphique') || (n.includes('art') && n.includes('industrie'))) {
    return CATALOGUE_DEMANDE_ENTREPRISE.find((p) => p.cle === 'arts-graphiques')
  }
  if (n.includes('agro') && !n.includes('agriculture')) {
    return undefined
  }
  if (n.includes('industrie')) {
    return CATALOGUE_DEMANDE_ENTREPRISE.find((p) => p.cle === 'industrie')
  }
  return CATALOGUE_DEMANDE_ENTREPRISE.find((p) => p.aliases.some((a) => n.includes(a)))
}

export function photoPourPole(nomPole: string) {
  return offrePourPoleDb(nomPole)?.photo || null
}

export function polesCatalogueEntreprise<T extends { id: string; nom: string; actif?: boolean }>(
  polesDb: T[]
) {
  return CATALOGUE_DEMANDE_ENTREPRISE.map((offre) => {
    const db = polesDb.find((p) => offrePourPoleDb(p.nom)?.cle === offre.cle)
    return {
      id: db?.id || `pole-${offre.cle}`,
      nom: db?.nom || offre.nom,
      actif: db?.actif !== false,
    }
  })
}

export function filieresCatalogueEntreprise(poles: { id: string; nom: string }[]) {
  return poles.flatMap((pole) => {
    const offre = offrePourPoleDb(pole.nom)
    if (!offre) return []
    return offre.filieres.map((filiere) => ({
      id: `${offre.cle}-${filiere.id}`,
      nom: filiere.nom,
      pole_id: pole.id,
      actif: true,
      niveau: filiere.niveau,
    }))
  })
}
