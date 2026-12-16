import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { verifyAdminFromRequest } from '@/lib/verifyAdminRequest'
import { statutPresence } from '@/lib/presence'

async function authLastSignIns() {
  const byId = new Map<string, string | null>()
  if (!supabaseAdmin) return byId
  let page = 1
  for (;;) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    const users = data?.users || []
    for (const user of users) {
      byId.set(user.id, user.last_sign_in_at ?? null)
    }
    if (users.length < 200) break
    page += 1
    if (page > 20) break
  }
  return byId
}

function laterDate(a?: string | null, b?: string | null) {
  if (!a) return b || null
  if (!b) return a
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b
}

export async function GET(request: NextRequest) {
  try {
    const gate = await verifyAdminFromRequest(request)
    if ('error' in gate && gate.error) return gate.error
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Configuration serveur incomplète' }, { status: 500 })
    }

    const userId = new URL(request.url).searchParams.get('id') || ''

    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from('profiles')
      .select('id, email, nom, prenom, role, telephone, poste, actif, created_at, updated_at')
      .order('prenom', { ascending: true })

    if (profilesError) throw profilesError

    const { data: presence, error: presenceError } = await supabaseAdmin
      .from('user_presence')
      .select('user_id, last_seen_at, last_login_at, last_logout_at, user_agent')

    if (presenceError) throw presenceError

    const presenceByUser = new Map((presence || []).map((row) => [row.user_id, row]))
    let signInByUser = new Map<string, string | null>()
    try {
      signInByUser = await authLastSignIns()
    } catch (authErr) {
      console.error('auth last_sign_in_at', authErr)
    }
    const now = Date.now()

    const utilisateurs = (profiles || []).map((profile) => {
      const p = presenceByUser.get(profile.id)
      const last_sign_in_at = signInByUser.get(profile.id) || null
      const statut = statutPresence({
        last_seen_at: p?.last_seen_at,
        last_login_at: p?.last_login_at,
        last_logout_at: p?.last_logout_at,
        now,
      })
      return {
        ...profile,
        actif: profile.actif !== false,
        last_seen_at: p?.last_seen_at || null,
        last_login_at: p?.last_login_at || null,
        last_logout_at: p?.last_logout_at || null,
        last_sign_in_at,
        derniere_connexion: laterDate(last_sign_in_at, p?.last_login_at),
        user_agent: p?.user_agent || null,
        statut,
      }
    })

    let evenements: Array<{
      id: string
      user_id: string
      event_type: string
      user_agent: string | null
      created_at: string
    }> = []

    if (userId) {
      const { data: events, error: eventsError } = await supabaseAdmin
        .from('user_session_events')
        .select('id, user_id, event_type, user_agent, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(40)
      if (eventsError) throw eventsError
      evenements = events || []
    }

    const enLigne = utilisateurs.filter((u) => u.statut === 'en_ligne').length
    return NextResponse.json({
      ok: true,
      utilisateurs,
      evenements,
      counts: {
        total: utilisateurs.length,
        en_ligne: enLigne,
        hors_ligne: utilisateurs.length - enLigne,
        actifs: utilisateurs.filter((u) => u.actif).length,
      },
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : ''
    if (message.includes('user_presence') || message.includes('schema cache') || message.includes('does not exist')) {
      return NextResponse.json(
        { error: 'Table de présence absente. Exécutez supabase_migrations/create_user_presence.sql dans Supabase.' },
        { status: 500 }
      )
    }
    console.error('admin utilisateurs', e)
    return NextResponse.json({ error: 'Impossible de charger les utilisateurs.' }, { status: 500 })
  }
}
