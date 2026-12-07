'use client'

import { etatEnqueteDemande, type EnqueteDemandeResume } from '@/lib/enqueteSatisfactionDemande'

export function EnqueteDemandeBadge({
  statut,
  enquete,
}: {
  statut?: string | null
  enquete?: EnqueteDemandeResume | null
}) {
  const etat = etatEnqueteDemande(statut, enquete)
  if (!etat) return null

  if (etat === 'recue') {
    const note = enquete?.note_globale
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
        Avis reçu{typeof note === 'number' ? ` · ${note}/5` : ''}
      </span>
    )
  }

  return (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
      Enquête à faire
    </span>
  )
}
