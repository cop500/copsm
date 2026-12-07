'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  Clock,
  Target,
  AlertCircle,
  Building2,
  CheckCircle,
  FileDown,
  Handshake,
  Briefcase,
  Pencil,
  Star,
} from 'lucide-react'
import { demandeEligibleEnquete } from '@/lib/enqueteSatisfactionDemande'
import { supabase } from '@/lib/supabase'
import { generateBdActivitePdf } from '@/utils/bdActivitePdf'
import type { ActionSuivi, VisiteEntreprise } from '@/hooks/useVisitesEntreprises'

type Period = 'current_month' | 'current_semester' | 'current_year'

type ConventionLite = {
  id: string
  type_convention?: string | null
  statut?: string | null
  date_signature?: string | null
  created_at: string
  partenaires_entreprises?: { nom: string } | null
}

type EvenementLite = { id: string; titre?: string | null; date_debut?: string | null }
type DemandeLite = { id: string; entreprise_nom?: string; type_demande?: string; statut?: string; created_at: string }
type EnqueteLite = {
  demande_id: string
  note_globale: number | null
  note_delai: number | null
  note_profils: number | null
  note_communication: number | null
  recommandation: string | null
  created_at: string
}
type EntrepriseLite = {
  id: string
  nom: string
  statut?: string | null
  niveau_interet?: string | null
  partenaire_privilegie?: boolean | null
}

interface VisitesDashboardProps {
  visites: VisiteEntreprise[]
  onEditVisite?: (visite: VisiteEntreprise) => void
}

const panel = 'rounded-xl border border-[#0f3d6c]/10 bg-[#f8f6f1] p-4'
const btn =
  'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50'

function periodRange(period: Period) {
  const now = new Date()
  const start = new Date(now)
  if (period === 'current_month') {
    start.setDate(1)
    start.setHours(0, 0, 0, 0)
  } else if (period === 'current_semester') {
    const month = now.getMonth()
    start.setMonth(month < 6 ? 0 : 6, 1)
    start.setHours(0, 0, 0, 0)
  } else {
    start.setMonth(0, 1)
    start.setHours(0, 0, 0, 0)
  }
  return { start, now }
}

function inRange(iso: string | null | undefined, start: Date, now: Date) {
  if (!iso) return false
  const d = new Date(iso)
  return d >= start && d <= now
}

