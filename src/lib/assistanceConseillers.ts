/** Noms autorisés sur le formulaire d’assistance stagiaires. */
export const CONSEILLERS_ASSISTANCE_AUTORISES = [
  'ABDELHAMID INAJJAREN',
  'SIHAME EL OMARI',
  'SIHAM EL OMARI',
  'IMANE IDRISSI',
  'SARA HANZAZE',
  'FATIMAEZZAHRA AMORI',
]

export function normalizeName(value: string): string {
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

/** Rattache un responsable COP / animateur (texte libre) au profil conseiller. */
export function matchResponsableCop(responsable: string, prenom: string, nom: string): boolean {
  const r = normalizeName(responsable)
  if (!r) return false
  const prenomN = normalizeName(prenom)
  const nomN = normalizeName(nom)
  const full = `${prenomN} ${nomN}`.trim()
  const reverse = `${nomN} ${prenomN}`.trim()
  if (r.includes(full) || r.includes(reverse) || full.includes(r)) return true

  const prenomStem = prenomN.startsWith('SIHAM') ? 'SIHAM' : prenomN
  const prenomOk =
    r.includes(prenomN) ||
    (prenomStem === 'SIHAM' && (r.includes('SIHAM') || r.includes('SIHAME')))
  const nomOk = nomN.split(' ').filter((t) => t.length > 1).every((t) => {
    if (r.includes(t)) return true
    return r.split(' ').some((rt) => rt.length > 2 && (t.includes(rt) || rt.includes(t)))
  })
  return prenomOk && nomOk
}
