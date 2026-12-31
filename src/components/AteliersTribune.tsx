'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  GraduationCap,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  MapPin,
  Search,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react'
import { CopPhoto } from './CopPhoto'
import { AtelierIndicateursBlock } from './AtelierIndicateursBlock'
import { sizedPhoto } from '@/lib/photoUrl'
import type { AtelierIndicateurs } from '@/lib/atelierEvaluation'
import {
  ENT_BANNER,
  ENT_BODY,
  ENT_MUTED,
  ENT_NAVY,
  ENT_ORANGE,
  ENT_TEAL,
} from '@/lib/espaceEntreprisesTheme'

type Atelier = {
  id: string
  titre: string
  description?: string
  date_debut: string
  date_fin?: string
  lieu?: string
  statut?: string
  animateur_nom?: string
  capacite_actuelle?: number
  capacite_maximale?: number
  capacite_max?: number
  visible_inscription?: boolean
  photos_urls?: string[]
  image_url?: string
  pole?: string
  filliere?: string
  pole_id?: string
  filiere_id?: string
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

function duree(debut?: string, fin?: string) {
  if (!debut || !fin) return '—'
  const ms = new Date(fin).getTime() - new Date(debut).getTime()
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const h = Math.round(ms / (1000 * 60 * 60))
  return `${h} h`
}

function capMax(a: Atelier) {
  const n = a.capacite_maximale ?? a.capacite_max
  return typeof n === 'number' && n > 0 ? n : null
}

function photoDe(a: Atelier) {
  if (a.photos_urls?.length) return a.photos_urls[0]
  if (a.image_url) return a.image_url
  return ''
}

function MotifAtelier({ size = 40 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor: '#fff',
        color: ENT_TEAL,
        border: `2px solid ${ENT_TEAL}`,
      }}
      title="Formation et apprentissage"
    >
      <GraduationCap style={{ width: size * 0.52, height: size * 0.52 }} strokeWidth={2.1} />
    </span>
  )
}

