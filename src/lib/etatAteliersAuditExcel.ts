import * as XLSX from 'xlsx'
import { supabase } from '@/lib/supabase'
import { CRENEAUX_ATELIER, matchCreneauId } from '@/lib/atelierCreneaux'
import type { AtelierIndicateurs } from '@/lib/atelierEvaluation'

export type PeriodeAudit = 'annee' | 'annee_prec' | 'tout' | number

const STATUT: Record<string, string> = {
  planifie: 'Planifié',
  en_cours: 'En cours',
  termine: 'Terminé',
  annule: 'Annulé',
  annulee: 'Annulé',
}

function yearInMaroc(iso?: string | null): number | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const y = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Casablanca',
    year: 'numeric',
  }).format(d)
  return Number(y)
}

export function currentYearMaroc(): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Casablanca',
      year: 'numeric',
    }).format(new Date())
  )
}

export function labelPeriodeAudit(periode: PeriodeAudit, yearNow = currentYearMaroc()): string {
  if (periode === 'tout') return 'Tout le temps'
  if (periode === 'annee') return `Année ${yearNow}`
  if (periode === 'annee_prec') return `Année ${yearNow - 1}`
  return `Année ${periode}`
}

export function filterAteliersByPeriode<T extends { date_debut?: string | null }>(
  ateliers: T[],
  periode: PeriodeAudit,
  yearNow = currentYearMaroc()
): T[] {
  if (periode === 'tout') return ateliers
  const year =
    periode === 'annee' ? yearNow : periode === 'annee_prec' ? yearNow - 1 : periode
  return ateliers.filter((a) => yearInMaroc(a.date_debut) === year)
}

export function yearsFromAteliers(ateliers: { date_debut?: string | null }[]): number[] {
  const set = new Set<number>()
  for (const a of ateliers) {
    const y = yearInMaroc(a.date_debut)
    if (y) set.add(y)
  }
  return [...set].sort((a, b) => b - a)
}

function fmtDate(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('fr-FR', {
    timeZone: 'Africa/Casablanca',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function fmtHeure(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('fr-FR', {
    timeZone: 'Africa/Casablanca',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statutLabel(s?: string | null) {
  if (!s) return ''
  return STATUT[s] || s
}

function creneauLabel(debut?: string | null, fin?: string | null) {
  const id = matchCreneauId(debut, fin)
  const c = CRENEAUX_ATELIER.find((x) => x.id === id)
  return c?.label || [fmtHeure(debut), fmtHeure(fin)].filter(Boolean).join(' – ')
}

function lookupNom(
  id: string | null | undefined,
  list: { id: string; nom?: string }[]
): string {
  if (!id) return ''
  return list.find((p) => p.id === id)?.nom || id
}

function pct(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return ''
  return `${Math.round(n * 10) / 10} %`
}

function num(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return ''
  return Math.round(n * 100) / 100
}

type InscriptionRow = {
  atelier_id: string
  statut?: string | null
  present?: boolean | null
}

const HEADERS = [
  'Thème',
  'Date',
  'Créneau',
  'Lieu',
  'Statut',
  'Animateur',
  'Rôle',
  'Pôle',
  'Filière',
  'Bénéficiaires',
  'Inscriptions',
  'Présents',
  'Taux de présence',
  'Note moyenne /5',
  'Description',
] as const

const COL_WIDTHS = [36, 14, 18, 22, 14, 22, 20, 18, 22, 14, 14, 12, 16, 16, 42]

export async function downloadEtatAteliersAuditExcel(opts: {
  ateliers: any[]
  periode: PeriodeAudit
  poles?: { id: string; nom?: string }[]
  filieres?: { id: string; nom?: string }[]
  indicateurs?: Record<string, AtelierIndicateurs>
}): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const yearNow = currentYearMaroc()
  const filtered = filterAteliersByPeriode(opts.ateliers || [], opts.periode, yearNow)
  if (filtered.length === 0) {
    return { ok: false, error: 'Aucun atelier sur cette période.' }
  }

  const poles = opts.poles || []
  const filieres = opts.filieres || []
  const indicateurs = opts.indicateurs || {}
  const ids = filtered.map((a) => a.id).filter(Boolean)

  let inscriptions: InscriptionRow[] = []
  if (ids.length > 0) {
    const { data, error } = await supabase
      .from('inscriptions_ateliers')
      .select('atelier_id, statut, present')
      .in('atelier_id', ids)
      .range(0, 19999)
    if (error) {
      console.error('export audit ateliers inscriptions:', error)
    } else {
      inscriptions = (data || []) as InscriptionRow[]
    }
  }

  const insByAtelier: Record<string, InscriptionRow[]> = {}
  for (const row of inscriptions) {
    if (!row.atelier_id) continue
    if (!insByAtelier[row.atelier_id]) insByAtelier[row.atelier_id] = []
    insByAtelier[row.atelier_id].push(row)
  }

  const periodeLabel = labelPeriodeAudit(opts.periode, yearNow)
  const gen = new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Casablanca' })

  let totalInscrits = 0
  let totalPresents = 0

  const dataRows = filtered.map((a) => {
    const list = insByAtelier[a.id] || []
    const actifs = list.filter((i) => i.statut !== 'annule')
    const presents = actifs.filter((i) => i.present).length
    const ind = indicateurs[a.id]
    const inscrits = ind?.inscrits ?? actifs.length
    const presentsEff = ind?.presents ?? presents
    totalInscrits += inscrits
    totalPresents += presentsEff
    const benef = a.nombre_beneficiaires ?? inscrits

    return [
      a.titre || '',
      fmtDate(a.date_debut),
      creneauLabel(a.date_debut, a.date_fin),
      a.lieu || '',
      statutLabel(a.statut),
      a.animateur_nom || '',
      a.animateur_role || '',
      lookupNom(a.pole_id, poles),
      lookupNom(a.filiere_id, filieres),
      benef,
      inscrits,
      presentsEff,
      pct(ind?.tauxPresence ?? (inscrits ? (presentsEff / inscrits) * 100 : null)),
      num(ind?.moyenneGlobale),
      a.description || '',
    ]
  })

  const lastCol = HEADERS.length - 1
  const aoa = [
    ['COP Space — État des ateliers (audit)'],
    ['Centre d’Orientation Professionnelle — CMC Souss-Massa'],
    [
      `Période : ${periodeLabel}  ·  Extraction : ${gen}  ·  ${filtered.length} atelier${filtered.length > 1 ? 's' : ''}  ·  ${totalInscrits} inscriptions  ·  ${totalPresents} présents`,
    ],
    [...HEADERS],
    ...dataRows,
  ]

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } },
  ]
  ws['!cols'] = COL_WIDTHS.map((wch) => ({ wch }))
  ws['!autofilter'] = { ref: `A4:${XLSX.utils.encode_col(lastCol)}${4 + dataRows.length}` }
  ws['!freeze'] = { xSplit: 0, ySplit: 4 }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Ateliers')

  const slug = periodeLabel.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_À-ÿ-]/g, '')
  XLSX.writeFile(wb, `Etat_ateliers_COP_audit_${slug}.xlsx`)
  return { ok: true, count: filtered.length }
}
