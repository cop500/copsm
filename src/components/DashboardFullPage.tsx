'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  Users,
  Building2,
  Calendar,
  LogOut,
  ClipboardList,
  TrendingUp,
  Settings,
  MapPin,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import IndicateursDashboardCards from './IndicateursDashboardCards'
import ConseillerPerfCards from './ConseillerPerfCards'
import { useRole } from '@/hooks/useRole'
import { EmployabilityDashboard } from './EmployabilityDashboard'
import { getRoleLabel } from '@/utils/constants'
import NouvellesDemandesEntreprises from './NouvellesDemandesEntreprises'
import EvenementsPassesCarousel from './EvenementsPassesCarousel'
import {
  ENT_BANNER,
  ENT_BODY,
  ENT_MUTED,
  ENT_NAVY as NAVY,
  ENT_ORANGE,
  ENT_TEAL as TEAL,
} from '@/lib/espaceEntreprisesTheme'

const TZ = 'Africa/Casablanca'

const LIGNES = [
  'Chaque entretien ouvre un métier.',
  'Orienter. Accompagner. Connecter.',
  'Le COP, un bureau ouvert sur la région.',
]

function maintenantMaroc() {
  const now = new Date()
  const heure = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now)
  )
  const salut = heure < 12 ? 'Bonjour' : heure < 18 ? 'Bon après-midi' : 'Bonsoir'
  const date = now.toLocaleDateString('fr-FR', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const heureStr = now.toLocaleTimeString('fr-FR', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  return { salut, date, heureStr }
}

const DashboardFullPage: React.FC = () => {
  const { profile, signOut } = useAuth()
  const { isAdmin, isDirecteur, isManager } = useRole()
  const router = useRouter()
  const canAccessAdmission = isAdmin || isManager
  const [horloge, setHorloge] = useState(maintenantMaroc)
  const [ligne, setLigne] = useState(0)

  useEffect(() => {
    const t = window.setInterval(() => setHorloge(maintenantMaroc()), 30000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    const t = window.setInterval(() => setLigne((i) => (i + 1) % LIGNES.length), 5600)
    return () => window.clearInterval(t)
  }, [])

  const prenomAffiche = profile?.role === 'directeur' ? 'Habib' : profile?.prenom || ''
  const nomAffiche = profile?.role === 'directeur' ? 'Aadi' : profile?.nom || ''
  const roleAffiche =
    profile?.role === 'directeur'
      ? 'Directeur CMC'
      : getRoleLabel(profile?.role || '', profile?.prenom)
  const initiales =
    profile?.role === 'directeur'
      ? 'HA'
      : `${prenomAffiche?.[0] || ''}${nomAffiche?.[0] || ''}`.toUpperCase() || 'U'

  const quickActions = useMemo(
    () => [
      {
        name: 'Candidatures',
        hint: 'Offres partenaires et CV',
        icon: Users,
        href: '/stagiaires',
      },
      ...(canAccessAdmission
        ? [
            {
              name: 'Admission',
              hint: 'Parcours et dossiers',
              icon: ClipboardList,
              href: '/admission',
            },
          ]
        : []),
      {
        name: 'Demandes',
        hint: 'Entreprises qui sollicitent le COP',
        icon: Building2,
        href: '/dashboard-admin',
      },
      {
        name: 'Événements',
        hint: 'Ateliers, JPO, ambassadeurs',
        icon: Calendar,
        href: '/evenements',
      },
      ...(isAdmin
        ? [
            {
              name: 'Activité BD',
              hint: 'Tableau de bord et visites entreprises',
              icon: MapPin,
              href: '/entreprises-gestion/',
            },
          ]
        : []),
    ],
    [canAccessAdmission, isAdmin]
  )

  const handleNavigation = (href: string) => {
    if (isDirecteur) router.push(`${href}?mode=lecture`)
    else router.push(href)
  }

  return (
    <div className="min-h-screen bg-white" style={{ color: ENT_BODY }}>
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 55% 45% at 88% 12%, rgba(229,246,248,0.95), transparent 58%), radial-gradient(ellipse 40% 30% at 8% 0%, rgba(26,167,163,0.08), transparent 50%)',
        }}
      />

      <div className="relative h-1 w-full" style={{ background: `linear-gradient(90deg, ${NAVY}, ${TEAL}, ${ENT_ORANGE})` }} />
      <header className="sticky top-0 z-50 border-b border-[#1AA7A3]/10 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-24 max-w-7xl items-center justify-between px-5 lg:px-8">
          <div className="flex items-center gap-4">
            <img src="/cop-space-logo.jpg" alt="COP Space" className="h-[4.75rem] w-auto rounded-md object-contain" />
            <div className="hidden sm:block leading-tight">
              <p className="text-lg font-semibold tracking-wide" style={{ color: NAVY }}>COP Space</p>
              <p className="text-sm" style={{ color: ENT_MUTED }}>CMC Souss-Massa</p>
            </div>
          </div>

          <div className="hidden md:flex flex-col items-center leading-none">
            <span className="text-2xl font-semibold tabular-nums tracking-wide" style={{ color: NAVY }}>{horloge.heureStr}</span>
            <span className="mt-1 text-sm capitalize" style={{ color: ENT_MUTED }}>{horloge.date}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden text-right lg:block">
              <p className="text-base font-medium" style={{ color: NAVY }}>
                {prenomAffiche} {nomAffiche}
              </p>
              <p className="text-sm" style={{ color: ENT_MUTED }}>{roleAffiche}</p>
            </div>
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: TEAL }}
            >
              {initiales}
            </div>
            {isAdmin && (
              <button
                onClick={() => handleNavigation('/parametres')}
                className="flex h-11 w-11 items-center justify-center rounded-full border-2 transition hover:bg-[#E8A317]/10"
                style={{ borderColor: ENT_ORANGE, color: ENT_ORANGE }}
                title="Paramètres"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={() => void signOut()}
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 transition hover:bg-[#E8A317]/10"
              style={{ borderColor: ENT_ORANGE, color: ENT_ORANGE }}
              title="Se déconnecter"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-5 py-10 text-base lg:px-8">
        <section className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.22em]" style={{ color: TEAL }}>
            Votre bureau
          </p>
          <h1 className="cop-titre-charte mt-3 text-5xl font-semibold leading-tight sm:text-6xl">
            {horloge.salut}
            {prenomAffiche ? `, ${prenomAffiche}` : ''}
          </h1>
          <p className="mt-2 text-base capitalize md:hidden" style={{ color: ENT_MUTED }}>{horloge.date}</p>
        </section>

        <div className="cop-banner mb-10 px-5 py-4">
          <p
            key={ligne}
            className="cop-ligne text-base font-medium"
            style={{ color: NAVY }}
          >
            {LIGNES[ligne]}
          </p>
        </div>

        <ConseillerPerfCards />

        <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((action) => {
            const Icon = action.icon
            return (
              <button
                key={action.href}
                type="button"
                onClick={() => handleNavigation(action.href)}
                className="cop-card group flex items-start gap-4 p-5 text-left transition hover:-translate-y-0.5"
              >
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 bg-white transition group-hover:bg-[#E8A317] group-hover:text-white"
                  style={{ borderColor: ENT_ORANGE, color: ENT_ORANGE }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-base font-semibold" style={{ color: NAVY }}>{action.name}</span>
                  <span className="mt-0.5 block text-sm" style={{ color: ENT_MUTED }}>{action.hint}</span>
                </span>
              </button>
            )
          })}
        </section>

        <section className="cop-card mb-10 overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-4" style={{ backgroundColor: ENT_BANNER }}>
            <Calendar className="h-5 w-5" style={{ color: TEAL }} />
            <div>
              <h2 className="text-lg font-semibold" style={{ color: NAVY }}>Mémoire du COP</h2>
              <p className="text-sm" style={{ color: ENT_MUTED }}>Événements déjà réalisés</p>
            </div>
          </div>
          <div className="p-6" style={{ minHeight: 280 }}>
            <EvenementsPassesCarousel />
          </div>
        </section>

        <section className="cop-card mb-10 overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-4" style={{ backgroundColor: ENT_BANNER }}>
            <Building2 className="h-5 w-5" style={{ color: TEAL }} />
            <div>
              <h2 className="text-lg font-semibold" style={{ color: NAVY }}>File des demandes</h2>
              <p className="text-sm" style={{ color: ENT_MUTED }}>Priorité : en attente, puis en cours</p>
            </div>
          </div>
          <div className="p-6">
            <NouvellesDemandesEntreprises limite={8} />
          </div>
        </section>

        <section className="cop-card mb-10 overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-4" style={{ backgroundColor: ENT_BANNER }}>
            <TrendingUp className="h-5 w-5" style={{ color: TEAL }} />
            <div>
              <h2 className="text-lg font-semibold" style={{ color: NAVY }}>Bilan d’employabilité</h2>
              <p className="text-sm" style={{ color: ENT_MUTED }}>Insertion et performances</p>
            </div>
          </div>
          <div className="p-6">
            <EmployabilityDashboard />
          </div>
        </section>

        <div className="cop-card overflow-hidden p-6">
          <IndicateursDashboardCards />
        </div>
      </main>

      <style>{`
        @keyframes copLigne {
          0% { opacity: 0; transform: translateY(6px); }
          14% { opacity: 1; transform: translateY(0); }
          82% { opacity: 1; }
          100% { opacity: 0; }
        }
        .cop-ligne { animation: copLigne 5.4s ease; }
      `}</style>
    </div>
  )
}

export default DashboardFullPage
