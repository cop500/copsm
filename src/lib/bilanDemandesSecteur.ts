export function secteurLabel(value?: string | null) {
  const s = (value || '').trim()
  return s || 'Non renseigné'
}

export function groupDemandesBySecteur(
  demandes: {
    secteur?: string | null
    entreprise_nom?: string | null
    type_demande?: string | null
    statut?: string | null
  }[]
) {
  const map = new Map<
    string,
    { demandes: number; cv: number; evenement: number; terminees: number; entreprises: Set<string> }
  >()

  for (const d of demandes) {
    const key = secteurLabel(d.secteur)
    const row = map.get(key) || {
      demandes: 0,
      cv: 0,
      evenement: 0,
      terminees: 0,
      entreprises: new Set<string>(),
    }
    row.demandes += 1
    if (d.type_demande === 'cv') row.cv += 1
    if (d.type_demande === 'evenement') row.evenement += 1
    if (d.statut === 'terminee') row.terminees += 1
    if (d.entreprise_nom) row.entreprises.add(d.entreprise_nom.trim())
    map.set(key, row)
  }

  const total = demandes.length || 1
  return [...map.entries()]
    .sort((a, b) => b[1].demandes - a[1].demandes)
    .map(([secteur, r]) => ({
      Secteur: secteur,
      Demandes: r.demandes,
      'Demandes CV': r.cv,
      'Demandes événement': r.evenement,
      Terminées: r.terminees,
      'Entreprises distinctes': r.entreprises.size,
      'Part (%)': Math.round((r.demandes / total) * 1000) / 10,
    }))
}
