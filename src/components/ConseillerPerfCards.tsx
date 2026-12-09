'use client'

import { Building2, ClipboardCheck, Presentation } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useConseillerPerf, type DualCount } from '@/hooks/useConseillerPerf'
import { ENT_CYAN, ENT_MUTED, ENT_NAVY, ENT_ORANGE, ENT_TEAL } from '@/lib/espaceEntreprisesTheme'
import { useRole } from '@/hooks/useRole'

type Carte = {
  label: string
  href: string
  icon: typeof ClipboardCheck
  accent: string
  mois: number
  global: number
  note?: string
}

function Anneau({ mois, global, accent }: { mois: number; global: number; accent: string }) {
  const r = 34
  const c = 2 * Math.PI * r
  const pct = global > 0 ? Math.min(1, mois / global) : 0
  const dash = pct * c

  return (
    <div className="relative h-[88px] w-[88px] shrink-0">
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
        <span className="text-xl font-semibold tabular-nums leading-none" style={{ color: ENT_TEAL }}>
          {mois}
        </span>
        <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide" style={{ color: ENT_CYAN }}>
          mois
        </span>
      </div>
    </div>
  )
}

function Jauge({ mois, global, accent }: { mois: number; global: number; accent: string }) {
  const pct = global > 0 ? Math.min(100, (mois / global) * 100) : 0
  return (
    <div className="mt-3">
      <div className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: `${ENT_NAVY}14` }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: accent }}
        />
      </div>
      <p className="mt-1 text-[10px]" style={{ color: ENT_MUTED }}>Part du total réalisée ce mois</p>
    </div>
  )
}

export default function ConseillerPerfCards() {
  const { data, loading, actif, isCarriere, isConseiller } = useConseillerPerf()
  const { isDirecteur } = useRole()
  const router = useRouter()

  if (!actif) return null

  const n = (d: DualCount) => (loading ? 0 : d.mois)
  const g = (d: DualCount) => (loading ? 0 : d.global)

  const cartes: Carte[] = isCarriere
    ? [
        {
          label: 'Assistance traitée',
          mois: n(data.assistanceTraitees),
          global: g(data.assistanceTraitees),
          note: `${data.assistanceRestantes} restante${data.assistanceRestantes > 1 ? 's' : ''}`,
          href: '/assistance-stagiaires/conseiller',
          icon: ClipboardCheck,
          accent: ENT_TEAL,
        },
        {
          label: 'Demandes entreprise',
          mois: n(data.demandesAssignees),
          global: g(data.demandesAssignees),
          note: `${loading ? '—' : data.demandesEnCours.mois} en cours ce mois · ${loading ? '—' : data.demandesEnCours.global} au total`,
          href: '/dashboard-admin',
          icon: Building2,
          accent: ENT_NAVY,
        },
        {
          label: 'Ateliers',
          mois: n(data.ateliersAnimes),
          global: g(data.ateliersAnimes),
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
            global: g(data.assistanceTraitees),
            note: `${data.assistanceRestantes} restante${data.assistanceRestantes > 1 ? 's' : ''}`,
            href: '/assistance-stagiaires/conseiller',
            icon: ClipboardCheck,
            accent: ENT_TEAL,
          },
          {
            label: 'Ateliers',
            mois: n(data.ateliersAnimes),
            global: g(data.ateliersAnimes),
            href: '/evenements',
            icon: Presentation,
            accent: ENT_CYAN,
          },
        ]
      : []

  return (
    <section className="mb-10">
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: ENT_TEAL }}>
          Votre activité
        </p>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: ENT_NAVY }}>
          Ce mois, et depuis le début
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
                <Anneau mois={carte.mois} global={carte.global} accent={carte.accent} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" style={{ color: carte.accent }} />
                    <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: ENT_NAVY }}>{carte.label}</p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl px-2.5 py-2" style={{ backgroundColor: `${carte.accent}18` }}>
                      <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: carte.accent }}>
                        Mois
                      </p>
                      <p className="text-lg font-semibold tabular-nums leading-tight" style={{ color: ENT_TEAL }}>
                        {loading ? '—' : carte.mois}
                      </p>
                    </div>
                    <div className="rounded-xl px-2.5 py-2" style={{ backgroundColor: `${ENT_NAVY}0C` }}>
                      <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: ENT_CYAN }}>
                        Global
                      </p>
                      <p className="text-lg font-semibold tabular-nums leading-tight" style={{ color: ENT_NAVY }}>
                        {loading ? '—' : carte.global}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              {carte.note && (
                <p className="mt-3 text-xs" style={{ color: ENT_MUTED }}>
                  {carte.note}
                </p>
              )}
              <Jauge mois={carte.mois} global={carte.global} accent={carte.accent} />
            </button>
          )
        })}
      </div>
    </section>
  )
}
