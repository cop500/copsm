'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  CheckCircle,
  ChevronDown,
  Clock,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  MapPin,
  Search,
  Trash2,
  TrendingUp,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { CopPhoto } from './CopPhoto'
import { RapportsList } from './RapportsList'
import { sizedPhoto } from '@/lib/photoUrl'
import {
  ENT_BANNER,
  ENT_BODY,
  ENT_MUTED,
  ENT_NAVY,
  ENT_ORANGE,
  ENT_TEAL,
} from '@/lib/espaceEntreprisesTheme'

type Evenement = {
  id: string
  titre: string
  description?: string
  date_debut: string
  date_fin?: string
  lieu?: string
  responsable_cop?: string
  statut?: string
  volet?: string
  type_evenement_id?: string
  photos_urls?: string[]
  image_url?: string
  nombre_beneficiaires?: number
  nombre_candidats?: number
  nombre_candidats_retenus?: number
  event_types?: { nom?: string; couleur?: string }
}

const VOLET_LABEL: Record<string, string> = {
  information_communication: 'Information / Communication',
  accompagnement_projets: 'Accompagnement projets professionnels',
  assistance_carriere: 'Assistance au choix de carrière',
  assistance_filiere: 'Assistance au choix de filière',
}

function statutLabel(s?: string) {
  if (s === 'planifie') return 'Planifié'
  if (s === 'en_cours') return 'En cours'
  if (s === 'termine') return 'Terminé'
  if (s === 'annule') return 'Annulé'
  return s || '—'
}

