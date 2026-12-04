import { NextRequest, NextResponse } from 'next/server'
import { isAssistanceAdmin, verifyAssistanceFromRequest } from '@/lib/verifyAssistanceRequest'
import { matchResponsableCop } from '@/lib/assistanceConseillers'

type Period = 'current_month' | 'current_semester' | 'current_year' | 'previous_year' | 'all_time'

function periodRange(period: Period) {
  const now = new Date()
  const y = now.getFullYear()
  if (period === 'all_time') {
    return { start: new Date(2000, 0, 1), end: now }
  }
  if (period === 'previous_year') {
    return { start: new Date(y - 1, 0, 1), end: new Date(y - 1, 11, 31, 23, 59, 59, 999) }
  }
  if (period === 'current_month') {
    return { start: new Date(y, now.getMonth(), 1), end: now }
  }
  if (period === 'current_semester') {
    const startMonth = now.getMonth() < 6 ? 0 : 6
    return { start: new Date(y, startMonth, 1), end: now }
  }
  return { start: new Date(y, 0, 1), end: now }
}

function inRange(iso: string | null | undefined, start: Date, end: Date) {
  if (!iso) return false
  const d = new Date(iso)
  return d >= start && d <= end
}

function periodLabel(period: Period) {
  const y = new Date().getFullYear()
  if (period === 'current_month') return 'Ce mois'
  if (period === 'current_semester') return 'Ce semestre'
  if (period === 'previous_year') return `Année ${y - 1}`
  if (period === 'all_time') return 'Tout le temps'
  return `Cette année (${y})`
}

export async function GET(request: NextRequest) {
  const auth = await verifyAssistanceFromRequest(request)
  if (auth.error) return auth.error
  if (!isAssistanceAdmin(auth.profile.role)) {
    return NextResponse.json({ error: 'Accès réservé à l’administrateur' }, { status: 403 })
  }

  const conseillerId = request.nextUrl.searchParams.get('conseiller_id')?.trim()
  const period = (request.nextUrl.searchParams.get('period') || 'current_year') as Period

  if (!conseillerId) {
    let query = auth.supabaseAdmin
      .from('profiles')
      .select('id, nom, prenom, role, actif')
      .in('role', ['conseiller_cop', 'conseillere_carriere'])
      .order('prenom')

    let { data, error } = await query
    if (error && /actif/i.test(error.message)) {
      const retry = await auth.supabaseAdmin
        .from('profiles')
        .select('id, nom, prenom, role')
        .in('role', ['conseiller_cop', 'conseillere_carriere'])
        .order('prenom')
      data = retry.data
      error = retry.error
    }
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const conseillers = (data || []).filter((c: { actif?: boolean | null }) => c.actif !== false)
    return NextResponse.json({ conseillers })
  }

  const db = auth.supabaseAdmin
  const { start, end } = periodRange(period)

  const { data: conseiller, error: conseillerError } = await db
    .from('profiles')
    .select('id, nom, prenom, email, role')
    .eq('id', conseillerId)
    .single()

  if (conseillerError || !conseiller) {
    return NextResponse.json({ error: 'Conseiller introuvable' }, { status: 404 })
  }

  const [demandesEntRes, assistRes, evenementsRes, ateliersRes] = await Promise.all([
    db
      .from('demandes_entreprises')
      .select(
        'id, entreprise_nom, secteur, type_demande, statut, reference, created_at, date_cloture, evenement_type, evenement_date'
      )
      .eq('traite_par', conseillerId)
      .order('created_at', { ascending: false }),
    db
      .from('demandes_assistance_stagiaires')
      .select('id, nom, prenom, telephone, type_assistance, statut, created_at, updated_at, poles(nom), filieres(nom)')
      .eq('conseiller_id', conseillerId)
      .order('created_at', { ascending: false }),
    db
      .from('evenements')
      .select(
        'id, titre, date_debut, date_fin, lieu, volet, type_evenement, responsable_cop, nombre_beneficiaires, statut'
      )
      .order('date_debut', { ascending: false })
      .limit(800),
    db
      .from('ateliers')
      .select('id, titre, date_debut, date_fin, lieu, animateur_id, animateur_nom, statut, capacite_actuelle')
      .order('date_debut', { ascending: false })
      .limit(400),
  ])

  if (demandesEntRes.error) {
    return NextResponse.json({ error: demandesEntRes.error.message }, { status: 500 })
  }
  if (assistRes.error) {
    return NextResponse.json({ error: assistRes.error.message }, { status: 500 })
  }

  const demandesEntreprises = (demandesEntRes.data || []).filter((d) =>
    inRange(d.created_at, start, end)
  )
  const assistances = (assistRes.data || []).filter((d) => inRange(d.created_at, start, end))

  const ids = demandesEntreprises.map((d) => d.id)
  let cvs: Record<string, unknown>[] = []
  if (ids.length > 0) {
    const chunks: string[][] = []
    for (let i = 0; i < ids.length; i += 80) chunks.push(ids.slice(i, i + 80))
    for (const chunk of chunks) {
      const { data, error } = await db
        .from('candidatures_stagiaires')
        .select(
          'id, demande_entreprise_id, entreprise_nom, poste, nom, prenom, created_at, cv_url, cv_tri_statut, statut_candidature, resultat_final'
        )
        .in('demande_entreprise_id', chunk)
        .order('created_at', { ascending: false })
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      cvs = cvs.concat(data || [])
    }
    cvs = cvs.filter(
      (c) =>
        inRange(String(c.created_at || ''), start, end) || ids.includes(String(c.demande_entreprise_id))
    )
  }

  const evenements = (evenementsRes.error ? [] : evenementsRes.data || []).filter((e) => {
    if (!inRange(e.date_debut, start, end)) return false
    return matchResponsableCop(e.responsable_cop || '', conseiller.prenom, conseiller.nom)
  })

  const ateliers = (ateliersRes.error ? [] : ateliersRes.data || []).filter((a) => {
    const dateOk = inRange(a.date_debut, start, end)
    if (!dateOk) return false
    if (a.animateur_id === conseillerId) return true
    return matchResponsableCop(a.animateur_nom || '', conseiller.prenom, conseiller.nom)
  })

  const assistancesTraitees = assistances.filter((d) => d.statut === 'terminee')
  const nomComplet = `${conseiller.prenom || ''} ${conseiller.nom || ''}`.trim()

  return NextResponse.json({
    conseiller: {
      id: conseiller.id,
      nom: conseiller.nom,
      prenom: conseiller.prenom,
      nomComplet,
      role: conseiller.role,
      email: conseiller.email,
    },
    period,
    periodLabel: periodLabel(period),
    synthese: {
      demandesEntreprises: demandesEntreprises.length,
      cvTraites: cvs.length,
      assistances: assistances.length,
      assistancesTraitees: assistancesTraitees.length,
      evenements: evenements.length,
      ateliers: ateliers.length,
    },
    demandesEntreprises,
    cvs,
    assistances,
    evenements,
    ateliers,
  })
}
