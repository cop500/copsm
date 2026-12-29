import { isCvAcceptedForDownload } from '@/lib/cvTriStatut'
import {
  fetchCandidaturesPourDemande,
  type DossierCandidature,
  type DossierDemande,
} from '@/lib/dossierTraitementExcel'

const NAVY = '1B3A5F'
const TEAL = '1AA7A3'
const BANNER = 'E5F6F8'
const WHITE = 'FFFFFF'
const ZEBRA = 'F4FBFC'
const BORDER = 'C5D5DC'

function fmtDate(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function safeFilePart(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'Entreprise'
}

const HEADERS = [
  'Nom',
  'Prénom',
  'Téléphone',
  'Email',
  'Poste',
  'Date candidature',
] as const

export async function downloadContactsCandidatsAcceptesExcel(
  demande: DossierDemande,
  candidatures?: DossierCandidature[]
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const cvs = candidatures ?? (await fetchCandidaturesPourDemande(demande))
  const acceptes = cvs.filter((c) => isCvAcceptedForDownload(c.cv_tri_statut))

  if (acceptes.length === 0) {
    return {
      ok: false,
      error: 'Aucun candidat avec CV accepté sur cette demande.',
    }
  }

  const ExcelJSMod: any = await import('exceljs')
  const ExcelJS = ExcelJSMod.default ?? ExcelJSMod
  const wb = new ExcelJS.Workbook()
  wb.creator = 'COP Space'
  wb.title = `Contacts CV acceptés — ${demande.entreprise_nom || ''}`

  const lastCol = HEADERS.length
  const ws = wb.addWorksheet('Contacts', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  })

  ws.columns = [
    { width: 22 },
    { width: 22 },
    { width: 18 },
    { width: 32 },
    { width: 32 },
    { width: 16 },
  ]

  ws.mergeCells(1, 1, 1, lastCol)
  ws.mergeCells(2, 1, 2, lastCol)
  ws.mergeCells(3, 1, 3, lastCol)

  const title = ws.getCell(1, 1)
  title.value = 'COP Space  ·  Contacts à appeler'
  title.font = { name: 'Calibri', size: 16, bold: true, color: { argb: `FF${WHITE}` } }
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } }
  title.alignment = { vertical: 'middle', horizontal: 'left' }
  ws.getRow(1).height = 28

  const sub = ws.getCell(2, 1)
  sub.value = `${demande.entreprise_nom || 'Entreprise'}${demande.reference ? `  —  ${demande.reference}` : ''}`
  sub.font = { name: 'Calibri', size: 12, color: { argb: `FF${WHITE}` } }
  sub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } }
  ws.getRow(2).height = 20

  const meta = ws.getCell(3, 1)
  meta.value = `CV acceptés uniquement  ·  ${acceptes.length} candidat${acceptes.length > 1 ? 's' : ''}  ·  ${fmtDate(new Date().toISOString())}`
  meta.font = { name: 'Calibri', size: 10, color: { argb: `FF${TEAL}` } }
  meta.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } }
  ws.getRow(3).height = 18

  for (let c = 1; c <= lastCol; c += 1) {
    ws.getCell(1, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } }
    ws.getCell(2, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } }
    ws.getCell(3, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } }
  }

  const headerRow = ws.getRow(4)
  headerRow.height = 22
  HEADERS.forEach((label, i) => {
    const cell = headerRow.getCell(i + 1)
    cell.value = label
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: `FF${NAVY}` } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${BANNER}` } }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = {
      bottom: { style: 'medium', color: { argb: `FF${TEAL}` } },
    }
  })

  acceptes.forEach((c, idx) => {
    const row = ws.getRow(5 + idx)
    const values = [
      c.nom || '',
      c.prenom || '',
      c.telephone || '',
      c.email || '',
      c.poste || '',
      fmtDate(c.date_candidature || c.created_at),
    ]
    const zebra = idx % 2 === 1
    values.forEach((value, i) => {
      const cell = row.getCell(i + 1)
      cell.value = value
      cell.font = { name: 'Calibri', size: 11, color: { argb: `FF${NAVY}` } }
      cell.alignment = { vertical: 'middle', horizontal: i === 2 || i === 3 ? 'left' : 'left' }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: zebra ? `FF${ZEBRA}` : `FF${WHITE}` },
      }
      cell.border = {
        bottom: { style: 'thin', color: { argb: `FF${BORDER}` } },
      }
    })
  })

  ws.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4 + acceptes.length, column: lastCol },
  }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `Contacts_CV_acceptes_${safeFilePart(demande.entreprise_nom || '')}_${new Date().toISOString().split('T')[0]}.xlsx`
  a.click()
  URL.revokeObjectURL(url)

  return { ok: true, count: acceptes.length }
}
