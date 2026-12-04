import { NextRequest, NextResponse } from 'next/server'
import { isAssistanceAdmin, verifyAssistanceFromRequest } from '@/lib/verifyAssistanceRequest'
import { matchResponsableCop } from '@/lib/assistanceConseillers'
import {
  copBilanInRange,
  copBilanPeriodLabel,
  copBilanPeriodRange,
  type CopBilanPeriod,
} from '@/lib/copBilanPeriod'

async function fetchCvs(
  db: NonNullable<Awaited<ReturnType<typeof verifyAssistanceFromRequest>>['supabaseAdmin']>,
  ids: string[]
) {
  let cvs: Record<string, unknown>[] = []
  if (ids.length === 0) return cvs
  for (let i = 0; i < ids.length; i += 80) {
    const chunk = ids.slice(i, i + 80)
    const { data, error } = await db
      .from('candidatures_stagiaires')
      .select(
        'id, demande_entreprise_id, entreprise_nom, poste, nom, prenom, created_at, cv_url, cv_tri_statut, statut_candidature, resultat_final'
      )
      .in('demande_entreprise_id', chunk)
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message)
    cvs = cvs.concat(data || [])
  }
  return cvs
}

export async function GET(request: NextRequest) {
  const auth = await verifyAssistanceFromRequest(request)
  if (auth.error) return auth.error
  if (!isAssistanceAdmin(auth.profile.role)) {
    return NextResponse.json({ error: 'Accès réservé à l’administrateur' }, { status: 403 })
  }

  const period = (request.nextUrl.searchParams.get('period') || 'current_year') as CopBilanPeriod
  const { start, end } = copBilanPeriodRange(period)
  const db = auth.supabaseAdmin

  const [
    profilesRes,
    demandesEntRes,
    assistRes,
    evenementsRes,
    ateliersRes,
    visitesRes,
    conventionsRes,
    missionsRes,
  ] = await Promise.all([
    db.from('profiles').select('id, nom, prenom, role, actif').order('prenom'),
    db
      .from('demandes_entreprises')
      .select(
        'id, entreprise_nom, secteur, type_demande, statut, reference, created_at, date_cloture, evenement_type, evenement_date, traite_par'
      )
      .order('created_at', { ascending: false }),
    db
      .from('demandes_assistance_stagiaires')
      .select(
        'id, nom, prenom, telephone, type_assistance, statut, created_at, updated_at, conseiller_id, poles(nom), filieres(nom)'
      )
      .order('created_at', { ascending: false }),
    db
      .from('evenements')
      .select(
        'id, titre, date_debut, date_fin, lieu, volet, type_evenement, responsable_cop, nombre_beneficiaires, statut'
      )
      .order('date_debut', { ascending: false })
      .limit(1500),
    db
      .from('ateliers')
      .select('id, titre, date_debut, date_fin, lieu, animateur_id, animateur_nom, statut, capacite_actuelle')
      .order('date_debut', { ascending: false })
      .limit(800),
    db
      .from('visites_entreprises')
      .select(
        'id, date_visite, heure_visite, objectif, etat_relation, statut_relation, besoins_detectes, entreprise:entreprises(nom)'
      )
      .order('date_visite', { ascending: false })
      .limit(800),
    db
      .from('conventions_partenariat')
      .select('id, type_convention, statut, date_signature, created_at, partenaires_entreprises(nom)')
      .order('created_at', { ascending: false })
      .limit(500),
    db
      .from('missions_ambassadeurs')
      .select('id, intitule, date_mission, lieu, heure_debut, heure_fin, conseiller_responsable, actif')
      .order('date_mission', { ascending: false })
      .limit(400),
  ])

  if (demandesEntRes.error) {
    return NextResponse.json({ error: demandesEntRes.error.message }, { status: 500 })
  }
  if (assistRes.error) {
    return NextResponse.json({ error: assistRes.error.message }, { status: 500 })
  }

  const profiles = (profilesRes.data || []).filter((p: { actif?: boolean | null }) => p.actif !== false)
  const profileById = new Map(profiles.map((p) => [p.id, p]))

  const demandesEntreprises = (demandesEntRes.data || []).filter((d) =>
    copBilanInRange(d.created_at, start, end)
  )
  const assistances = (assistRes.data || []).filter((d) => copBilanInRange(d.created_at, start, end))
  const evenements = (evenementsRes.error ? [] : evenementsRes.data || []).filter((e) =>
    copBilanInRange(e.date_debut, start, end)
  )
  const ateliers = (ateliersRes.error ? [] : ateliersRes.data || []).filter((a) =>
    copBilanInRange(a.date_debut, start, end)
  )
  const visites = (visitesRes.error ? [] : visitesRes.data || []).filter((v) =>
    copBilanInRange(v.date_visite, start, end)
  )
  const conventions = (conventionsRes.error ? [] : conventionsRes.data || []).filter((c) =>
    copBilanInRange(c.date_signature || c.created_at, start, end)
  )
  const missions = (missionsRes.error ? [] : missionsRes.data || []).filter(
    (m) => m.actif !== false && copBilanInRange(m.date_mission, start, end)
  )

  let cvs: Record<string, unknown>[] = []
  try {
    cvs = await fetchCvs(db, demandesEntreprises.map((d) => d.id))
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur chargement CV' },
      { status: 500 }
    )
  }

  const nomProfil = (id?: string | null, fallback?: string | null) => {
    if (id && profileById.has(id)) {
      const p = profileById.get(id)!
      return `${p.prenom || ''} ${p.nom || ''}`.trim()
    }
    return fallback || ''
  }

  const demandesEntreprisesDetail = demandesEntreprises.map((d) => ({
    ...d,
    conseiller: nomProfil(d.traite_par, ''),
  }))

  const assistancesDetail = assistances.map((d) => ({
    ...d,
    conseiller: nomProfil(d.conseiller_id, ''),
  }))

  const equipeRoles = ['conseiller_cop', 'conseillere_carriere', 'business_developer']
  const equipe = profiles
    .filter((p) => equipeRoles.includes(p.role))
    .map((p) => {
      const nomComplet = `${p.prenom || ''} ${p.nom || ''}`.trim()
      const dem = demandesEntreprises.filter((d) => d.traite_par === p.id)
      const ids = new Set(dem.map((d) => d.id))
      return {
        id: p.id,
        nomComplet,
        role: p.role,
        demandesEntreprises: dem.length,
        cvTraites: cvs.filter((c) => ids.has(String(c.demande_entreprise_id || ''))).length,
        assistances: assistances.filter((d) => d.conseiller_id === p.id).length,
        assistancesTraitees: assistances.filter(
          (d) => d.conseiller_id === p.id && d.statut === 'terminee'
        ).length,
        evenements: evenements.filter((e) =>
          matchResponsableCop(e.responsable_cop || '', p.prenom, p.nom)
        ).length,
        ateliers: ateliers.filter(
          (a) =>
            a.animateur_id === p.id ||
            matchResponsableCop(a.animateur_nom || '', p.prenom, p.nom)
        ).length,
      }
    })

  return NextResponse.json({
    period,
    periodLabel: copBilanPeriodLabel(period),
    synthese: {
      evenements: evenements.length,
      ateliers: ateliers.length,
      beneficiaires: evenements.reduce((acc, e) => acc + (Number(e.nombre_beneficiaires) || 0), 0),
      demandesEntreprises: demandesEntreprises.length,
      cvTraites: cvs.length,
      assistances: assistances.length,
      assistancesTraitees: assistances.filter((d) => d.statut === 'terminee').length,
      visites: visites.length,
      conventions: conventions.length,
      missions: missions.length,
    },
    equipe,
    evenements,
    ateliers,
    demandesEntreprises: demandesEntreprisesDetail,
    cvs,
    assistances: assistancesDetail,
    visites,
    conventions,
    missions,
  })
}
