export type CopBilanPeriod =
  | 'current_month'
  | 'current_semester'
  | 'current_year'
  | 'previous_year'
  | 'all_time'

export function copBilanPeriodRange(period: CopBilanPeriod) {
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

export function copBilanInRange(iso: string | null | undefined, start: Date, end: Date) {
  if (!iso) return false
  const d = new Date(iso)
  return d >= start && d <= end
}

export function copBilanPeriodLabel(period: CopBilanPeriod) {
  const y = new Date().getFullYear()
  if (period === 'current_month') return 'Ce mois'
  if (period === 'current_semester') return 'Ce semestre'
  if (period === 'previous_year') return `Année ${y - 1}`
  if (period === 'all_time') return 'Tout le temps'
  return `Cette année (${y})`
}
