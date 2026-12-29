'use client'

import { useMemo, useState } from 'react'
import { Briefcase, Building2, CalendarDays, ChevronDown, ChevronUp, Loader2, RefreshCw, Send, Sparkles } from 'lucide-react'
import { isJobDayDemande, mentionJobDayCarte } from '@/lib/jobDayDemande'
import type { OffrePublique, ProfilOffrePublic } from '@/lib/candidatureOffres'
import { photoPourPole } from '@/lib/demandeEntrepriseCatalogueData'
import {
  ENT_BANNER,
  ENT_MUTED,
  ENT_NAVY,
  ENT_TEAL,
} from '@/lib/espaceEntreprisesTheme'

type Carte = {
  key: string
  demande: OffrePublique
  profilIndex: number
  poste: string
  poleId: string
  filiereId: string
  typeContrat?: string
  description?: string
  competences?: string
}

function flattenOffres(demandes: OffrePublique[]): Carte[] {
  const cards: Carte[] = []
  for (const demande of demandes) {
    if (demande.source === 'entreprises' && demande.profils.length > 0) {
      demande.profils.forEach((profil: ProfilOffrePublic, index) => {
        cards.push({
          key: `${demande.id}_${index}`,
          demande,
          profilIndex: index,
          poste: profil.poste_intitule,
          poleId: profil.pole_id,
          filiereId: profil.filiere_id,
          typeContrat: profil.type_contrat,
          description: profil.poste_description,
          competences: profil.competences,
        })
      })
    } else {
      cards.push({
        key: `${demande.id}_0`,
        demande,
        profilIndex: 0,
        poste: demande.poste_recherche || 'Poste à définir',
        poleId: '',
        filiereId: '',
        typeContrat: demande.type_contrat,
        description: demande.description_poste || demande.description,
        competences: demande.competences_requises,
      })
    }
  }
  return cards
}

function metaPoleFiliere(
  carte: Carte,
  getPoleName: (id: string) => string,
  getFiliereName: (id: string) => string
) {
  return [
    carte.poleId ? getPoleName(carte.poleId) : '',
    carte.filiereId ? getFiliereName(carte.filiereId) : '',
  ]
    .filter((s) => s && s !== 'Pôle inconnu' && s !== 'Filière inconnue')
    .join(' · ')
}

