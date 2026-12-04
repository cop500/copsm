import { NextRequest, NextResponse } from 'next/server'
import { isAssistanceAdmin, verifyAssistanceFromRequest } from '@/lib/verifyAssistanceRequest'
import { copBilanInRange, copBilanPeriodRange, type CopBilanPeriod } from '@/lib/copBilanPeriod'
import {
  bilanInsertionPeriodKey,
  calcTauxInsertion,
  insertionPeriodLabel,
} from '@/lib/bilanInsertion'

export async function GET(request: NextRequest) {
  const auth = await verifyAssistanceFromRequest(request)
  if (auth.error) return auth.error
  if (!isAssistanceAdmin(auth.profile.role)) {
    return NextResponse.json({ error: 'Accès réservé à l’administrateur' }, { status: 403 })
  }

  const period = (request.nextUrl.searchParams.get('period') || 'current_year') as CopBilanPeriod
  const key = bilanInsertionPeriodKey(period)
  const { start, end } = copBilanPeriodRange(period)
  const db = auth.supabaseAdmin

  const evenementsRes = await db
    .from('evenements')
    .select('date_debut, nombre_beneficiaires, nombre_candidats, nombre_candidats_retenus')
    .limit(1500)

  const events = evenementsRes.error
    ? []
    : (evenementsRes.data || []).filter((e) => copBilanInRange(e.date_debut, start, end))

  const beneficiaires = events.reduce((acc, e) => acc + (Number(e.nombre_beneficiaires) || 0), 0)
  const candidats = events.reduce((acc, e) => acc + (Number(e.nombre_candidats) || 0), 0)
  const retenus = events.reduce((acc, e) => acc + (Number(e.nombre_candidats_retenus) || 0), 0)
  const effectifSuggere = candidats > 0 ? candidats : beneficiaires
  const inseresSuggere = retenus

  const savedRes = await db.from('bilans_insertion').select('*').eq('period_key', key).maybeSingle()
  const saved = savedRes.error ? null : savedRes.data

  return NextResponse.json({
    period,
    periodKey: key,
    periodLabel: insertionPeriodLabel(period),
    suggested: {
      effectif: effectifSuggere,
      inseres: inseresSuggere,
      taux: calcTauxInsertion(effectifSuggere, inseresSuggere),
      source: 'Événements COP (candidats / retenus, sinon bénéficiaires)',
      beneficiaires,
      candidats,
      retenus,
    },
    saved,
    tableMissing: Boolean(savedRes.error && /bilans_insertion|schema cache|does not exist/i.test(savedRes.error.message)),
  })
}

export async function PUT(request: NextRequest) {
  const auth = await verifyAssistanceFromRequest(request)
  if (auth.error) return auth.error
  if (!isAssistanceAdmin(auth.profile.role)) {
    return NextResponse.json({ error: 'Accès réservé à l’administrateur' }, { status: 403 })
  }

  const body = await request.json()
  const period = (body.period || 'current_year') as CopBilanPeriod
  const effectif = Math.max(0, Number(body.effectif) || 0)
  const inseres = Math.max(0, Number(body.inseres) || 0)
  const taux =
    body.taux !== undefined && body.taux !== null && body.taux !== ''
      ? Math.max(0, Number(body.taux) || 0)
      : calcTauxInsertion(effectif, inseres)
  const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
  const key = bilanInsertionPeriodKey(period)

  const payload = {
    period_key: key,
    period_label: insertionPeriodLabel(period),
    effectif,
    inseres,
    taux,
    notes,
    updated_by: auth.profile.id,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await auth.supabaseAdmin
    .from('bilans_insertion')
    .upsert(payload, { onConflict: 'period_key' })
    .select()
    .single()

  if (error) {
    return NextResponse.json(
      {
        error:
          /does not exist|schema cache/i.test(error.message)
            ? 'Table bilans_insertion absente. Exécutez create_bilans_insertion.sql sur Supabase, ou téléchargez sans enregistrer.'
            : error.message,
      },
      { status: 500 }
    )
  }

  return NextResponse.json({ success: true, saved: data })
}
