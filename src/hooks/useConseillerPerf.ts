'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useRole } from '@/hooks/useRole'
import { matchResponsableCop } from '@/lib/assistanceConseillers'

export type DualCount = {
  mois: number
  annee: number
}

export type ConseillerPerf = {
  assistanceTraitees: DualCount
  assistanceRestantes: number
  demandesAssignees: DualCount
  demandesEnCours: DualCount
  ateliersAnimes: DualCount
}

const zero: DualCount = { mois: 0, annee: 0 }

const empty: ConseillerPerf = {
  assistanceTraitees: zero,
  assistanceRestantes: 0,
  demandesAssignees: zero,
  demandesEnCours: zero,
  ateliersAnimes: zero,
}

function bornesAnneeMois() {
  const now = new Date()
  const annee = now.getFullYear()
  return {
    annee,
    debutAnnee: new Date(annee, 0, 1).toISOString(),
    debutMois: new Date(annee, now.getMonth(), 1).toISOString(),
  }
}

function dual(all: boolean[], debutMois: string, debutAnnee: string, dates: string[]): DualCount {
  const annee = all.filter((ok, i) => ok && dates[i] >= debutAnnee).length
  const mois = all.filter((ok, i) => ok && dates[i] >= debutMois).length
  return { mois, annee }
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
    const { debutAnnee, debutMois } = bornesAnneeMois()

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
        const datesAss = traitees.map((d) => String(d.updated_at || d.created_at || ''))
        const assistanceTraitees = dual(
          traitees.map(() => true),
          debutMois,
          debutAnnee,
          datesAss
        )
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
          demandesAssignees: dual(toutes, debutMois, debutAnnee, datesDem),
          demandesEnCours: dual(enCours, debutMois, debutAnnee, datesDem),
          ateliersAnimes: dual(atMine, debutMois, debutAnnee, datesAt),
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
