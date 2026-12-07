export type DemandeSuiviStatutPublic =
  | 'recue'
  | 'en_traitement'
  | 'cloturee'
  | 'refusee'
  | 'annulee'

export type ProfilSuiviPublic = {
  poste: string
  nb_profils: number
  type_contrat?: string
  duree?: string
}

export type EnqueteSuivi = {
  note_globale: number
  note_delai: number | null
  note_profils: number | null
  note_communication: number | null
  recommandation: 'oui' | 'non' | 'peut_etre' | null
  commentaire: string | null
  created_at: string
}

export type DemandeSuiviPublic = {
  reference: string
  entreprise_nom: string
  type_demande: string
  type_demande_label: string
  created_at: string
  date_cloture: string | null
  statut: DemandeSuiviStatutPublic
  statut_exact: string
  statut_label: string
  message: string
  prise_en_charge: string | null
  prise_en_charge_fonction: string | null
  profils: ProfilSuiviPublic[]
  enquete_ouverte: boolean
  enquete: EnqueteSuivi | null
}

export function normalizeReference(raw: string): string {
  const s = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
  const withPrefix = s.match(/^COP-?(\d{1,6})$/)
  if (withPrefix) return `COP-${withPrefix[1].padStart(4, '0')}`
  const digits = s.match(/^(\d{1,6})$/)
  if (digits) return `COP-${digits[1].padStart(4, '0')}`
  return s
}

export function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase()
}

export function emailsCorrespondent(a: string | null | undefined, b: string): boolean {
  const left = normalizeEmail(a || '')
  const right = normalizeEmail(b)
  return Boolean(left && right && left === right)
}

export function mapStatutPublic(statut: string | null | undefined): DemandeSuiviStatutPublic {
  const s = String(statut || '').toLowerCase()
  if (s === 'en_cours' || s === 'traitee') return 'en_traitement'
  if (s === 'terminee' || s === 'cloturee') return 'cloturee'
  if (s === 'refusee' || s === 'refuse') return 'refusee'
  if (s === 'annulee' || s === 'annule') return 'annulee'
  return 'recue'
}

export function labelStatutExact(statut: string | null | undefined): string {
  switch (String(statut || '').toLowerCase()) {
    case 'en_attente':
      return 'En attente'
    case 'en_cours':
      return 'En cours'
    case 'terminee':
    case 'cloturee':
    case 'traitee':
      return 'Terminée'
    case 'refusee':
    case 'refuse':
      return 'Refusée'
    case 'annulee':
    case 'annule':
      return 'Annulée'
    default:
      return statut ? String(statut) : 'En attente'
  }
}

export function labelStatutPublic(statut: DemandeSuiviStatutPublic): string {
  switch (statut) {
    case 'en_traitement':
      return 'En cours'
    case 'cloturee':
      return 'Terminée'
    case 'refusee':
      return 'Refusée'
    case 'annulee':
      return 'Annulée'
    default:
      return 'En attente'
  }
}

export function messageStatutPublic(statut: DemandeSuiviStatutPublic): string {
  switch (statut) {
    case 'en_traitement':
      return 'Le COP traite actuellement votre demande. Vous serez contacté si des précisions sont nécessaires.'
    case 'cloturee':
      return 'Votre demande a été clôturée. Merci de nous indiquer si le service du COP vous a satisfait.'
    case 'refusee':
      return 'Cette demande n’a pas pu aboutir. Vous pouvez tout de même nous faire un retour.'
    case 'annulee':
      return 'Cette demande a été annulée.'
    default:
      return 'Votre demande a bien été reçue et sera prise en charge par l’équipe COP.'
  }
}

export function labelTypeDemande(type: string | null | undefined, evenementType?: string | null): string {
  const t = String(type || evenementType || '').toLowerCase()
  if (t === 'evenement' || t === 'jobday') return 'Organisation d’événement / Job Day'
  return 'Demande de profils / CV'
}

export function sanitiserProfils(raw: unknown): ProfilSuiviPublic[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const p = item as Record<string, unknown>
      const poste = String(p.poste_intitule || p.poste || '').trim()
      const nb = Number(p.nb_profils ?? p.nombre ?? 1)
      if (!poste) return null
      return {
        poste,
        nb_profils: Number.isFinite(nb) && nb > 0 ? nb : 1,
        type_contrat: p.type_contrat ? String(p.type_contrat) : undefined,
        duree: p.duree ? String(p.duree) : undefined,
      }
    })
    .filter((p): p is ProfilSuiviPublic => p !== null)
}

export function labelFonctionCop(
  role?: string | null,
  poste?: string | null
): string | null {
  switch (String(role || '').toLowerCase()) {
    case 'conseillere_carriere':
      return 'Conseillère carrière'
    case 'conseiller_cop':
      return 'Conseiller COP'
    case 'business_developer':
      return 'Business Developer'
    case 'manager_cop':
      return 'Manager COP'
    case 'directeur':
      return 'Directeur'
    default: {
      const posteTrim = String(poste || '').trim()
      return posteTrim || null
    }
  }
}

export function enqueteEstOuverte(statut: DemandeSuiviStatutPublic, dejaRemplie: boolean): boolean {
  if (dejaRemplie) return false
  return statut === 'cloturee' || statut === 'refusee'
}
