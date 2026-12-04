import type { CopBilanPeriod } from '@/lib/copBilanPeriod'
import { copBilanPeriodLabel } from '@/lib/copBilanPeriod'

export function bilanInsertionPeriodKey(period: CopBilanPeriod) {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  if (period === 'previous_year') return `year:${y - 1}`
  if (period === 'current_month') return `month:${y}-${String(m + 1).padStart(2, '0')}`
  if (period === 'current_semester') return `semester:${y}-${m < 6 ? 1 : 2}`
  if (period === 'all_time') return 'all_time'
  return `year:${y}`
}

export function calcTauxInsertion(effectif: number, inseres: number) {
  if (!effectif || effectif <= 0) return 0
  return Math.round((inseres / effectif) * 1000) / 10
}

export function calcInseresFromTaux(effectif: number, taux: number) {
  if (!effectif || effectif <= 0) return 0
  return Math.round((effectif * taux) / 100)
}

export function insertionPeriodLabel(period: CopBilanPeriod) {
  return copBilanPeriodLabel(period)
}
