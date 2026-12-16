'use client'

import { supabase } from '@/lib/supabase'

export type PresenceEvent = 'login' | 'heartbeat' | 'logout'

async function accessToken() {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token || ''
}

export async function reportPresence(event: PresenceEvent) {
  const token = await accessToken()
  if (!token) return
  try {
    await fetch('/api/presence/', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ event }),
      keepalive: event === 'logout' || event === 'heartbeat',
    })
  } catch {
    // ne pas bloquer l’app si le suivi est indisponible
  }
}

export async function signOutWithPresence() {
  try {
    await reportPresence('logout')
  } catch {
    // continuer la déconnexion
  }
  try {
    await supabase.auth.signOut()
  } catch (error) {
    console.error('Erreur lors de la déconnexion:', error)
  }
  window.location.href = '/login/'
}
