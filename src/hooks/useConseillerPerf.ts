'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useRole } from '@/hooks/useRole'
import { matchResponsableCop } from '@/lib/assistanceConseillers'

export type DualCount = {
  mois: number
  global: number
}

export type ConseillerPerf = {
  assistanceTraitees: DualCount
  assistanceRestantes: number
  demandesAssignees: DualCount
  demandesEnCours: DualCount
  ateliersAnimes: DualCount
}

const zero: DualCount = { mois: 0, global: 0 }

const empty: ConseillerPerf = {
  assistanceTraitees: zero,
  assistanceRestantes: 0,
  demandesAssignees: zero,
  demandesEnCours: zero,
  ateliersAnimes: zero,
}

function debutMoisIso() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
}

function dual(all: boolean[], depuis: string, dates: string[]): DualCount {
  const global = all.filter(Boolean).length
  const mois = all.filter((ok, i) => ok && dates[i] >= depuis).length
  return { mois, global }
}

function statutAnnule(statut?: string) {
  const st = String(statut || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return st === 'annule'
}

function estAnimateur(
  row: { animateur_id?: string; animateur_nom?: string },
  userId: string,
  prenom: string,
  nom: string
) {
  if (row.animateur_id && row.animateur_id === userId) return true
  return matchResponsableCop(row.animateur_nom || '', prenom, nom)
}

export function useConseillerPerf() {
  const { profile } = useAuth()
  const { isCarriere, isConseiller } = useRole()
  const actif = Boolean(profile?.id && (isCarriere || isConseiller))
  const [data, setData] = useState<ConseillerPerf>(empty)
  const [loading, setLoading] = useState(actif)

  useEffect(() => {
    if (!actif || !profile?.id) {
      setData(empty)
      setLoading(false)
      return
    }

    let cancelled = false
    const userId = profile.id
    const prenom = profile.prenom || ''
    const nom = profile.nom || ''
    const depuis = debutMoisIso()

    const load = async () => {
      setLoading(true)
      try {
        const assistanceQ = supabase
          .from('demandes_assistance_stagiaires')
          .select('id, statut, created_at, updated_at')
          .eq('conseiller_id', userId)

        const demandesQ = isCarriere
          ? supabase
              .from('demandes_entreprises')
              .select('id, statut, created_at')
              .eq('traite_par', userId)
          : Promise.resolve({ data: [] as { id: string; statut: string; created_at: string }[], error: null })

        const ateliersEspaceQ = supabase
          .from('evenements')
          .select('id, date_debut, type_evenement, animateur_id, animateur_nom, statut')
          .eq('type_evenement', 'atelier')
          .order('date_debut', { ascending: false })
          .limit(800)

        const [assistRes, demandesRes, ateliersEspaceRes] = await Promise.all([
          assistanceQ,
          demandesQ,
          ateliersEspaceQ,
        ])

        if (cancelled) return

        const assistances = assistRes.data || []
        const traitees = assistances.filter((d) => d.statut === 'terminee')
        const assistanceTraitees: DualCount = {
          global: traitees.length,
          mois: traitees.filter((d) => String(d.updated_at || d.created_at) >= depuis).length,
        }
        const assistanceRestantes = assistances.filter((d) => d.statut !== 'terminee').length

        const demandes = demandesRes.data || []
        const toutes = demandes.map(() => true)
        const enCours = demandes.map((d) => String(d.statut || '').toLowerCase() === 'en_cours')
        const datesDem = demandes.map((d) => String(d.created_at || ''))

        const ateliers = ateliersEspaceRes.data || []
        const atMine = ateliers.map(
          (a) => !statutAnnule(a.statut) && estAnimateur(a, userId, prenom, nom)
        )
        const datesAt = ateliers.map((a) => String(a.date_debut || ''))

        setData({
          assistanceTraitees,
          assistanceRestantes,
          demandesAssignees: dual(toutes, depuis, datesDem),
          demandesEnCours: dual(enCours, depuis, datesDem),
          ateliersAnimes: dual(atMine, depuis, datesAt),
        })
      } catch {
        if (!cancelled) setData(empty)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [actif, isCarriere, isConseiller, profile?.id, profile?.nom, profile?.prenom])

  return { data, loading, actif, isCarriere, isConseiller }
}