export function AteliersTribune({
  ateliers,
  allCount,
  loading,
  searchTerm,
  onSearch,
  statusFilter,
  onStatus,
  indicateurs,
  isAdmin,
  isDirecteur,
  canDuplicate,
  selectedAtelier,
  onSelect,
  onEdit,
  onDelete,
  onDuplicate,
  onInscriptions,
  onToggleVisibility,
}: {
  ateliers: Atelier[]
  allCount: number
  loading: boolean
  searchTerm: string
  onSearch: (v: string) => void
  statusFilter: string
  onStatus: (v: string) => void
  indicateurs: Record<string, AtelierIndicateurs>
  isAdmin: boolean
  isDirecteur: boolean
  canDuplicate: boolean
  selectedAtelier: Atelier | null
  onSelect: (a: Atelier) => void
  onEdit?: (a: Atelier) => void
  onDelete?: (id: string) => void
  onDuplicate?: (a: Atelier) => void
  onInscriptions?: (a: Atelier) => void
  onToggleVisibility?: (a: Atelier) => void
}) {
  const [photoIndex, setPhotoIndex] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const ficheScrollRef = useRef<HTMLDivElement>(null)

  const counts = useMemo(() => {
    return {
      planifie: ateliers.filter((a) => a.statut === 'planifie').length,
      enCours: ateliers.filter((a) => a.statut === 'en_cours').length,
      termine: ateliers.filter((a) => a.statut === 'termine').length,
    }
  }, [ateliers])

  const aLaUne = useMemo(() => {
    const now = Date.now()
    const aVenir = [...ateliers]
      .filter((a) => a.statut !== 'annule' && new Date(a.date_debut).getTime() >= now - 12 * 3600 * 1000)
      .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime())
    return aVenir[0] || ateliers[0] || null
  }, [ateliers])

  const actif = selectedAtelier || aLaUne
  const photos = actif?.photos_urls?.filter(Boolean) || (actif?.image_url ? [actif.image_url] : [])

  useEffect(() => {
    setPhotoIndex(0)
  }, [actif?.id])

  useEffect(() => {
    ateliers.slice(0, 20).forEach((a) => {
      const src = photoDe(a)
      if (!src) return
      const img = new Image()
      img.src = sizedPhoto(src, 120, 120)
    })
  }, [ateliers])

  const openFiche = (a: Atelier) => {
    onSelect(a)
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

  if (loading && ateliers.length === 0 && allCount === 0) {
    return (
      <div className="cop-card px-8 py-16 text-center">
        <p style={{ color: ENT_MUTED }}>Chargement des ateliers COP…</p>
      </div>
    )
  }

  const rempli = (a: Atelier) => {
    const max = capMax(a)
    const cur = a.capacite_actuelle || 0
    if (!max) return 0
    return Math.min(100, Math.round((cur / max) * 100))
  }

  return (
    <div>
      <div className="cop-banner mb-5 flex flex-wrap items-end justify-between gap-4 px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
            Ateliers COP · CMC Souss-Massa
          </p>
          <h2 className="mt-1 text-xl font-semibold sm:text-2xl" style={{ color: ENT_NAVY }}>
            Chaque atelier, un pas vers le métier
          </h2>
          <p className="mt-1 text-sm" style={{ color: ENT_MUTED }}>
            {allCount} atelier{allCount > 1 ? 's' : ''} · {counts.planifie} planifié{counts.planifie > 1 ? 's' : ''} ·{' '}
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
          <div
            className="relative flex h-40 shrink-0 items-center justify-center sm:h-auto sm:w-[240px]"
            style={{ backgroundColor: ENT_BANNER }}
          >
            {photoDe(aLaUne) ? (
              <CopPhoto src={photoDe(aLaUne)} width={680} height={280} eager className="h-full w-full object-cover" />
            ) : (
              <MotifAtelier size={72} />
            )}
            <span
              className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold text-white"
              style={{ backgroundColor: ENT_TEAL }}
            >
              Prochain atelier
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
              {aLaUne.lieu || 'Salle à préciser'}
            </p>
            <p className="mt-1 text-sm" style={{ color: ENT_MUTED }}>
              {aLaUne.animateur_nom || 'Animateur non renseigné'}
              {' · '}
              {(aLaUne.capacite_actuelle || 0)}/{capMax(aLaUne) ?? '—'} places
              {' · '}
              {duree(aLaUne.date_debut, aLaUne.date_fin)}
            </p>
            {aLaUne.description && (
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed" style={{ color: ENT_BODY }}>
                {aLaUne.description}
              </p>
            )}
            <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: `${ENT_NAVY}18` }}>
              <div className="h-full rounded-full" style={{ width: `${rempli(aLaUne)}%`, backgroundColor: ENT_TEAL }} />
            </div>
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
        <div className="flex flex-wrap gap-2">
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
        <p className="mt-3 text-xs" style={{ color: ENT_MUTED }}>
          {ateliers.length} atelier{ateliers.length > 1 ? 's' : ''} affiché{ateliers.length > 1 ? 's' : ''}
        </p>
      </div>

      {ateliers.length === 0 ? (
        <div className="cop-card px-8 py-16 text-center">
          <MotifAtelier size={56} />
          <p className="font-semibold" style={{ color: ENT_NAVY }}>
            Aucun atelier sur ce filtre
          </p>
          <p className="mt-1 text-sm" style={{ color: ENT_MUTED }}>
            {allCount === 0 ? 'Créez le premier atelier COP.' : 'Élargissez la recherche ou les pastilles.'}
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
            {ateliers.map((a) => {
              const current = actif?.id === a.id
              const max = capMax(a)
              const pct = rempli(a)
              return (
                <article
                  key={a.id}
                  className="cop-card overflow-hidden"
                  style={{ outline: current ? `2px solid ${ENT_TEAL}` : undefined }}
                >
                  <div className="flex flex-row">
                    <button type="button" onClick={() => openFiche(a)} className="flex w-full min-w-0 flex-1 flex-row text-left">
                      <div
                        className="flex w-[72px] shrink-0 flex-col items-center justify-center px-1.5 py-3 sm:w-[92px] sm:px-3"
                        style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}
                      >
                        <span className="text-[10px] font-semibold uppercase tracking-wide sm:text-xs" style={{ color: ENT_TEAL }}>
                          {fmtJour(a.date_debut) || 'Date'}
                        </span>
                        <span className="mt-2">
                          {photoDe(a) ? (
                            <CopPhoto src={photoDe(a)} width={56} height={56} className="h-11 w-11 rounded-lg object-cover sm:h-14 sm:w-14" />
                          ) : (
                            <MotifAtelier size={36} />
                          )}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 px-4 py-3">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ backgroundColor: ENT_TEAL }}>
                            {statutLabel(a.statut)}
                          </span>
                          {isAdmin && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                              style={{
                                backgroundColor: a.visible_inscription ? ENT_BANNER : `${ENT_NAVY}10`,
                                color: a.visible_inscription ? ENT_TEAL : ENT_MUTED,
                              }}
                            >
                              {a.visible_inscription ? 'Visible inscription' : 'Masqué'}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-semibold leading-snug" style={{ color: ENT_NAVY }}>
                          {a.titre}
                        </h3>
                        <p className="mt-1 flex items-center text-sm" style={{ color: ENT_TEAL }}>
                          <MapPin className="mr-1 h-3.5 w-3.5 shrink-0" />
                          {a.lieu || 'Salle à préciser'}
                        </p>
                        <p className="mt-1 text-xs" style={{ color: ENT_MUTED }}>
                          <Clock className="mr-1 inline h-3 w-3" />
                          {fmtDate(a.date_debut)}
                          {a.date_fin ? ` → ${fmtDate(a.date_fin)}` : ''}
                          {' · '}
                          {duree(a.date_debut, a.date_fin)}
                        </p>
                        <p className="mt-0.5 text-xs" style={{ color: ENT_MUTED }}>
                          <User className="mr-1 inline h-3 w-3" />
                          {a.animateur_nom || 'Animateur non renseigné'}
                          {' · '}
                          {(a.capacite_actuelle || 0)}/{max ?? '—'} places
                        </p>
                        {a.description && (
                          <p className="mt-1 line-clamp-2 text-sm" style={{ color: ENT_BODY }}>
                            {a.description}
                          </p>
                        )}
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: `${ENT_NAVY}14` }}>
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: ENT_TEAL }} />
                        </div>
                        <AtelierIndicateursBlock stats={indicateurs[a.id]} compact />
                      </div>
                    </button>
                    <div
                      className="flex shrink-0 flex-col items-center justify-start gap-0.5 border-l px-1 py-2 sm:px-3 sm:py-3"
                      style={{ borderColor: ENT_BANNER }}
                    >
                      <button type="button" className="rounded-lg p-2" style={{ color: ENT_TEAL }} title="Voir" onClick={() => openFiche(a)}>
                        <Eye className="h-4 w-4" />
                      </button>
                      {onInscriptions && (
                        <button type="button" className="rounded-lg p-2" style={{ color: ENT_NAVY }} title="Inscriptions" onClick={() => onInscriptions(a)}>
                          <Users className="h-4 w-4" />
                        </button>
                      )}
                      {isAdmin && !isDirecteur && onToggleVisibility && (
                        <button
                          type="button"
                          className="rounded-lg p-2"
                          style={{ color: a.visible_inscription ? ENT_TEAL : ENT_MUTED }}
                          title={a.visible_inscription ? 'Masquer de la page d’inscription' : 'Rendre visible sur la page d’inscription'}
                          onClick={() => onToggleVisibility(a)}
                        >
                          {a.visible_inscription ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                        </button>
                      )}
                      {!isDirecteur && canDuplicate && onDuplicate && (
                        <button type="button" className="rounded-lg p-2" style={{ color: ENT_NAVY }} title="Dupliquer" onClick={() => onDuplicate(a)}>
                          <Copy className="h-4 w-4" />
                        </button>
                      )}
                      {onEdit && !isDirecteur && (
                        <button type="button" className="rounded-lg p-2" style={{ color: ENT_TEAL }} title="Modifier" onClick={() => onEdit(a)}>
                          <Edit3 className="h-4 w-4" />
                        </button>
                      )}
                      {onDelete && !isDirecteur && (
                        <button type="button" className="rounded-lg p-2 text-red-600" title="Supprimer" onClick={() => onDelete(a.id)}>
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
                Sélectionnez un atelier pour voir la fiche.
              </div>
            ) : (
              <>
                <div className="relative shrink-0" style={{ backgroundColor: ENT_BANNER }}>
                  <button
                    type="button"
                    className="absolute right-2 top-2 z-10 rounded-full bg-white/90 p-1.5 xl:hidden"
                    style={{ color: ENT_NAVY }}
                    aria-label="Fermer"
                    onClick={() => setSheetOpen(false)}
                  >
                    <X className="h-4 w-4" />
                  </button>
                  {photos[photoIndex] ? (
                    <CopPhoto src={photos[photoIndex]} width={800} height={280} eager className="h-44 w-full object-cover" />
                  ) : (
                    <div className="flex h-36 items-center justify-center">
                      <MotifAtelier size={80} />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const box = ficheScrollRef.current
                      if (!box) return
                      box.scrollBy({ top: Math.min(280, box.scrollHeight), behavior: 'smooth' })
                    }}
                    className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-2 py-2 text-xs font-semibold text-white"
                    style={{ background: 'linear-gradient(180deg, transparent, rgba(27,58,95,0.78) 40%, rgba(26,167,163,0.95))' }}
                    title="Faire défiler le détail de l’atelier"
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
                <div ref={ficheScrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarColor: `${ENT_TEAL} ${ENT_BANNER}` }}>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
                    Fiche atelier
                  </p>
                  <h3 className="mt-1 text-lg font-semibold" style={{ color: ENT_NAVY }}>
                    {actif.titre}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: ENT_TEAL }}>
                      {statutLabel(actif.statut)}
                    </span>
                    {isAdmin && (
                      <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}>
                        {actif.visible_inscription ? 'Visible à l’inscription' : 'Masqué'}
                      </span>
                    )}
                  </div>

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
                        <CalendarDays className="h-3.5 w-3.5" /> Durée
                      </dt>
                      <dd style={{ color: ENT_NAVY }}>{duree(actif.date_debut, actif.date_fin)}</dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                        <MapPin className="h-3.5 w-3.5" /> Lieu
                      </dt>
                      <dd style={{ color: ENT_NAVY }}>{actif.lieu || 'Non spécifié'}</dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                        <User className="h-3.5 w-3.5" /> Animateur
                      </dt>
                      <dd style={{ color: ENT_NAVY }}>{actif.animateur_nom || 'Non renseigné'}</dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 font-medium" style={{ color: ENT_MUTED }}>
                        <Users className="h-3.5 w-3.5" /> Capacité
                      </dt>
                      <dd style={{ color: ENT_NAVY }}>
                        {actif.capacite_actuelle || 0} / {capMax(actif) ?? '—'} places
                      </dd>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: `${ENT_NAVY}14` }}>
                        <div className="h-full rounded-full" style={{ width: `${rempli(actif)}%`, backgroundColor: ENT_TEAL }} />
                      </div>
                    </div>
                    {actif.pole && (
                      <div>
                        <dt className="font-medium" style={{ color: ENT_MUTED }}>Pôle</dt>
                        <dd style={{ color: ENT_NAVY }}>{actif.pole}</dd>
                      </div>
                    )}
                    {actif.filliere && (
                      <div>
                        <dt className="font-medium" style={{ color: ENT_MUTED }}>Filière</dt>
                        <dd style={{ color: ENT_NAVY }}>{actif.filliere}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="font-medium" style={{ color: ENT_MUTED }}>Description</dt>
                      <dd className="whitespace-pre-wrap leading-relaxed" style={{ color: ENT_BODY }}>
                        {actif.description || 'Aucune description disponible'}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4">
                    <AtelierIndicateursBlock stats={indicateurs[actif.id]} />
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {onInscriptions && (
                      <button
                        type="button"
                        onClick={() => onInscriptions(actif)}
                        className="rounded-full border-2 px-4 py-2 text-sm font-semibold"
                        style={{ borderColor: ENT_NAVY, color: ENT_NAVY }}
                      >
                        Inscriptions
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
