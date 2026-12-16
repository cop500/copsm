import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { PRESENCE_ONLINE_MS } from '@/lib/presence'

const EVENTS = new Set(['login', 'heartbeat', 'logout'])

async function authProfile(request: NextRequest) {
  if (!supabaseAdmin) {
    return { error: NextResponse.json({ error: 'Configuration serveur incomplète' }, { status: 500 }) }
  }
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) {
    return { error: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) }
  }
  const { data: auth, error: authErr } = await supabaseAdmin.auth.getUser(token)
  if (authErr || !auth.user) {
    return { error: NextResponse.json({ error: 'Session invalide' }, { status: 401 }) }
  }
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('id')
    .eq('id', auth.user.id)
    .maybeSingle()
  if (!profile) {
    return { error: NextResponse.json({ error: 'Profil introuvable' }, { status: 403 }) }
  }
  return { admin: supabaseAdmin, userId: auth.user.id as string }
}

export async function POST(request: NextRequest) {
  try {
    const gate = await authProfile(request)
    if ('error' in gate && gate.error) return gate.error
    const admin = gate.admin!
    const userId = gate.userId!

    const body = await request.json().catch(() => ({}))
    const event = typeof body?.event === 'string' ? body.event : ''
    if (!EVENTS.has(event)) {
      return NextResponse.json({ error: 'Événement invalide' }, { status: 400 })
    }

    const userAgent = (request.headers.get('user-agent') || '').slice(0, 400)
    const nowIso = new Date().toISOString()

    const { data: existing } = await admin
      .from('user_presence')
      .select('last_seen_at, last_login_at, last_logout_at')
      .eq('user_id', userId)
      .maybeSingle()

    if (event === 'heartbeat') {
      const { error } = await admin.from('user_presence').upsert(
        {
          user_id: userId,
          last_seen_at: nowIso,
          last_login_at: existing?.last_login_at || nowIso,
          last_logout_at: existing?.last_logout_at || null,
          user_agent: userAgent,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      )
      if (error) throw error
      return NextResponse.json({ ok: true })
    }

    if (event === 'logout') {
      const { error: presenceErr } = await admin.from('user_presence').upsert(
        {
          user_id: userId,
          last_seen_at: existing?.last_seen_at || nowIso,
          last_login_at: existing?.last_login_at || null,
          last_logout_at: nowIso,
          user_agent: userAgent,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      )
      if (presenceErr) throw presenceErr

      await admin.from('profiles').update({ derniere_deconnexion: nowIso }).eq('id', userId)
      const { error: evErr } = await admin.from('user_session_events').insert({
        user_id: userId,
        event_type: 'logout',
        user_agent: userAgent,
      })
      if (evErr) throw evErr
      return NextResponse.json({ ok: true })
    }

    const lastSeen = existing?.last_seen_at ? new Date(existing.last_seen_at).getTime() : 0
    const lastLogin = existing?.last_login_at ? new Date(existing.last_login_at).getTime() : 0
    const lastLogout = existing?.last_logout_at ? new Date(existing.last_logout_at).getTime() : 0
    const recentlyOnline = lastSeen && Date.now() - lastSeen <= PRESENCE_ONLINE_MS
    const sessionOuverte = lastLogin && (!lastLogout || lastLogout < lastLogin)
    const nouvelleSession = !existing || !sessionOuverte || !recentlyOnline

    const { error: presenceErr } = await admin.from('user_presence').upsert(
      {
        user_id: userId,
        last_seen_at: nowIso,
        last_login_at: nouvelleSession ? nowIso : existing?.last_login_at || nowIso,
        last_logout_at: nouvelleSession ? null : existing?.last_logout_at || null,
        user_agent: userAgent,
        updated_at: nowIso,
      },
      { onConflict: 'user_id' }
    )
    if (presenceErr) throw presenceErr

    if (nouvelleSession) {
      await admin.from('profiles').update({ derniere_connexion: nowIso }).eq('id', userId)
      const { error: evErr } = await admin.from('user_session_events').insert({
        user_id: userId,
        event_type: 'login',
        user_agent: userAgent,
      })
      if (evErr) throw evErr
    }

    return NextResponse.json({ ok: true, nouvelleSession })
  } catch (e) {
    const message = e instanceof Error ? e.message : ''
    if (message.includes('user_presence') || message.includes('schema cache') || message.includes('does not exist')) {
      return NextResponse.json(
        { error: 'Table de présence absente. Exécutez supabase_migrations/create_user_presence.sql.' },
        { status: 500 }
      )
    }
    console.error('presence', e)
    return NextResponse.json({ error: 'Impossible d’enregistrer la présence.' }, { status: 500 })
  }
}
