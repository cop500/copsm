import * as XLSX from 'xlsx'
import { buildBilanCopWorkbook } from '@/lib/bilanCopExcel'

function sheet(wb: XLSX.WorkBook, name: string, rows: Record<string, unknown>[], widths: number[]) {
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Information: '—' }])
  ws['!cols'] = widths.map((wch) => ({ wch }))
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31))
}

export function buildBilanInsertionWorkbook(params: {
  periodLabel: string
  effectif: number
  inseres: number
  taux: number
  notes?: string
  suggested?: { effectif: number; inseres: number; taux: number; source?: string }
  cop: Parameters<typeof buildBilanCopWorkbook>[0]
}) {
  const copWb = buildBilanCopWorkbook(params.cop)
  const wb = XLSX.utils.book_new()

  sheet(
    wb,
    'Taux insertion',
    [
      {
        Période: params.periodLabel,
        'Effectif de référence': params.effectif,
        'Nombre insérés': params.inseres,
        'Taux d’insertion officiel (%)': params.taux,
        'Saisi par': 'Administrateur COP',
        Notes: params.notes || '',
        'Généré le': new Date().toLocaleString('fr-FR'),
      },
    ],
    [18, 22, 18, 28, 22, 40, 20]
  )

  if (params.suggested) {
    sheet(
      wb,
      'Comparaison COP',
      [
        {
          Source: 'Calcul automatique événements (indicatif)',
          Effectif: params.suggested.effectif,
          Insérés: params.suggested.inseres,
          'Taux (%)': params.suggested.taux,
          Commentaire: params.suggested.source || '',
        },
        {
          Source: 'Valeur officielle admin (ce bilan)',
          Effectif: params.effectif,
          Insérés: params.inseres,
          'Taux (%)': params.taux,
          Commentaire: 'Taux déterminé et adapté par l’administrateur',
        },
      ],
      [40, 12, 12, 12, 50]
    )
  }

  for (const name of copWb.SheetNames) {
    XLSX.utils.book_append_sheet(wb, copWb.Sheets[name], name)
  }
  return wb
}