function fmtDate(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtJour(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
}

function photoDediee(ev: Evenement) {
  if (ev.photos_urls?.length) return ev.photos_urls[0]
  if (ev.image_url) return ev.image_url
  return ''
}

function photoDe(ev: Evenement) {
  return photoDediee(ev) || '/photo_evenement_effet.jpg'
}

export function EvenementsTribune({
  events,
  allCount,
  loading,
  searchTerm,
  onSearch,
  statusFilter,
  onStatus,
  typeFilter,
  onType,
  voletFilter,
  onVolet,
  eventTypes,
  volets,
  isAdmin,
  isDirecteur,
  selectedIds,
  onToggleSelect,
  selectedEvent,
  onSelectEvent,
  onEdit,
  onDelete,
  onGenerateContent,
}: {
  events: Evenement[]
  allCount: number
  loading: boolean
  searchTerm: string
  onSearch: (v: string) => void
  statusFilter: string
  onStatus: (v: string) => void
  typeFilter: string
  onType: (v: string) => void
  voletFilter: string
  onVolet: (v: string) => void
  eventTypes: { id: string; nom: string; actif?: boolean }[]
  volets: { value: string; label: string }[]
  isAdmin: boolean
  isDirecteur: boolean
  selectedIds: string[]
  onToggleSelect: (id: string) => void
  selectedEvent: Evenement | null
  onSelectEvent: (ev: Evenement) => void
  onEdit?: (ev: Evenement) => void
  onDelete?: (id: string) => void
  onGenerateContent?: (ev: Evenement) => void
}) {
  const [ficheTab, setFicheTab] = useState<'details' | 'rapports'>('details')
  const [photoIndex, setPhotoIndex] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const ficheScrollRef = useRef<HTMLDivElement>(null)

  const counts = useMemo(() => {
    const planifie = events.filter((e) => e.statut === 'planifie').length
    const enCours = events.filter((e) => e.statut === 'en_cours').length
    const termine = events.filter((e) => e.statut === 'termine').length
    return { planifie, enCours, termine }
  }, [events])

  const aLaUne = useMemo(() => {
    const now = Date.now()
    const aVenir = [...events]
      .filter((e) => e.statut !== 'annule' && new Date(e.date_debut).getTime() >= now - 12 * 3600 * 1000)
      .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime())
    return aVenir[0] || events[0] || null
  }, [events])

  const actif = selectedEvent || aLaUne
  const photos = actif?.photos_urls?.filter(Boolean) || (actif?.image_url ? [actif.image_url] : [])

  useEffect(() => {
    setPhotoIndex(0)
    setFicheTab('details')
  }, [actif?.id])

  useEffect(() => {
    events.slice(0, 20).forEach((ev) => {
      const src = photoDediee(ev)
      if (!src) return
      const img = new Image()
      img.src = sizedPhoto(src, 120, 120)
    })
  }, [events])

  const openFiche = (ev: Evenement) => {
    onSelectEvent(ev)
    setSheetOpen(true)
  }

  useEffect(() => {
    if (!sheetOpen || window.matchMedia('(min-width: 1280px)').matches) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [sheetOpen])

  if (loading && events.length === 0 && allCount === 0) {
    return (
      <div className="cop-card px-8 py-16 text-center">
        <p style={{ color: ENT_MUTED }}>Chargement des événements COP…</p>
      </div>
    )
  }

  return (
    <div>
      <div className="cop-banner mb-5 flex flex-wrap items-end justify-between gap-4 px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
            Temps forts · CMC Souss-Massa
          </p>
          <h2 className="mt-1 text-xl font-semibold sm:text-2xl" style={{ color: ENT_NAVY }}>
            Les événements, en une lecture
          </h2>
          <p className="mt-1 text-sm" style={{ color: ENT_MUTED }}>
            {allCount} événement{allCount > 1 ? 's' : ''} · {counts.planifie} planifié{counts.planifie > 1 ? 's' : ''} ·{' '}
            {counts.enCours} en cours · {counts.termine} terminé{counts.termine > 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          <span className="rounded-full px-3 py-1 text-white" style={{ backgroundColor: ENT_TEAL }}>
            {counts.planifie} à venir
          </span>
          <span className="rounded-full px-3 py-1 text-white" style={{ backgroundColor: ENT_ORANGE }}>
            {counts.enCours} en cours
          </span>
          <span className="rounded-full px-3 py-1 text-white" style={{ backgroundColor: ENT_NAVY }}>
            {counts.termine} passés
          </span>
        </div>
      </div>

      {aLaUne && (
        <button
          type="button"
          onClick={() => openFiche(aLaUne)}
          className="cop-card mb-5 flex w-full flex-col overflow-hidden text-left sm:flex-row"
          style={{ outline: actif?.id === aLaUne.id ? `2px solid ${ENT_TEAL}` : undefined }}
        >
          <div className="relative h-40 shrink-0 sm:h-auto sm:w-[240px] md:w-[340px]">
            <CopPhoto src={photoDe(aLaUne)} width={680} height={280} eager className="h-full w-full object-cover" />
            <span
              className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold text-white"
              style={{ backgroundColor: ENT_TEAL }}
            >
              À la une
            </span>
          </div>
          <div className="min-w-0 flex-1 px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
              {fmtDate(aLaUne.date_debut)}
            </p>
            <h3 className="mt-1 text-xl font-semibold leading-snug" style={{ color: ENT_NAVY }}>
              {aLaUne.titre}
            </h3>
            <p className="mt-1 flex items-center text-sm font-medium" style={{ color: ENT_TEAL }}>
              <MapPin className="mr-1.5 h-4 w-4 shrink-0" />
              {aLaUne.lieu || 'Lieu à préciser'}
            </p>
            {aLaUne.event_types?.nom && (
              <p className="mt-1 text-sm" style={{ color: ENT_MUTED }}>
                {aLaUne.event_types.nom}
                {aLaUne.volet ? ` · ${VOLET_LABEL[aLaUne.volet] || aLaUne.volet}` : ''}
              </p>
            )}
            {aLaUne.description && (
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed" style={{ color: ENT_BODY }}>
                {aLaUne.description}
              </p>
            )}
            <p className="mt-3 text-xs" style={{ color: ENT_MUTED }}>
              {[
                aLaUne.responsable_cop ? `Resp. ${aLaUne.responsable_cop}` : null,
                aLaUne.nombre_beneficiaires ? `${aLaUne.nombre_beneficiaires} bénéficiaires` : null,
                aLaUne.photos_urls?.length ? `${aLaUne.photos_urls.length} photo(s)` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </button>
      )}

      <div className="cop-card mb-5 px-5 py-4">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: ENT_MUTED }} />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Rechercher titre, lieu, description…"
            className="w-full rounded-full border-2 bg-white py-2.5 pl-10 pr-4 text-sm"
            style={{ borderColor: `${ENT_NAVY}22`, color: ENT_NAVY }}
          />
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          {[
            { id: 'tous', label: 'Tous' },
            { id: 'planifie', label: 'Planifiés' },
            { id: 'en_cours', label: 'En cours' },
            { id: 'termine', label: 'Terminés' },
            { id: 'annule', label: 'Annulés' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onStatus(p.id)}
              className="rounded-full border-2 px-3 py-1 text-xs font-semibold"
              style={{
                borderColor: statusFilter === p.id ? ENT_TEAL : `${ENT_NAVY}22`,
                backgroundColor: statusFilter === p.id ? ENT_TEAL : '#fff',
                color: statusFilter === p.id ? '#fff' : ENT_NAVY,
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select
            value={typeFilter}
            onChange={(e) => onType(e.target.value)}
            className="rounded-xl border-2 bg-white px-3 py-2 text-sm"
            style={{ borderColor: `${ENT_NAVY}22`, color: ENT_NAVY }}
          >
            <option value="tous">Tous les types</option>
            {eventTypes
              .filter((t) => t.actif !== false && t.nom !== 'Atelier')
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nom}
                </option>
              ))}
          </select>
          <select
            value={voletFilter}
            onChange={(e) => onVolet(e.target.value)}
            className="rounded-xl border-2 bg-white px-3 py-2 text-sm"
            style={{ borderColor: `${ENT_NAVY}22`, color: ENT_NAVY }}
          >
            <option value="tous">Tous les volets</option>
            {volets.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <p className="mt-3 text-xs" style={{ color: ENT_MUTED }}>
          {events.length} événement{events.length > 1 ? 's' : ''} affiché{events.length > 1 ? 's' : ''}
        </p>
      </div>

      {events.length === 0 ? (
        <div className="cop-card px-8 py-16 text-center">
          <CalendarDays className="mx-auto mb-3 h-10 w-10" style={{ color: ENT_TEAL }} />
          <p className="font-semibold" style={{ color: ENT_NAVY }}>
            Aucun événement sur ce filtre
          </p>
          <p className="mt-1 text-sm" style={{ color: ENT_MUTED }}>
            {allCount === 0 ? 'Créez le premier événement COP.' : 'Élargissez la recherche ou les pastilles.'}
          </p>
        </div>
      ) : (
        <>
        {sheetOpen && (
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/40 xl:hidden"
            aria-label="Fermer la fiche"
            onClick={() => setSheetOpen(false)}
          />
        )}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
          <div className="space-y-3">
            {events.map((ev) => {
              const selected = selectedIds.includes(ev.id)
              const current = actif?.id === ev.id
              return (
                <article
                  key={ev.id}
                  className="cop-card overflow-hidden"
                  style={{
                    outline: current ? `2px solid ${ENT_TEAL}` : selected ? `2px solid ${ENT_NAVY}` : undefined,
                  }}
                >
                  <div className="flex flex-row">
                    <button
                      type="button"
                      onClick={() => openFiche(ev)}
                      className="flex w-full min-w-0 flex-1 flex-row text-left"
                    >
                      <div
                        className="flex w-[72px] shrink-0 flex-col items-center justify-center px-1.5 py-3 sm:w-[92px] sm:px-3"
                        style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}
                      >
                        <span className="text-[10px] font-semibold uppercase tracking-wide sm:text-xs" style={{ color: ENT_TEAL }}>
                          {fmtJour(ev.date_debut) || 'Date'}
                        </span>
                        {photoDediee(ev) ? (
                          <CopPhoto
                            src={photoDediee(ev) as string}
                            width={56}
                            height={56}
                            className="mt-2 h-11 w-11 rounded-lg object-cover sm:h-14 sm:w-14"
                          />
                        ) : (
                          <CalendarDays className="mt-2 h-6 w-6" style={{ color: ENT_TEAL }} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 px-4 py-3">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                            style={{ backgroundColor: ENT_TEAL }}
                          >
                            {statutLabel(ev.statut)}
                          </span>
                          {ev.event_types?.nom && (
                            <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}>
                              {ev.event_types.nom}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-semibold leading-snug" style={{ color: ENT_NAVY }}>
                          {ev.titre}
                        </h3>
                        <p className="mt-1 flex items-center text-sm" style={{ color: ENT_TEAL }}>
                          <MapPin className="mr-1 h-3.5 w-3.5 shrink-0" />
                          {ev.lieu || 'Lieu à préciser'}
                        </p>
                        <p className="mt-1 text-xs" style={{ color: ENT_MUTED }}>
                          <Clock className="mr-1 inline h-3 w-3" />
                          {fmtDate(ev.date_debut)}
                          {ev.date_fin ? ` → ${fmtDate(ev.date_fin)}` : ''}
                        </p>
                        {ev.responsable_cop && (
                          <p className="mt-0.5 text-xs" style={{ color: ENT_MUTED }}>
                            <User className="mr-1 inline h-3 w-3" />
                            {ev.responsable_cop}
                          </p>
                        )}
                        {ev.description && (
                          <p className="mt-1 line-clamp-2 text-sm" style={{ color: ENT_BODY }}>
                            {ev.description}
                          </p>
                        )}
                        <p className="mt-1 text-xs" style={{ color: ENT_MUTED }}>
                          {[
                            ev.volet ? VOLET_LABEL[ev.volet] || ev.volet : null,
                            typeof ev.nombre_beneficiaires === 'number' ? `${ev.nombre_beneficiaires} bénéficiaires` : null,
                            typeof ev.nombre_candidats === 'number' ? `${ev.nombre_candidats} candidats` : null,
                            ev.photos_urls?.length ? `${ev.photos_urls.length} photo(s)` : 'Sans photo dédiée',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    </button>
                    <div className="flex shrink-0 flex-col items-center justify-start gap-0.5 border-l px-1 py-2 sm:px-3 sm:py-3" style={{ borderColor: ENT_BANNER }}>
                      {isAdmin && !isDirecteur && (
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => onToggleSelect(ev.id)}
                            className="h-4 w-4"
                            aria-label={`Sélectionner ${ev.titre}`}
                          />
                        </label>
                      )}
                      <button type="button" className="rounded-lg p-2" style={{ color: ENT_TEAL }} title="Voir" onClick={() => openFiche(ev)}>
                        <Eye className="h-4 w-4" />
                      </button>
                      {onGenerateContent && !isDirecteur && (
                        <button type="button" className="rounded-lg p-2" style={{ color: ENT_NAVY }} title="Contenu IA" onClick={() => onGenerateContent(ev)}>
                          <Zap className="h-4 w-4" />
                        </button>
                      )}
                      {onEdit && !isDirecteur && (
                        <button type="button" className="rounded-lg p-2" style={{ color: ENT_TEAL }} title="Modifier" onClick={() => onEdit(ev)}>
                          <Edit3 className="h-4 w-4" />
                        </button>
                      )}
                      {onDelete && !isDirecteur && (
                        <button type="button" className="rounded-lg p-2 text-red-600" title="Supprimer" onClick={() => onDelete(ev.id)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          <aside
            className={
              sheetOpen
                ? 'cop-card fixed inset-x-0 bottom-0 z-50 flex max-h-[90vh] flex-col overflow-hidden xl:static xl:sticky xl:top-4 xl:z-auto xl:max-h-[min(88vh,880px)]'
                : 'cop-card hidden h-fit max-h-[min(88vh,880px)] flex-col overflow-hidden xl:sticky xl:top-4 xl:flex'
            }
          >
            {!actif ? (
              <div className="px-5 py-10 text-center text-sm" style={{ color: ENT_MUTED }}>
                Sélectionnez un événement pour voir la fiche.
              </div>
            ) : (
              <>
                <div className="relative shrink-0">
                  <button
                    type="button"
                    className="absolute right-2 top-2 z-10 rounded-full bg-white/90 p-1.5 xl:hidden"
                    style={{ color: ENT_NAVY }}
                    aria-label="Fermer"
                    onClick={() => setSheetOpen(false)}
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <CopPhoto src={photos[photoIndex] || photoDe(actif)} width={800} height={280} eager className="h-44 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      const box = ficheScrollRef.current
                      if (!box) return
                      box.scrollBy({ top: Math.min(280, box.scrollHeight), behavior: 'smooth' })
                    }}
                    className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-2 py-2 text-xs font-semibold text-white"
                    style={{ background: 'linear-gradient(180deg, transparent, rgba(27,58,95,0.78) 40%, rgba(26,167,163,0.95))' }}
                    title="Faire défiler le détail de l’événement"
                  >
                    <ChevronDown className="h-4 w-4" />
                    Voir le reste du détail
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>
                {photos.length > 1 && (
                  <div className="flex shrink-0 gap-1 overflow-x-auto px-3 py-2" style={{ backgroundColor: ENT_BANNER }}>
                    {photos.map((url, i) => (
                      <button key={url + i} type="button" onClick={() => setPhotoIndex(i)} className="h-12 w-16 shrink-0 overflow-hidden rounded-md" style={{ outline: i === photoIndex ? `2px solid ${ENT_TEAL}` : undefined }}>
                        <CopPhoto src={url} width={80} height={56} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                <div
                  ref={ficheScrollRef}
                  className="min-h-0 flex-1 overflow-y-auto px-5 py-4"
                  style={{ scrollbarColor: `${ENT_TEAL} ${ENT_BANNER}` }}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
                    Fiche événement
                  </p>
                  <h3 className="mt-1 text-lg font-semibold" style={{ color: ENT_NAVY }}>
                    {actif.titre}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: ENT_TEAL }}>
                      {statutLabel(actif.statut)}
                    </span>
                    {actif.event_types?.nom && (
                      <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}>
                        {actif.event_types.nom}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex gap-4 border-b" style={{ borderColor: `${ENT_NAVY}18` }}>
                    <button
                      type="button"
                      onClick={() => setFicheTab('details')}
                      className="pb-2 text-sm font-semibold"
                      style={{ color: ficheTab === 'details' ? ENT_TEAL : ENT_MUTED, borderBottom: ficheTab === 'details' ? `2px solid ${ENT_TEAL}` : '2px solid transparent' }}
                    >
                      Détails
                    </button>
                    <button
                      type="button"
                      onClick={() => setFicheTab('rapports')}
                      className="pb-2 text-sm font-semibold"
                      style={{ color: ficheTab === 'rapports' ? ENT_TEAL : ENT_MUTED, borderBottom: ficheTab === 'rapports' ? `2px solid ${ENT_TEAL}` : '2px solid transparent' }}
                    >
                      Rapports
                    </button>
                  </div>

                  {ficheTab === 'details' ? (
                    <dl className="mt-4 space-y-3 text-sm">
                      <div>
                        <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                          <Clock className="h-3.5 w-3.5" /> Début
                        </dt>
                        <dd style={{ color: ENT_NAVY }}>{fmtDate(actif.date_debut)}</dd>
                      </div>
                      {actif.date_fin && (
                        <div>
                          <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                            <Clock className="h-3.5 w-3.5" /> Fin
                          </dt>
                          <dd style={{ color: ENT_NAVY }}>{fmtDate(actif.date_fin)}</dd>
                        </div>
                      )}
                      <div>
                        <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                          <MapPin className="h-3.5 w-3.5" /> Lieu
                        </dt>
                        <dd style={{ color: ENT_NAVY }}>{actif.lieu || '—'}</dd>
                      </div>
                      <div>
                        <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                          <User className="h-3.5 w-3.5" /> Responsable
                        </dt>
                        <dd style={{ color: ENT_NAVY }}>{actif.responsable_cop || 'Non spécifié'}</dd>
                      </div>
                      {actif.volet && (
                        <div>
                          <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                            <FileText className="h-3.5 w-3.5" /> Volet
                          </dt>
                          <dd style={{ color: ENT_NAVY }}>{VOLET_LABEL[actif.volet] || actif.volet}</dd>
                        </div>
                      )}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl px-2 py-2 text-center" style={{ backgroundColor: ENT_BANNER }}>
                          <Users className="mx-auto mb-1 h-3.5 w-3.5" style={{ color: ENT_TEAL }} />
                          <p className="text-base font-semibold" style={{ color: ENT_NAVY }}>{actif.nombre_beneficiaires ?? 0}</p>
                          <p className="text-[10px]" style={{ color: ENT_MUTED }}>Bénéficiaires</p>
                        </div>
                        <div className="rounded-xl px-2 py-2 text-center" style={{ backgroundColor: ENT_BANNER }}>
                          <TrendingUp className="mx-auto mb-1 h-3.5 w-3.5" style={{ color: ENT_TEAL }} />
                          <p className="text-base font-semibold" style={{ color: ENT_NAVY }}>{actif.nombre_candidats ?? 0}</p>
                          <p className="text-[10px]" style={{ color: ENT_MUTED }}>Candidats</p>
                        </div>
                        <div className="rounded-xl px-2 py-2 text-center" style={{ backgroundColor: ENT_BANNER }}>
                          <CheckCircle className="mx-auto mb-1 h-3.5 w-3.5" style={{ color: ENT_TEAL }} />
                          <p className="text-base font-semibold" style={{ color: ENT_NAVY }}>{actif.nombre_candidats_retenus ?? 0}</p>
                          <p className="text-[10px]" style={{ color: ENT_MUTED }}>Retenus</p>
                        </div>
                      </div>
                      {actif.description && (
                        <div>
                          <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                            <FileText className="h-3.5 w-3.5" /> Description
                          </dt>
                          <dd className="whitespace-pre-wrap leading-relaxed" style={{ color: ENT_BODY }}>
                            {actif.description}
                          </dd>
                        </div>
                      )}
                      <p className="flex items-center gap-1 text-xs" style={{ color: ENT_MUTED }}>
                        <ImageIcon className="h-3.5 w-3.5" />
                        {photos.length > 0 ? `${photos.length} photo(s)` : 'Photo par défaut'}
                      </p>
                    </dl>
                  ) : (
                    <div className="mt-4">
                      <RapportsList evenementId={actif.id} evenementTitre={actif.titre} />
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap gap-2">
                    {onGenerateContent && !isDirecteur && (
                      <button
                        type="button"
                        onClick={() => onGenerateContent(actif)}
                        className="rounded-full border-2 px-4 py-2 text-sm font-semibold"
                        style={{ borderColor: ENT_NAVY, color: ENT_NAVY }}
                      >
                        Contenu IA
                      </button>
                    )}
                    {onEdit && !isDirecteur && (
                      <button
                        type="button"
                        onClick={() => onEdit(actif)}
                        className="rounded-full px-4 py-2 text-sm font-semibold text-white"
                        style={{ backgroundColor: ENT_TEAL }}
                      >
                        Modifier
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </aside>
        </div>
        </>
      )}
    </div>
  )
}
