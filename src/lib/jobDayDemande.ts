export function isJobDayDemande(demande: {
  evenement_type?: string | null
  type_demande?: string | null
}): boolean {
  const ev = (demande.evenement_type || '').toLowerCase()
  const type = (demande.type_demande || '').toLowerCase()
  return (
    ev === 'jobday' ||
    ev === 'job_day' ||
    ev === 'evenement' ||
    type === 'evenement' ||
    type === 'jobday'
  )
}

export function fmtDateJobDay(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso.includes('T') ? iso : `${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function fmtDateJobDayCourte(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso.includes('T') ? iso : `${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/** Mention affichée sur les cartes demande et candidature. */
export function mentionJobDayCarte(dateIso?: string | null) {
  const date = fmtDateJobDayCourte(dateIso)
  if (date) return `Journée de recrutement — Job Day le ${date} au COP CMC Souss-Massa`
  return 'Journée de recrutement — Job Day au COP CMC Souss-Massa'
}

export const LIEU_JOB_DAY_DEFAUT = 'COP Space — CMC Souss-Massa, Agadir'

export function objetConvocationJobDay(entreprise: string) {
  return `Convocation au Job Day — ${entreprise} — COP Space CMC Souss-Massa`
}

export function corpsConvocationJobDay(params: {
  prenom?: string
  nom?: string
  entreprise: string
  poste?: string
  dateLabel: string
  heure: string
  lieu: string
}) {
  const identite = [params.prenom, params.nom].filter(Boolean).join(' ').trim() || 'Madame, Monsieur'
  const poste = params.poste?.trim()
  return `Madame, Monsieur${identite && identite !== 'Madame, Monsieur' ? ` ${identite}` : ''},

Nous avons le plaisir de vous convier au Job Day organisé par le Centre d’Orientation Professionnelle (COP Space) du CMC Souss-Massa, en partenariat avec l’entreprise ${params.entreprise}.

Votre candidature${poste ? ` au poste de « ${poste} »` : ''} a été retenue à l’issue de l’étude de votre CV. Vous êtes donc convoqué(e) à cette journée de recrutement.

Date : ${params.dateLabel || 'à confirmer'}
Heure : ${params.heure || 'à confirmer'}
Lieu : ${params.lieu || LIEU_JOB_DAY_DEFAUT}

Vous êtes prié(e) de vous présenter muni(e) d’un exemplaire imprimé de votre CV.

En cas d’empêchement, merci de nous en informer dans les meilleurs délais.

Nous vous souhaitons plein succès et vous prions d’agréer, Madame, Monsieur, l’expression de nos salutations distinguées.

L’équipe COP Space
Centre d’Orientation Professionnelle
CMC Souss-Massa`
}
