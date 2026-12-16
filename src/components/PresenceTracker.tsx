'use client'

import { useEffect } from 'react'
import { useUser } from '@/contexts/UserContext'
import { PRESENCE_HEARTBEAT_MS } from '@/lib/presence'
import { reportPresence } from '@/lib/presenceClient'

export default function PresenceTracker() {
  const { currentUser } = useUser()

  useEffect(() => {
    if (!currentUser?.id) return

    let cancelled = false

    const ping = (event: 'login' | 'heartbeat') => {
      if (!cancelled) void reportPresence(event)
    }

    ping('login')
    const interval = window.setInterval(() => ping('heartbeat'), PRESENCE_HEARTBEAT_MS)

    const onVisible = () => {
      if (document.visibilityState === 'visible') ping('heartbeat')
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [currentUser?.id])

  return null
}