function formatDate(iso?: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function typeConvLabel(t?: string | null) {
  const map: Record<string, string> = {
    stage: 'Stage',
    alternance: 'Alternance',
    recrutement: 'Recrutement',
    convention_cadre: 'Convention cadre',
    autre: 'Autre',
  }
  return map[t || ''] || t || '—'
}

function statutConvLabel(s?: string | null) {
  const map: Record<string, string> = {
    brouillon: 'Brouillon',
    en_negociation: 'En négociation',
    retour_entreprise: 'Retour entreprise',
    en_attente_signature: 'En attente de signature',
    validee_cop: 'Validée COP',
    en_vigueur: 'En vigueur',
    suspendue: 'Suspendue',
    expiree: 'Expirée',
    renouvelee: 'Renouvelée',
    archivee: 'Archivée',
  }
  return map[s || ''] || s || '—'
}

const VisitesDashboard: React.FC<VisitesDashboardProps> = ({ visites, onEditVisite }) => {
  const [period, setPeriod] = useState<Period>('current_year')
  const [exporting, setExporting] = useState(false)
  const [entreprises, setEntreprises] = useState<EntrepriseLite[]>([])
  const [conventions, setConventions] = useState<ConventionLite[]>([])
  const [evenements, setEvenements] = useState<EvenementLite[]>([])
  const [demandes, setDemandes] = useState<DemandeLite[]>([])
  const [enquetes, setEnquetes] = useState<EnqueteLite[]>([])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [eRes, cRes, evRes, dRes, enqRes] = await Promise.all([
        supabase.from('entreprises').select('id, nom, statut, niveau_interet, partenaire_privilegie'),
        supabase
          .from('conventions_partenariat')
          .select('id, type_convention, statut, date_signature, created_at, partenaires_entreprises ( nom )')
          .order('created_at', { ascending: false }),
        supabase.from('evenements').select('id, titre, date_debut').order('date_debut', { ascending: false }).limit(200),
        supabase
          .from('demandes_entreprises')
          .select('id, entreprise_nom, type_demande, statut, created_at')
          .order('created_at', { ascending: false })
          .limit(300),
        supabase
          .from('enquetes_satisfaction_demandes')
          .select(
            'demande_id, note_globale, note_delai, note_profils, note_communication, recommandation, created_at'
          )
          .order('created_at', { ascending: false })
          .limit(500),
      ])
      if (cancelled) return
      if (!eRes.error) setEntreprises((eRes.data as EntrepriseLite[]) || [])
      if (!cRes.error) setConventions((cRes.data as ConventionLite[]) || [])
      if (!evRes.error) setEvenements((evRes.data as EvenementLite[]) || [])
      if (!dRes.error) setDemandes((dRes.data as DemandeLite[]) || [])
      if (!enqRes.error) setEnquetes((enqRes.data as EnqueteLite[]) || [])
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const { start, now } = periodRange(period)
  const periodLabel =
    period === 'current_month' ? 'Ce mois' : period === 'current_semester' ? 'Ce semestre' : 'Cette année'

  const metrics = useMemo(() => {
    const visitesPeriode = visites.filter((v) => inRange(v.date_visite, start, now))
    const visitesPassees = visitesPeriode.filter((v) => new Date(v.date_visite) <= now)
    const visitesPlanifiees = visites.filter((v) => new Date(v.date_visite) > now)

    const firstIdByEntreprise = new Map<string, string>()
    ;[...visites]
      .filter((v) => v.entreprise_id && v.date_visite)
      .sort((a, b) => new Date(a.date_visite).getTime() - new Date(b.date_visite).getTime())
      .forEach((v) => {
        if (!firstIdByEntreprise.has(v.entreprise_id)) {
          firstIdByEntreprise.set(v.entreprise_id, v.id)
        }
      })

    const premieresVisites = visitesPassees.filter(
      (v) => firstIdByEntreprise.get(v.entreprise_id) === v.id
    ).length

    const contacts = visitesPassees.reduce((acc, v) => acc + (v.personnes_rencontrees?.length || 0), 0)

    const actions = visites.flatMap((v) =>
      (v.actions_suivi || []).map((a: ActionSuivi) => ({
        ...a,
        entreprise: v.entreprise?.nom || 'Entreprise',
        visite: v,
      }))
    )
    const actionsRetard = actions.filter(
      (a) => a.statut !== 'termine' && a.statut !== 'annule' && a.date_limite && new Date(a.date_limite) < now
    )
    const besoins = visitesPassees
      .flatMap((v) =>
        (v.besoins_detectes || '')
          .split(/[\n;,]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((texte) => ({ texte, entreprise: v.entreprise?.nom || 'Entreprise', visite: v }))
      )
      .slice(0, 8)

    const countStatut = (s: string) =>
      entreprises.filter((e) => (e.statut || '').toLowerCase() === s).length

    const conventionsPeriode = conventions.filter((c) =>
      inRange(c.date_signature || c.created_at, start, now)
    )
    const conventionsActives = conventions.filter((c) =>
      ['en_vigueur', 'validee_cop', 'renouvelee'].includes(c.statut || '')
    ).length
    const conventionsNego = conventions.filter((c) =>
      ['en_negociation', 'en_attente_signature', 'retour_entreprise'].includes(c.statut || '')
    ).length

    const evenementsPeriode = evenements.filter((e) => inRange(e.date_debut, start, now))
    const demandesPeriode = demandes.filter((d) => inRange(d.created_at, start, now))
    const demandesCv = demandesPeriode.filter((d) => d.type_demande === 'cv').length
    const demandesEvt = demandesPeriode.filter((d) => d.type_demande === 'evenement').length
    const demandesTraiteesListe = demandesPeriode.filter((d) =>
      ['terminee', 'traitee', 'cloturee', 'refusee'].includes((d.statut || '').toLowerCase())
    )
    const demandesTraitees = demandesTraiteesListe.length
    const clotureesIds = new Set(
      demandesPeriode.filter((d) => demandeEligibleEnquete(d.statut)).map((d) => d.id)
    )
    const enquetesPeriode = enquetes.filter((e) => inRange(e.created_at, start, now))
    const enquetesSurCloturees = enquetes.filter((e) => clotureesIds.has(e.demande_id))
    const avg = (vals: number[]) =>
      vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null
    const noteGlobaleMoy = avg(
      enquetesPeriode.map((e) => e.note_globale).filter((n): n is number => typeof n === 'number')
    )
    const noteDelaiMoy = avg(
      enquetesPeriode.map((e) => e.note_delai).filter((n): n is number => typeof n === 'number')
    )
    const noteProfilsMoy = avg(
      enquetesPeriode.map((e) => e.note_profils).filter((n): n is number => typeof n === 'number')
    )
    const noteComMoy = avg(
      enquetesPeriode
        .map((e) => e.note_communication)
        .filter((n): n is number => typeof n === 'number')
    )
    const recoOui = enquetesPeriode.filter((e) => e.recommandation === 'oui').length
    const tauxReponse = clotureesIds.size
      ? Math.round((enquetesSurCloturees.length / clotureesIds.size) * 100)
      : 0
    const tauxReco = enquetesPeriode.length
      ? Math.round((recoOui / enquetesPeriode.length) * 100)
      : 0
    const demandesById = new Map(demandes.map((d) => [d.id, d]))
    const avisRecents = enquetesPeriode.slice(0, 6).map((e) => ({
      entreprise: demandesById.get(e.demande_id)?.entreprise_nom || 'Entreprise',
      note: e.note_globale,
      date: e.created_at,
    }))

    const privilegies = entreprises.filter((e) => e.partenaire_privilegie).length
    const fortSansPartenaire = entreprises.filter(
      (e) => e.niveau_interet === 'fort' && (e.statut || '').toLowerCase() !== 'partenaire'
    )

    const visitesAujourdhui = visites.filter((v) => {
      if (!v.date_visite) return false
      const d = new Date(v.date_visite)
      return d.toDateString() === now.toDateString()
    })
    const prochaine = [...visitesPlanifiees].sort(
      (a, b) => new Date(a.date_visite).getTime() - new Date(b.date_visite).getTime()
    )[0]

    let statutBd = 'BD EN CMC'
    let statutDetail = 'Aucune visite planifiée'
    if (visitesAujourdhui.length > 0) {
      statutBd = 'BD EN DÉPLACEMENT'
      statutDetail = visitesAujourdhui[0].entreprise?.nom || 'Visite du jour'
    } else if (prochaine) {
      statutBd = 'BD EN VISITE'
      statutDetail = `Prochaine : ${prochaine.entreprise?.nom || ''} — ${formatDate(prochaine.date_visite)}`
    }

    const prochainesListe = visitesPlanifiees
      .sort((a, b) => new Date(a.date_visite).getTime() - new Date(b.date_visite).getTime())
      .slice(0, 6)

    return {
      visitesPassees: visitesPassees.length,
      visitesPlanifiees: visitesPlanifiees.length,
      premieresVisites,
      contacts,
      actionsRetard,
      besoins,
      prospects: countStatut('prospect'),
      actifs: countStatut('actif'),
      partenaires: countStatut('partenaire'),
      privilegies,
      conventionsPeriode: conventionsPeriode.length,
      conventionsActives,
      conventionsNego,
      conventionsListe: conventionsPeriode.slice(0, 5),
      evenementsPeriode: evenementsPeriode.length,
      evenementsListe: evenementsPeriode.slice(0, 5),
      demandesPeriode: demandesPeriode.length,
      demandesCv,
      demandesEvt,
      demandesTraitees,
      enquetesRecues: enquetesPeriode.length,
      tauxReponse,
      noteGlobaleMoy,
      noteDelaiMoy,
      noteProfilsMoy,
      noteComMoy,
      tauxReco,
      avisRecents,
      fortSansPartenaire,
      statutBd,
      statutDetail,
      prochainesListe,
    }
  }, [visites, entreprises, conventions, evenements, demandes, enquetes, start, now])

  const handleExport = () => {
    setExporting(true)
    try {
      const doc = generateBdActivitePdf({
        periodLabel,
        statutBd: metrics.statutBd,
        kpis: [
          { label: 'Visites réalisées', value: metrics.visitesPassees },
          { label: 'Premières visites', value: metrics.premieresVisites },
          { label: 'Contacts rencontrés', value: metrics.contacts },
          { label: 'Prospects / actifs / partenaires', value: `${metrics.prospects} / ${metrics.actifs} / ${metrics.partenaires}` },
          { label: 'Conventions (période)', value: metrics.conventionsPeriode },
          { label: 'Événements COP', value: metrics.evenementsPeriode },
          { label: 'Demandes entreprises', value: metrics.demandesPeriode },
          { label: 'Actions en retard', value: metrics.actionsRetard.length },
        ],
        prochaines: metrics.prochainesListe.map((v) => ({
          nom: v.entreprise?.nom || 'Entreprise',
          date: `${formatDate(v.date_visite)}${v.heure_visite ? ` ${v.heure_visite}` : ''}`,
          objectif: v.objectif || '',
        })),
        actionsRetard: metrics.actionsRetard.slice(0, 12).map((a) => ({
          entreprise: a.entreprise,
          tache: a.tache,
          date: formatDate(a.date_limite),
        })),
        besoins: metrics.besoins.map((b) => `${b.texte} (${b.entreprise})`),
        conventions: metrics.conventionsListe.map((c) => ({
          nom: c.partenaires_entreprises?.nom || 'Partenaire',
          type: typeConvLabel(c.type_convention),
          statut: statutConvLabel(c.statut),
        })),
      })
      doc.save(`Activite_BD_COP_${new Date().toISOString().slice(0, 10)}.pdf`)
    } catch (err) {
      console.error(err)
      alert('Erreur lors de l’export PDF.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0f3d6c]">Tableau de bord d’appréciation</h2>
          <p className="text-xs text-slate-500">Activité Business Developer — relation employeurs</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="current_month">Ce mois</option>
            <option value="current_semester">Ce semestre</option>
            <option value="current_year">Cette année</option>
          </select>
          <button type="button" onClick={handleExport} disabled={exporting} className={btn}>
            <FileDown className="h-3.5 w-3.5" />
            {exporting ? 'Export…' : 'PDF entretien'}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#0f3d6c]/15 bg-[#0f3d6c] px-4 py-3 text-white">
        <p className="text-[11px] uppercase tracking-wide text-white/70">Statut du jour</p>
        <p className="text-sm font-semibold">{metrics.statutBd}</p>
        <p className="text-xs text-white/80">{metrics.statutDetail}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className={panel}>
          <div className="mb-2 flex items-center gap-2 text-[#0f3d6c]">
            <Building2 className="h-4 w-4" />
            <h3 className="text-sm font-semibold">Prospection</h3>
          </div>
          <p className="font-serif text-2xl tabular-nums text-[#0f3d6c]">{metrics.visitesPassees}</p>
          <p className="text-[11px] text-slate-500">visites réalisées · {periodLabel.toLowerCase()}</p>
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-slate-500">Premières visites</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.premieresVisites}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Contacts rencontrés</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.contacts}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Visites à venir</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.visitesPlanifiees}</span></div>
          </div>
        </div>

        <div className={panel}>
          <div className="mb-2 flex items-center gap-2 text-[#0f3d6c]">
            <Handshake className="h-4 w-4" />
            <h3 className="text-sm font-semibold">Portefeuille</h3>
          </div>
          <p className="font-serif text-2xl tabular-nums text-[#0f3d6c]">{metrics.partenaires}</p>
          <p className="text-[11px] text-slate-500">partenaires dans l’annuaire</p>
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-slate-500">Prospects</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.prospects}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Actifs</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.actifs}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Privilégiés</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.privilegies}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Conventions (période)</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.conventionsPeriode}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">En vigueur / en négo</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.conventionsActives} / {metrics.conventionsNego}</span></div>
          </div>
        </div>

        <div className={panel}>
          <div className="mb-2 flex items-center gap-2 text-[#0f3d6c]">
            <Briefcase className="h-4 w-4" />
            <h3 className="text-sm font-semibold">Opérationnel</h3>
          </div>
          <p className="font-serif text-2xl tabular-nums text-[#0f3d6c]">{metrics.evenementsPeriode}</p>
          <p className="text-[11px] text-slate-500">événements COP · {periodLabel.toLowerCase()}</p>
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-slate-500">Demandes reçues</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.demandesPeriode}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">CV / événements</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.demandesCv} / {metrics.demandesEvt}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Demandes traitées</span><span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.demandesTraitees}</span></div>
          </div>
        </div>
      </div>

      <div className={panel}>
        <div className="mb-2 flex items-center gap-2 text-[#0f3d6c]">
          <Star className="h-4 w-4" />
          <h3 className="text-sm font-semibold">Satisfaction entreprises</h3>
        </div>
        <p className="font-serif text-2xl tabular-nums text-[#0f3d6c]">
          {metrics.noteGlobaleMoy != null ? `${metrics.noteGlobaleMoy}/5` : '—'}
        </p>
        <p className="text-[11px] text-slate-500">note globale moyenne · {periodLabel.toLowerCase()}</p>
        <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Avis reçus</span>
            <span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.enquetesRecues}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Taux de réponse</span>
            <span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.tauxReponse}%</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Délai</span>
            <span className="font-semibold tabular-nums text-[#0f3d6c]">
              {metrics.noteDelaiMoy != null ? `${metrics.noteDelaiMoy}/5` : '—'}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Profils</span>
            <span className="font-semibold tabular-nums text-[#0f3d6c]">
              {metrics.noteProfilsMoy != null ? `${metrics.noteProfilsMoy}/5` : '—'}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Communication</span>
            <span className="font-semibold tabular-nums text-[#0f3d6c]">
              {metrics.noteComMoy != null ? `${metrics.noteComMoy}/5` : '—'}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Recommandent le COP</span>
            <span className="font-semibold tabular-nums text-[#0f3d6c]">{metrics.tauxReco}%</span>
          </div>
        </div>
        {metrics.avisRecents.length > 0 && (
          <ul className="mt-3 space-y-1.5 border-t border-[#0f3d6c]/10 pt-3">
            {metrics.avisRecents.map((avis, i) => (
              <li key={`${avis.entreprise}-${avis.date}-${i}`} className="flex items-center justify-between text-xs">
                <span className="truncate text-slate-700">{avis.entreprise}</span>
                <span className="shrink-0 font-semibold tabular-nums text-[#0f3d6c]">
                  {avis.note != null ? `${avis.note}/5` : '—'} · {formatDate(avis.date)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className={panel}>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0f3d6c]">
            <Clock className="h-4 w-4" />
            Prochaines visites
          </h3>
          {metrics.prochainesListe.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Aucune visite planifiée</p>
          ) : (
            <div className="space-y-2">
              {metrics.prochainesListe.map((visite) => (
                <button
                  type="button"
                  key={visite.id}
                  onClick={() => onEditVisite?.(visite)}
                  className="w-full rounded-lg border border-[#0f3d6c]/10 bg-white px-3 py-2 text-left hover:border-[#0f3d6c]/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-[#0f3d6c]">{visite.entreprise?.nom || 'Entreprise'}</p>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#0f3d6c]">
                      {visite.statut_relation === 'fort' && (
                        <span className="rounded-full bg-[#0f3d6c]/10 px-2 py-0.5 font-medium">Prioritaire</span>
                      )}
                      <Pencil className="h-3 w-3" />
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {formatDate(visite.date_visite)}
                    {visite.heure_visite ? ` · ${visite.heure_visite}` : ''}
                  </p>
                  {visite.objectif && <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{visite.objectif}</p>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={panel}>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0f3d6c]">
            <AlertCircle className="h-4 w-4" />
            Actions en retard
          </h3>
          {metrics.actionsRetard.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Aucune action en retard</p>
          ) : (
            <div className="space-y-2">
              {metrics.actionsRetard.slice(0, 6).map((a, i) => (
                <button
                  type="button"
                  key={`${a.tache}-${i}`}
                  onClick={() => onEditVisite?.(a.visite)}
                  className="w-full rounded-lg border border-[#0f3d6c]/10 bg-white px-3 py-2 text-left hover:border-[#0f3d6c]/30"
                >
                  <p className="flex items-center justify-between gap-2 text-sm font-medium text-[#0f3d6c]">
                    {a.tache}
                    <Pencil className="h-3 w-3 shrink-0" />
                  </p>
                  <p className="text-xs text-slate-500">{a.entreprise} · échéance {formatDate(a.date_limite)}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className={panel}>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0f3d6c]">
            <CheckCircle className="h-4 w-4" />
            Besoins détectés
          </h3>
          {metrics.besoins.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Aucun besoin saisi sur la période</p>
          ) : (
            <ul className="space-y-2">
              {metrics.besoins.map((b, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => onEditVisite?.(b.visite)}
                    className="w-full rounded-lg border border-[#0f3d6c]/10 bg-white px-3 py-2 text-left text-xs text-slate-700 hover:border-[#0f3d6c]/30"
                  >
                    <span className="font-medium text-[#0f3d6c]">{b.entreprise}</span>
                    <span className="text-slate-400"> — </span>
                    {b.texte}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={panel}>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0f3d6c]">
            <Target className="h-4 w-4" />
            Intérêt fort sans partenaire
          </h3>
          {metrics.fortSansPartenaire.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Aucun dossier dans ce cas</p>
          ) : (
            <ul className="space-y-2">
              {metrics.fortSansPartenaire.slice(0, 6).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#0f3d6c]/10 bg-white px-3 py-2 text-xs">
                  <span className="font-medium text-[#0f3d6c]">{e.nom}</span>
                  <select
                    value={(e.statut || 'prospect').toLowerCase()}
                    onChange={async (ev) => {
                      const statut = ev.target.value
                      const { error } = await supabase.from('entreprises').update({ statut }).eq('id', e.id)
                      if (!error) {
                        setEntreprises((prev) => prev.map((x) => (x.id === e.id ? { ...x, statut } : x)))
                      }
                    }}
                    className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] text-slate-600"
                  >
                    <option value="prospect">prospect</option>
                    <option value="actif">actif</option>
                    <option value="partenaire">partenaire</option>
                  </select>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className={panel}>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0f3d6c]">
            <Calendar className="h-4 w-4" />
            Conventions et événements
          </h3>
          <div className="space-y-2">
            {metrics.conventionsListe.length === 0 && metrics.evenementsListe.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Rien sur la période</p>
            ) : (
              <>
                {metrics.conventionsListe.map((c) => (
                  <div key={c.id} className="rounded-lg border border-[#0f3d6c]/10 bg-white px-3 py-2 text-xs">
                    <p className="font-medium text-[#0f3d6c]">{c.partenaires_entreprises?.nom || 'Partenaire'}</p>
                    <p className="text-slate-500">
                      Convention · {typeConvLabel(c.type_convention)} · {statutConvLabel(c.statut)}
                    </p>
                  </div>
                ))}
                {metrics.evenementsListe.map((e) => (
                  <div key={e.id} className="rounded-lg border border-[#0f3d6c]/10 bg-white px-3 py-2 text-xs">
                    <p className="font-medium text-[#0f3d6c]">{e.titre || 'Événement'}</p>
                    <p className="text-slate-500">Événement · {formatDate(e.date_debut)}</p>
                  </div>
                ))}
              </>
            )}
          </div>
      </div>
    </div>
  )
}

export default VisitesDashboard