export function CandidatureOffresVitrine({
  demandes,
  loading,
  selectedKey,
  onSelect,
  onRefresh,
  getPoleName,
  getFiliereName,
}: {
  demandes: OffrePublique[]
  loading: boolean
  selectedKey: string
  onSelect: (demande: OffrePublique, profilIndex: number) => void
  onRefresh: () => void
  getPoleName: (poleId: string) => string
  getFiliereName: (filiereId: string) => string
}) {
  const [poleFiltre, setPoleFiltre] = useState('')
  const [ouvertes, setOuvertes] = useState<Record<string, boolean>>({})
  const cartes = useMemo(() => flattenOffres(demandes), [demandes])
  const polesUniques = useMemo(() => {
    const seen = new Map<string, string>()
    for (const c of cartes) {
      if (!c.poleId) continue
      const nom = getPoleName(c.poleId)
      if (nom && nom !== 'Pôle inconnu') seen.set(c.poleId, nom)
    }
    return [...seen.entries()].map(([id, nom]) => ({ id, nom, photo: photoPourPole(nom) }))
  }, [cartes, getPoleName])

  const visibles = poleFiltre ? cartes.filter((c) => c.poleId === poleFiltre) : cartes

  if (loading) {
    return (
      <div className="py-16 text-center">
        <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin" style={{ color: ENT_TEAL }} />
        <p style={{ color: ENT_MUTED }}>Chargement des offres…</p>
      </div>
    )
  }

  if (cartes.length === 0) {
    return (
      <div className="cop-card px-8 py-16 text-center">
        <Briefcase className="mx-auto mb-4 h-12 w-12" style={{ color: ENT_TEAL }} />
        <h3 className="text-lg font-semibold" style={{ color: ENT_NAVY }}>
          Aucune offre disponible
        </h3>
        <p className="mt-1" style={{ color: ENT_MUTED }}>
          Revenez un peu plus tard : les partenaires publient régulièrement.
        </p>
      </div>
    )
  }

  return (
    <div>
      <div className="cop-banner mb-6 flex flex-wrap items-center justify-between px-5 py-4">
        <div className="flex items-center">
          <Sparkles className="mr-2 h-5 w-5" style={{ color: ENT_TEAL }} />
          <p className="font-semibold" style={{ color: ENT_NAVY }}>
            {cartes.length} offre{cartes.length > 1 ? 's' : ''} partenaire{cartes.length > 1 ? 's' : ''} en ce moment
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="kiosk-no-fx mt-2 inline-flex items-center rounded-full border-2 bg-white px-4 py-2 text-sm font-semibold sm:mt-0"
          style={{ borderColor: ENT_NAVY, color: ENT_NAVY }}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Actualiser
        </button>
      </div>

      {polesUniques.length > 1 && (
        <div className="mb-6 flex overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setPoleFiltre('')}
            className="mr-2 shrink-0 rounded-full border-2 px-4 py-2 text-sm font-semibold"
            style={{
              borderColor: poleFiltre ? `${ENT_NAVY}33` : ENT_TEAL,
              color: poleFiltre ? ENT_NAVY : '#fff',
              backgroundColor: poleFiltre ? 'transparent' : ENT_TEAL,
            }}
          >
            Tous les pôles
          </button>
          {polesUniques.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPoleFiltre(p.id)}
              className="mr-2 flex shrink-0 items-center rounded-full border-2 bg-white px-3 py-1.5 text-sm font-semibold"
              style={{
                borderColor: poleFiltre === p.id ? ENT_TEAL : `${ENT_NAVY}22`,
                color: ENT_NAVY,
              }}
            >
              {p.photo && <img src={encodeURI(p.photo)} alt="" className="mr-2 h-8 w-8 object-contain" />}
              {p.nom}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-4">
        {visibles.map((carte, index) => {
          const actif = selectedKey === carte.key
          const meta = metaPoleFiliere(carte, getPoleName, getFiliereName)
          const photo = carte.poleId ? photoPourPole(getPoleName(carte.poleId)) : ''
          const desc = carte.description?.trim()
          const comp = carte.competences?.trim()
          const ouvert = !!ouvertes[carte.key]
          const hasPlus = Boolean((desc && desc.length > 140) || comp)

          const postuler = () => onSelect(carte.demande, carte.profilIndex)

          return (
            <article
              key={carte.key}
              className="cop-card overflow-hidden"
              style={{
                outline: actif ? `2px solid ${ENT_TEAL}` : undefined,
                boxShadow: index === 0 ? '0 14px 32px rgba(26,167,163,0.12)' : undefined,
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-stretch">
                <div
                  className="flex shrink-0 cursor-pointer items-center justify-center px-5 py-5 sm:w-[96px] md:w-[108px] xl:w-[128px]"
                  style={{ backgroundColor: ENT_BANNER }}
                  onClick={postuler}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') postuler()
                  }}
                  role="presentation"
                >
                  {photo ? (
                    <img src={encodeURI(photo)} alt="" className="h-16 w-16 object-contain" />
                  ) : (
                    <Briefcase className="h-8 w-8" style={{ color: ENT_TEAL }} />
                  )}
                </div>

                <div className="min-w-0 flex-1 cursor-pointer px-5 py-4" onClick={postuler}>
                  {index === 0 && !poleFiltre && (
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
                      Offre à la une
                    </p>
                  )}
                  <div className="mb-1 flex flex-wrap items-center">
                    {carte.demande.reference && (
                      <span
                        className="mr-2 mb-1 inline-flex items-center rounded-full px-2.5 py-1 text-sm font-bold"
                        style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}
                      >
                        <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: ENT_TEAL }}>
                          Réf.
                        </span>
                        {carte.demande.reference}
                      </span>
                    )}
                    {carte.typeContrat?.trim() && (
                      <span
                        className="mb-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: ENT_TEAL }}
                      >
                        {carte.typeContrat}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold leading-snug sm:text-xl" style={{ color: ENT_NAVY }}>
                    {carte.poste}
                  </h3>
                  <p className="mt-1 flex items-center text-sm font-medium" style={{ color: ENT_TEAL }}>
                    <Building2 className="mr-1.5 h-4 w-4 shrink-0" />
                    {carte.demande.entreprise_nom || carte.demande.nom_entreprise}
                  </p>
                  {isJobDayDemande(carte.demande) && (
                    <p
                      className="kiosk-jobday-badge mt-2 inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                      style={{ backgroundColor: ENT_TEAL }}
                    >
                      <CalendarDays className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                      <span className="break-words">{mentionJobDayCarte(carte.demande.evenement_date)}</span>
                    </p>
                  )}
                  {meta && (
                    <p className="mt-0.5 text-xs" style={{ color: ENT_MUTED }}>
                      {meta}
                    </p>
                  )}
                  {desc && (
                    <p
                      className={ouvert ? 'mt-2 text-sm leading-relaxed' : 'mt-2 line-clamp-2 text-sm leading-relaxed'}
                      style={{ color: ENT_NAVY }}
                    >
                      {desc}
                    </p>
                  )}
                  {ouvert && comp && (
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: ENT_MUTED }}>
                      <span className="font-semibold" style={{ color: ENT_NAVY }}>
                        Compétences :{' '}
                      </span>
                      {comp}
                    </p>
                  )}
                  {hasPlus && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setOuvertes((prev) => ({ ...prev, [carte.key]: !prev[carte.key] }))
                      }}
                      className="relative z-10 mt-2 inline-flex cursor-pointer items-center text-sm font-semibold"
                      style={{ color: ENT_TEAL }}
                    >
                      {ouvert ? (
                        <>
                          Réduire <ChevronUp className="ml-1 h-4 w-4" />
                        </>
                      ) : (
                        <>
                          Voir le poste <ChevronDown className="ml-1 h-4 w-4" />
                        </>
                      )}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={postuler}
                  className="kiosk-postuler-btn relative z-20 flex w-full shrink-0 cursor-pointer flex-col items-center justify-center border-0 border-t px-4 py-5 text-center sm:w-[200px] sm:border-t-0 sm:border-l md:w-[230px] xl:w-[260px]"
                  style={{
                    borderColor: '#E5F6F8',
                    backgroundColor: actif ? ENT_NAVY : ENT_TEAL,
                    color: '#fff',
                    minHeight: 96,
                    pointerEvents: 'auto',
                    WebkitTapHighlightColor: 'rgba(255,255,255,0.35)',
                    touchAction: 'manipulation',
                  }}
                  aria-label={actif ? 'Continuer la candidature' : `Postuler à ${carte.poste}`}
                >
                  <span className="flex items-center text-lg font-bold" style={{ color: '#fff', pointerEvents: 'none' }}>
                    <Send className="mr-2 h-5 w-5" aria-hidden />
                    {actif ? 'Continuer' : 'Postuler'}
                  </span>
                  <span className="mt-1 text-xs font-medium" style={{ color: '#fff', opacity: 0.9, pointerEvents: 'none' }}>
                    {actif ? 'Formulaire ouvert' : 'Cliquez pour déposer votre CV'}
                  </span>
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
