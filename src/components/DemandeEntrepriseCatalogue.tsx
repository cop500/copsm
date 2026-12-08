'use client'

import { useMemo, useState } from 'react'
import {
  NIVEAU_LIBELLE,
  offrePourPoleDb,
  type NiveauFormation,
} from '@/lib/demandeEntrepriseCatalogueData'

export type CataloguePole = {
  id: string
  nom: string
  description?: string | null
  couleur?: string | null
  actif?: boolean
}

export type CatalogueFiliere = {
  id: string
  nom: string
  pole_id: string
  description?: string | null
  actif?: boolean
  niveau?: NiveauFormation
}

type Props = {
  poles: CataloguePole[]
  filieres: CatalogueFiliere[]
  selectedFiliereIds?: string[]
  peutDemander?: boolean
  onChoisir: (poleId: string, filiereId: string) => void
}

const NIVEAU_STYLE: Record<NiveauFormation, string> = {
  TS: 'bg-[#1B3A5F] text-white',
  T: 'bg-[#1AA7A3] text-white',
  Q: 'bg-[#E8A317] text-[#1B3A5F]',
}

function BadgeNiveau({ niveau }: { niveau: NiveauFormation }) {
  return (
    <span
      className={`inline-flex items-center justify-center min-w-[1.75rem] px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide ${NIVEAU_STYLE[niveau]}`}
      title={NIVEAU_LIBELLE[niveau]}
    >
      {niveau}
    </span>
  )
}

export function DemandeEntrepriseCatalogue({
  poles,
  filieres,
  selectedFiliereIds = [],
  peutDemander = false,
  onChoisir,
}: Props) {
  const [recherche, setRecherche] = useState('')
  const [poleOuvert, setPoleOuvert] = useState<string | null>(null)

  const polesActifs = useMemo(() => {
    return poles
      .filter((p) => p.actif !== false && offrePourPoleDb(p.nom))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  }, [poles])

  const q = recherche.trim().toLowerCase()

  const polesAffiches = useMemo(() => {
    if (!q) return polesActifs
    return polesActifs.filter((pole) => {
      const filieresPole = filieres.filter((f) => f.pole_id === pole.id)
      return (
        pole.nom.toLowerCase().includes(q) ||
        filieresPole.some(
          (f) =>
            f.nom.toLowerCase().includes(q) ||
            (f.niveau && NIVEAU_LIBELLE[f.niveau].toLowerCase().includes(q)) ||
            (f.niveau && f.niveau.toLowerCase() === q)
        )
      )
    })
  }, [polesActifs, filieres, q])

  return (
    <aside className="bg-white border border-slate-200 rounded-2xl overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] flex flex-col">
      <div className="px-5 py-4 border-b border-slate-100 bg-[#1AA7A3]">
        <p className="text-[11px] uppercase tracking-wide text-white/80">CMC Souss-Massa</p>
        <h2 className="text-lg font-semibold text-white mt-0.5">Catalogue des formations</h2>
        <p className="text-sm text-white/90 mt-2 leading-snug">
          {peutDemander
            ? 'Choisissez un profil. TS : Technicien spécialisé · T : Technicien · Q : Qualification.'
            : 'Pôles CMC et filières par niveau. À l’étape 2, vous pourrez demander un ou plusieurs profils.'}
        </p>
        <p className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-white">
            <BadgeNiveau niveau="TS" /> Technicien spécialisé
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-white">
            <BadgeNiveau niveau="T" /> Technicien
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-white">
            <BadgeNiveau niveau="Q" /> Qualification
          </span>
        </p>
      </div>

      <div className="p-4 border-b border-slate-100">
        <input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Rechercher un pôle, une filière, T, TS, Q…"
          className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#1AA7A3] focus:border-[#1AA7A3]"
        />
      </div>

      <div className="overflow-y-auto flex-1 p-3 space-y-2">
        {polesAffiches.length === 0 && (
          <p className="text-sm text-slate-500 px-2 py-6 text-center">Aucun résultat.</p>
        )}
        {polesAffiches.map((pole) => {
          const offre = offrePourPoleDb(pole.nom)
          const filieresPole = filieres
            .filter((f) => f.pole_id === pole.id)
            .filter(
              (f) =>
                !q ||
                f.nom.toLowerCase().includes(q) ||
                pole.nom.toLowerCase().includes(q) ||
                (f.niveau && f.niveau.toLowerCase() === q) ||
                (f.niveau && NIVEAU_LIBELLE[f.niveau].toLowerCase().includes(q))
            )
            .sort((a, b) => {
              const ordre: NiveauFormation[] = ['TS', 'T', 'Q']
              const da = ordre.indexOf(a.niveau || 'T')
              const db = ordre.indexOf(b.niveau || 'T')
              if (da !== db) return da - db
              return a.nom.localeCompare(b.nom, 'fr')
            })
          const ouvert = poleOuvert === pole.id || Boolean(q)
          const photo = offre?.photo

          return (
            <div key={pole.id} className="border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setPoleOuvert(ouvert && !q ? null : pole.id)}
                className="w-full text-left px-3 py-3 flex items-center gap-3 hover:bg-slate-50"
              >
                <span className="w-12 h-12 rounded-lg shrink-0 overflow-hidden bg-transparent flex items-center justify-center">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={encodeURI(photo)}
                      alt=""
                      className="w-full h-full object-contain p-1"
                    />
                  ) : (
                    <span className="text-white text-xs font-bold">
                      {pole.nom.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">{pole.nom}</span>
                  <span className="block text-xs text-slate-400 mt-1">
                    {filieres.filter((f) => f.pole_id === pole.id).length} filière(s)
                  </span>
                </span>
              </button>
              {ouvert && (
                <ul className="border-t border-slate-100 bg-slate-50/80 px-2 py-2 space-y-1.5">
                  {filieresPole.length === 0 && (
                    <li className="text-xs text-slate-500 px-2 py-1">Pas de filière listée.</li>
                  )}
                  {filieresPole.map((filiere) => {
                    const dejaDemande = selectedFiliereIds.includes(filiere.id)
                    return (
                      <li key={filiere.id}>
                        <div
                          className={`rounded-lg px-3 py-2 ${
                            dejaDemande ? 'bg-white border border-[#1AA7A3]' : 'bg-white border border-transparent'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            {filiere.niveau && <BadgeNiveau niveau={filiere.niveau} />}
                            <p className="text-sm font-medium text-slate-800 leading-snug">{filiere.nom}</p>
                          </div>
                          {peutDemander ? (
                            <button
                              type="button"
                              onClick={() => onChoisir(pole.id, filiere.id)}
                              className="mt-2 text-xs font-semibold text-[#1AA7A3] hover:underline"
                            >
                              {dejaDemande ? 'Ajouter un autre de cette filière' : 'Demander ce profil'}
                            </button>
                          ) : (
                            <p className="mt-1 text-[11px] text-slate-400">
                              Disponible à l’étape 2 — Détails des postes
                            </p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </aside>
  )
}
