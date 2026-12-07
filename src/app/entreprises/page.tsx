'use client'

import Link from 'next/link'
import {
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  ArrowRight,
} from 'lucide-react'
import { CopSpacePublicMark } from '@/components/CopSpacePublicMark'
import { ENT_CYAN as CYAN, ENT_NAVY as NAVY, ENT_TEAL as TEAL } from '@/lib/espaceEntreprisesTheme'

function IlluRecruter() {
  return (
    <svg viewBox="0 0 160 120" className="mx-auto h-28 w-auto" aria-hidden>
      <rect x="18" y="28" width="72" height="78" rx="8" fill="#E8F7F7" stroke={TEAL} strokeWidth="2.5" />
      <circle cx="54" cy="52" r="12" fill={TEAL} />
      <path d="M34 92c4-16 36-16 40 0" fill="none" stroke={TEAL} strokeWidth="3" strokeLinecap="round" />
      <rect x="98" y="22" width="44" height="56" rx="6" fill="#FFF6E5" stroke="#E8A317" strokeWidth="2.5" />
      <path d="M110 42h20M110 52h16M110 62h12" stroke="#E8A317" strokeWidth="3" strokeLinecap="round" />
      <circle cx="128" cy="88" r="16" fill={NAVY} />
      <path d="M122 88h12M128 82v12" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

function IlluEvenement() {
  return (
    <svg viewBox="0 0 160 120" className="mx-auto h-28 w-auto" aria-hidden>
      <rect x="28" y="30" width="104" height="72" rx="10" fill="#EAF4FB" stroke={CYAN} strokeWidth="2.5" />
      <rect x="28" y="30" width="104" height="22" rx="10" fill={CYAN} />
      <circle cx="48" cy="41" r="4" fill="white" />
      <circle cx="64" cy="41" r="4" fill="white" />
      <rect x="44" y="64" width="18" height="14" rx="3" fill="#1AA7A3" />
      <rect x="70" y="64" width="18" height="14" rx="3" fill="#E8A317" />
      <rect x="96" y="64" width="18" height="14" rx="3" fill={NAVY} />
      <path d="M20 108c20-28 48-8 70-22 18-10 36 4 52 0" fill="none" stroke="#E8A317" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

function IlluSuivi() {
  return (
    <svg viewBox="0 0 160 120" className="mx-auto h-28 w-auto" aria-hidden>
      <path d="M40 88 L70 40 L92 62 L128 28" fill="none" stroke={TEAL} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="40" cy="88" r="8" fill={NAVY} />
      <circle cx="70" cy="40" r="8" fill={CYAN} />
      <circle cx="92" cy="62" r="8" fill="#E8A317" />
      <circle cx="128" cy="28" r="10" fill={TEAL} />
      <path d="M122 28l4 4 8-8" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

export default function EntreprisesPage() {
  return (
    <div className="min-h-screen bg-white text-slate-700">
      <header className="border-b border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 px-4 py-4 sm:justify-between sm:px-6">
          <CopSpacePublicMark size="sm" />
          <p className="text-[11px] font-medium uppercase tracking-wide sm:text-xs" style={{ color: TEAL }}>
            Espace entreprises
          </p>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-20"
          style={{ background: TEAL }}
        />
        <div
          className="pointer-events-none absolute bottom-0 right-1/4 h-40 w-40 rounded-full opacity-10"
          style={{ background: CYAN }}
        />
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-12 lg:grid-cols-2 lg:py-16">
          <div>
            <p className="text-sm font-semibold" style={{ color: TEAL }}>
              CMC Souss-Massa · Centre d’Orientation Professionnelle
            </p>
            <h1
              className="mt-2 text-[1.7rem] font-bold leading-tight sm:text-4xl lg:text-[2.6rem]"
              style={{ color: TEAL }}
            >
              Bienvenue dans l’espace entreprises
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
              Recrutez un lauréat formé à la Cité des Métiers et des Compétences.
              Déposez votre besoin, suivez-le avec votre code, puis donnez votre avis
              sur le service du COP.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/demande-entreprise/"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full px-8 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-90"
                style={{ backgroundColor: TEAL }}
              >
                Déposer une demande
              </Link>
              <Link
                href="/demande-entreprise/suivi/"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border-2 bg-white px-8 py-3 text-sm font-bold transition hover:bg-slate-50"
                style={{ borderColor: NAVY, color: NAVY }}
              >
                Suivre ma demande
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="rounded-[2.5rem] bg-[#F3FBFC] p-8">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex h-28 flex-col items-center justify-center rounded-3xl bg-white shadow-sm">
                  <Briefcase className="h-8 w-8" style={{ color: TEAL }} />
                  <span className="mt-2 text-xs font-semibold" style={{ color: NAVY }}>
                    Recrutement
                  </span>
                </div>
                <div className="flex h-28 flex-col items-center justify-center rounded-3xl bg-white shadow-sm">
                  <CalendarDays className="h-8 w-8" style={{ color: '#E8A317' }} />
                  <span className="mt-2 text-xs font-semibold" style={{ color: NAVY }}>
                    Job Day
                  </span>
                </div>
                <div className="col-span-2 flex h-24 items-center justify-center gap-3 rounded-3xl bg-white shadow-sm">
                  <ClipboardCheck className="h-8 w-8" style={{ color: CYAN }} />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: NAVY }}>
                      Suivi COP-XXXX
                    </p>
                    <p className="text-xs text-slate-500">Statut, conseiller et enquête</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6">
        <div
          className="mx-auto max-w-6xl rounded-2xl px-5 py-4 text-sm leading-relaxed sm:px-8"
          style={{ backgroundColor: '#E5F6F8', color: NAVY }}
        >
          <p className="font-semibold" style={{ color: TEAL }}>
            Comment ça se passe ?
          </p>
          <p className="mt-1">
            Vous déposez votre demande. Un code de suivi (COP-XXXX) vous est remis à la confirmation.
            L’équipe COP traite le dossier. Une fois clôturé, vous pouvez noter le service.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2
          className="text-center text-2xl font-bold sm:text-3xl"
          style={{ color: NAVY }}
        >
          Un accompagnement dédié aux entreprises
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-500">
          Trois portes d’entrée, le même niveau d’écoute de la part du COP Souss-Massa.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          <article className="rounded-3xl px-4 py-6 text-center">
            <IlluRecruter />
            <h3 className="mt-4 text-base font-semibold" style={{ color: NAVY }}>
              Recruter un lauréat CMC
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Décrivez vos besoins en profils, pôles et filières. Nous ciblons les
              candidatures adaptées à votre entreprise.
            </p>
            <Link
              href="/demande-entreprise/"
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold"
              style={{ color: TEAL }}
            >
              Commencer <ArrowRight className="h-4 w-4" />
            </Link>
          </article>

          <article className="rounded-3xl px-4 py-6 text-center">
            <IlluEvenement />
            <h3 className="mt-4 text-base font-semibold" style={{ color: NAVY }}>
              Organiser un événement
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Job Day, journée de recrutement ou rencontre au COP : indiquez vos
              dates et vos attentes, nous organisons avec vous.
            </p>
            <Link
              href="/demande-entreprise/"
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold"
              style={{ color: TEAL }}
            >
              Planifier <ArrowRight className="h-4 w-4" />
            </Link>
          </article>

          <article className="rounded-3xl px-4 py-6 text-center">
            <IlluSuivi />
            <h3 className="mt-4 text-base font-semibold" style={{ color: NAVY }}>
              Suivre et donner votre avis
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Avec votre code et l’e-mail du contact, consultez le statut exact,
              la personne en charge, puis répondez à l’enquête de satisfaction.
            </p>
            <Link
              href="/demande-entreprise/suivi/"
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold"
              style={{ color: TEAL }}
            >
              Suivre ma demande <ArrowRight className="h-4 w-4" />
            </Link>
          </article>
        </div>
      </section>

      <footer className="border-t border-slate-100 bg-[#F7FBFC]">
        <div className="mx-auto max-w-6xl px-4 py-10 text-center sm:px-6">
          <h2 className="text-xl font-bold sm:text-2xl" style={{ color: NAVY }}>
            Votre partenariat commence ici
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
            Le Centre d’Orientation Professionnelle de la CMC Souss-Massa est à
            votre disposition pour relier vos besoins aux talents.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/demande-entreprise/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full px-7 py-2.5 text-sm font-bold text-white"
              style={{ backgroundColor: TEAL }}
            >
              Déposer une demande
            </Link>
            <Link
              href="/demande-entreprise/suivi/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border-2 bg-white px-7 py-2.5 text-sm font-bold"
              style={{ borderColor: NAVY, color: NAVY }}
            >
              Suivre ma demande
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
