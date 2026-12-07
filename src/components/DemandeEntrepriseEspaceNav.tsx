'use client'

import Link from 'next/link'
import { ENT_NAVY, ENT_TEAL } from '@/lib/espaceEntreprisesTheme'

export function DemandeEntrepriseEspaceNav({
  actif,
}: {
  actif: 'deposer' | 'suivi'
}) {
  const base =
    'flex-1 min-h-[44px] flex items-center justify-center text-center px-2 sm:px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold leading-tight transition-colors'
  return (
    <div className="max-w-xl mx-auto mb-6 grid grid-cols-2 gap-1.5 sm:gap-2 rounded-2xl bg-white p-1.5 border border-slate-200 shadow-sm">
      <Link
        href="/demande-entreprise/"
        className={base}
        style={
          actif === 'deposer'
            ? { backgroundColor: ENT_TEAL, color: '#fff' }
            : { color: ENT_NAVY }
        }
      >
        Déposer
        <span className="hidden sm:inline">&nbsp;une demande</span>
      </Link>
      <Link
        href="/demande-entreprise/suivi/"
        className={base}
        style={
          actif === 'suivi'
            ? { backgroundColor: ENT_TEAL, color: '#fff' }
            : { color: ENT_NAVY }
        }
      >
        Suivre
        <span className="hidden sm:inline">&nbsp;ma demande</span>
      </Link>
    </div>
  )
}
