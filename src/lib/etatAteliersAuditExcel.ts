import { supabase } from '@/lib/supabase'
import { CRENEAUX_ATELIER, matchCreneauId } from '@/lib/atelierCreneaux'
import type { AtelierIndicateurs } from '@/lib/atelierEvaluation'

export type PeriodeAudit = 'annee' | 'annee_prec' | 'tout' | number

const NAVY = '1B3A5F'
const TEAL = '1AA7A3'
const BANNER = 'E5F6F8'
const WHITE = 'FFFFFF'
const ZEBRA = 'F4FBFC'
const BORDER = 'C5D5DC'

const STATUT: Record<string, string> = {
  planifie: 'Planifié',
  en_cours: 'En cours',
  termine: 'Terminé',
  annule: 'Annulé',
  annulee: 'Annulé',
}

const STATUT_FILL: Record<string, string> = {
  Planifié: 'D6EAF8',
  'En cours': 'FCF3CF',
  Terminé: 'D5F5E3',
  Annulé: 'FADBD8',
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

async function loadLogo(): Promise<{ buffer: ArrayBuffer; extension: 'jpeg' | 'png' } | null> {
  const paths: { path: string; extension: 'jpeg' | 'png' }[] = [
    { path: '/cop-space-logo.jpg', extension: 'jpeg' },
    { path: '/brand/cop.png', extension: 'png' },
    { path: '/logo.png', extension: 'png' },
  ]
  for (const item of paths) {
    try {
      const res = await fetch(item.path)
      if (res.ok) return { buffer: await res.arrayBuffer(), extension: item.extension }
    } catch {
      /* suivant */
    }
  }
  return null
}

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

  const rows = filtered.map((a) => {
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

  const ExcelJSMod: any = await import('exceljs')
  const ExcelJS = ExcelJSMod.default ?? ExcelJSMod
  const wb = new ExcelJS.Workbook()
  wb.creator = 'COP Space'
  wb.created = new Date()
  wb.title = 'État des ateliers — COP Space'

  const ws = wb.addWorksheet('Ateliers', {
    views: [{ state: 'frozen', ySplit: 5, showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
    properties: { defaultRowHeight: 18 },
  })

  const lastCol = HEADERS.length
  ws.columns = COL_WIDTHS.map((w) => ({ width: w }))

  ws.mergeCells(1, 1, 3, 2)
  ws.mergeCells(1, 3, 1, lastCol)
  ws.mergeCells(2, 3, 2, lastCol)
  ws.mergeCells(3, 3, 3, lastCol)

  for (let r = 1; r <= 3; r += 1) {
    for (let c = 1; c <= lastCol; c += 1) {
      const cell = ws.getCell(r, c)
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } }
      cell.font = { name: 'Calibri', color: { argb: `FF${WHITE}` } }
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
    }
  }

  const title = ws.getCell(1, 3)
  title.value = 'COP Space  ·  État des ateliers'
  title.font = { name: 'Calibri', size: 18, bold: true, color: { argb: `FF${WHITE}` } }

  const sub = ws.getCell(2, 3)
  sub.value = 'Centre d’Orientation Professionnelle  —  CMC Souss-Massa'
  sub.font = { name: 'Calibri', size: 11, color: { argb: 'FFB8D4E0' } }

  const meta = ws.getCell(3, 3)
  meta.value = `Période : ${periodeLabel}    ·    Extraction : ${gen}    ·    ${filtered.length} atelier${filtered.length > 1 ? 's' : ''}    ·    ${totalInscrits} inscriptions    ·    ${totalPresents} présents`
  meta.font = { name: 'Calibri', size: 10, color: { argb: `FF${TEAL}` } }

  ws.getRow(1).height = 28
  ws.getRow(2).height = 20
  ws.getRow(3).height = 22

  const accent = ws.getRow(4)
  accent.height = 6
  for (let c = 1; c <= lastCol; c += 1) {
    accent.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${TEAL}` } }
  }

  const headerRow = ws.getRow(5)
  headerRow.height = 24
  HEADERS.forEach((label, i) => {
    const cell = headerRow.getCell(i + 1)
    cell.value = label
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: `FF${NAVY}` } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${BANNER}` } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
      bottom: { style: 'medium', color: { argb: `FF${TEAL}` } },
      left: { style: 'thin', color: { argb: `FF${BORDER}` } },
      right: { style: 'thin', color: { argb: `FF${BORDER}` } },
    }
  })

  rows.forEach((values, idx) => {
    const r = 6 + idx
    const row = ws.getRow(r)
    row.height = 22
    const zebra = idx % 2 === 1
    values.forEach((value, i) => {
      const cell = row.getCell(i + 1)
      cell.value = value as string | number
      cell.font = { name: 'Calibri', size: 10, color: { argb: `FF${NAVY}` } }
      cell.alignment = {
        vertical: 'middle',
        horizontal: i === 0 || i === 14 ? 'left' : 'center',
        wrapText: true,
      }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: zebra ? `FF${ZEBRA}` : `FF${WHITE}` },
      }
      cell.border = {
        top: { style: 'thin', color: { argb: `FF${BORDER}` } },
        bottom: { style: 'thin', color: { argb: `FF${BORDER}` } },
        left: { style: 'thin', color: { argb: `FF${BORDER}` } },
        right: { style: 'thin', color: { argb: `FF${BORDER}` } },
      }
    })
    const statut = String(values[4] || '')
    const fill = STATUT_FILL[statut]
    if (fill) {
      const cell = row.getCell(5)
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${fill}` } }
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: `FF${NAVY}` } }
    }
  })

  const logo = await loadLogo()
  if (logo) {
    const imageId = wb.addImage({
      buffer: new Uint8Array(logo.buffer) as unknown as import('exceljs').Buffer,
      extension: logo.extension,
    })
    ws.addImage(imageId, {
      tl: { col: 0.15, row: 0.2 },
      ext: { width: 108, height: 50 },
    })
  }

  ws.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: 5 + rows.length, column: lastCol },
  }
  ws.headerFooter = {
    oddFooter: '&LCOP Space — CMC Souss-Massa&CConfidentiel — usage audit&RPage &P / &N',
  }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const slug = periodeLabel.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_À-ÿ-]/g, '')
  a.href = url
  a.download = `Etat_ateliers_COP_audit_${slug}.xlsx`
  a.click()
  URL.revokeObjectURL(url)

  return { ok: true, count: filtered.length }
}
