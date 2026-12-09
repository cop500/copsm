'use client'

import { Building2, ClipboardCheck, Presentation } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useConseillerPerf, type DualCount } from '@/hooks/useConseillerPerf'
import { ENT_CYAN, ENT_MUTED, ENT_NAVY, ENT_ORANGE, ENT_TEAL } from '@/lib/espaceEntreprisesTheme'
import { useRole } from '@/hooks/useRole'

const TZ = 'Africa/Casablanca'

function libellesPeriode() {
  const now = new Date()
  const annee = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric' }).format(now)
  )
  const moisNom = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, month: 'long' }).format(now)
  const moisAnnee = `${moisNom} ${annee}`
  return {
    annee,
    moisCourt: moisNom.slice(0, 3),
    moisAnnee,
    titre: `${moisAnnee.charAt(0).toUpperCase()}${moisAnnee.slice(1)} et l’année ${annee}`,
  }
}

type Carte = {
  label: string
  href: string
  icon: typeof ClipboardCheck
  accent: string
  mois: number
  annee: number
  note?: string
}

function Anneau({ mois, annee, accent, moisCourt }: { mois: number; annee: number; accent: string; moisCourt: string }) {
  const r = 34
  const c = 2 * Math.PI * r
  const pct = annee > 0 ? Math.min(1, mois / annee) : 0
  const dash = pct * c

  return (
    <div className="relative h-[96px] w-[96px] shrink-0">
      <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="44" cy="44" r={r} fill="none" stroke={`${ENT_NAVY}18`} strokeWidth="8" />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke={accent}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold tabular-nums leading-none" style={{ color: ENT_TEAL }}>
          {mois}
        </span>
        <span className="mt-0.5 text-[10px] font-semibold capitalize tracking-wide" style={{ color: ENT_CYAN }}>
          {moisCourt}
        </span>
      </div>
    </div>
  )
}

function Jauge({ mois, annee, accent, moisAnnee, anneeNum }: { mois: number; annee: number; accent: string; moisAnnee: string; anneeNum: number }) {
  const pct = annee > 0 ? Math.min(100, (mois / annee) * 100) : 0
  return (
    <div className="mt-3">
      <div className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: `${ENT_NAVY}14` }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: accent }}
        />
      </div>
      <p className="mt-1 text-xs capitalize" style={{ color: ENT_MUTED }}>
        Part de {anneeNum} réalisée en {moisAnnee}
      </p>
    </div>
  )
}

export default function ConseillerPerfCards() {
  const { data, loading, actif, isCarriere, isConseiller } = useConseillerPerf()
  const { isDirecteur } = useRole()
  const router = useRouter()
  const periode = libellesPeriode()

  if (!actif) return null

  const n = (d: DualCount) => (loading ? 0 : d.mois)
  const a = (d: DualCount) => (loading ? 0 : d.annee)

  const cartes: Carte[] = isCarriere
    ? [
        {
          label: 'Assistance traitée',
          mois: n(data.assistanceTraitees),
          annee: a(data.assistanceTraitees),
          note: `${data.assistanceRestantes} restante${data.assistanceRestantes > 1 ? 's' : ''}`,
          href: '/assistance-stagiaires/conseiller',
          icon: ClipboardCheck,
          accent: ENT_TEAL,
        },
        {
          label: 'Demandes entreprise',
          mois: n(data.demandesAssignees),
          annee: a(data.demandesAssignees),
          note: `${loading ? '—' : data.demandesEnCours.mois} en cours en ${periode.moisAnnee} · ${loading ? '—' : data.demandesEnCours.annee} en ${periode.annee}`,
          href: '/dashboard-admin',
          icon: Building2,
          accent: ENT_NAVY,
        },
        {
          label: 'Ateliers',
          mois: n(data.ateliersAnimes),
          annee: a(data.ateliersAnimes),
          href: '/evenements',
          icon: Presentation,
          accent: ENT_ORANGE,
        },
      ]
    : isConseiller
      ? [
          {
            label: 'Assistance traitée',
            mois: n(data.assistanceTraitees),
            annee: a(data.assistanceTraitees),
            note: `${data.assistanceRestantes} restante${data.assistanceRestantes > 1 ? 's' : ''}`,
            href: '/assistance-stagiaires/conseiller',
            icon: ClipboardCheck,
            accent: ENT_TEAL,
          },
          {
            label: 'Ateliers',
            mois: n(data.ateliersAnimes),
            annee: a(data.ateliersAnimes),
            href: '/evenements',
            icon: Presentation,
            accent: ENT_CYAN,
          },
        ]
      : []

  return (
    <section className="mb-10">
      <div className="mb-5">
        <p className="text-sm font-semibold uppercase tracking-[0.18em]" style={{ color: ENT_TEAL }}>
          Votre activité
        </p>
        <h2 className="mt-1 text-2xl font-semibold capitalize sm:text-3xl" style={{ color: ENT_NAVY }}>
          {periode.titre}
        </h2>
      </div>
      <div className={`grid grid-cols-1 gap-4 ${cartes.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
        {cartes.map((carte) => {
          const Icon = carte.icon
          return (
            <button
              key={carte.label}
              type="button"
              onClick={() => router.push(isDirecteur ? `${carte.href}?mode=lecture` : carte.href)}
              className="cop-card overflow-hidden p-5 text-left transition hover:-translate-y-0.5"
            >
              <div className="flex items-center gap-3">
                <Anneau mois={carte.mois} annee={carte.annee} accent={carte.accent} moisCourt={periode.moisCourt} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Icon className="h-4 w-4" style={{ color: carte.accent }} />
                    <p className="text-sm font-semibold uppercase tracking-wide" style={{ color: ENT_NAVY }}>{carte.label}</p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl px-2.5 py-2" style={{ backgroundColor: `${carte.accent}18` }}>
                      <p className="text-[11px] font-semibold capitalize leading-tight" style={{ color: carte.accent }}>
                        {periode.moisAnnee}
                      </p>
                      <p className="text-xl font-semibold tabular-nums leading-tight" style={{ color: ENT_TEAL }}>
                        {loading ? '—' : carte.mois}
                      </p>
                    </div>
                    <div className="rounded-xl px-2.5 py-2" style={{ backgroundColor: `${ENT_NAVY}0C` }}>
                      <p className="text-[11px] font-semibold leading-tight" style={{ color: ENT_CYAN }}>
                        Année {periode.annee}
                      </p>
                      <p className="text-xl font-semibold tabular-nums leading-tight" style={{ color: ENT_NAVY }}>
                        {loading ? '—' : carte.annee}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              {carte.note && (
                <p className="mt-3 text-sm capitalize" style={{ color: ENT_MUTED }}>
                  {carte.note}
                </p>
              )}
              <Jauge
                mois={carte.mois}
                annee={carte.annee}
                accent={carte.accent}
                moisAnnee={periode.moisAnnee}
                anneeNum={periode.annee}
              />
            </button>
          )
        })}
      </div>
    </section>
  )
}
