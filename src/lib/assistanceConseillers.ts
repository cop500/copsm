/** Noms autorisés sur le formulaire d’assistance stagiaires. */
export const CONSEILLERS_ASSISTANCE_AUTORISES = [
  'ABDELHAMID INAJJAREN',
  'SIHAME EL OMARI',
  'SIHAM EL OMARI',
  'IMANE IDRISSI',
  'SARA HANZAZE',
  'FATIMAEZZAHRA AMORI',
]

function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
}

export function matchConseillerAssistance(prenom: string, nom: string): boolean {
  const prenomN = normalizeName(prenom)
  const nomN = normalizeName(nom)
  const full = `${prenomN} ${nomN}`.trim()
  const reverse = `${nomN} ${prenomN}`.trim()

  const aliasMatch = CONSEILLERS_ASSISTANCE_AUTORISES.some((autorise) => {
    const a = normalizeName(autorise)
    return full.includes(a) || a.includes(full) || reverse.includes(a) || a.includes(reverse)
  })
  if (aliasMatch) return true

  // Sihame / Siham El Omari : le prénom a été corrigé en base
  const isSihame =
    (prenomN.startsWith('SIHAM') && nomN.includes('OMARI')) ||
    (nomN.startsWith('SIHAM') && prenomN.includes('OMARI'))
  return isSihame
}
