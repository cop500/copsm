export const PRESENCE_ONLINE_MS = 2 * 60 * 1000
export const PRESENCE_HEARTBEAT_MS = 45 * 1000

export function resumeUserAgent(ua: string | null | undefined): string {
  if (!ua) return '—'
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Navigateur'
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac OS')
      ? 'Mac'
      : ua.includes('Android')
        ? 'Android'
        : ua.includes('iPhone') || ua.includes('iPad')
          ? 'iOS'
          : ua.includes('Linux')
            ? 'Linux'
            : ''
  return os ? `${browser} · ${os}` : browser
}

export function statutPresence(params: {
  last_seen_at?: string | null
  last_login_at?: string | null
  last_logout_at?: string | null
  now?: number
}): 'en_ligne' | 'hors_ligne' {
  const now = params.now ?? Date.now()
  const seen = params.last_seen_at ? new Date(params.last_seen_at).getTime() : 0
  const login = params.last_login_at ? new Date(params.last_login_at).getTime() : 0
  const logout = params.last_logout_at ? new Date(params.last_logout_at).getTime() : 0
  if (!seen) return 'hors_ligne'
  if (logout && logout >= login && logout >= seen - 5000) return 'hors_ligne'
  if (now - seen <= PRESENCE_ONLINE_MS) return 'en_ligne'
  return 'hors_ligne'
}
