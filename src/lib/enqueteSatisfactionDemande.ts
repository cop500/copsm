export type EnqueteDemandeResume = {
  note_globale: number
  created_at?: string | null
}

export type EtatEnqueteDemande = 'a_faire' | 'recue'

export function demandeEligibleEnquete(statut: string | null | undefined): boolean {
  const s = String(statut || '').toLowerCase()
  return s === 'terminee' || s === 'refusee' || s === 'cloturee' || s === 'traitee'
}

export function attacherEnquetes<T extends { id: string }>(
  demandes: T[],
  enquetes: Array<{ demande_id?: string | null; note_globale?: number | null; created_at?: string | null }>
): Array<T & { enquete_satisfaction: EnqueteDemandeResume | null }> {
  const byId = new Map<string, EnqueteDemandeResume>()
  for (const row of enquetes) {
    if (!row?.demande_id || typeof row.note_globale !== 'number') continue
    byId.set(row.demande_id, {
      note_globale: row.note_globale,
      created_at: row.created_at,
    })
  }
  return demandes.map((d) => ({
    ...d,
    enquete_satisfaction: byId.get(d.id) || null,
  }))
}

export function etatEnqueteDemande(
  statut: string | null | undefined,
  enquete?: EnqueteDemandeResume | null
): EtatEnqueteDemande | null {
  if (enquete) return 'recue'
  if (demandeEligibleEnquete(statut)) return 'a_faire'
  return null
}
