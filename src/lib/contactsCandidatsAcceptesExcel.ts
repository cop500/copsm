import * as XLSX from 'xlsx'
import { isCvAcceptedForDownload } from '@/lib/cvTriStatut'
import {
  fetchCandidaturesPourDemande,
  type DossierCandidature,
  type DossierDemande,
} from '@/lib/dossierTraitementExcel'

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

const HEADERS = ['Nom', 'Prénom', 'Téléphone', 'Email', 'Poste', 'Date candidature'] as const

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

  const lastCol = HEADERS.length - 1
  const aoa = [
    ['COP Space — Contacts à appeler (CV acceptés)'],
    [`${demande.entreprise_nom || 'Entreprise'}${demande.reference ? ` — ${demande.reference}` : ''}`],
    [
      `CV acceptés uniquement  ·  ${acceptes.length} candidat${acceptes.length > 1 ? 's' : ''}  ·  ${fmtDate(new Date().toISOString())}`,
    ],
    [...HEADERS],
    ...acceptes.map((c) => [
      c.nom || '',
      c.prenom || '',
      c.telephone || '',
      c.email || '',
      c.poste || '',
      fmtDate(c.date_candidature || c.created_at),
    ]),
  ]

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } },
  ]
  ws['!cols'] = [
    { wch: 22 },
    { wch: 22 },
    { wch: 18 },
    { wch: 32 },
    { wch: 32 },
    { wch: 16 },
  ]
  ws['!autofilter'] = { ref: `A4:${XLSX.utils.encode_col(lastCol)}${4 + acceptes.length}` }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Contacts')
  XLSX.writeFile(
    wb,
    `Contacts_CV_acceptes_${safeFilePart(demande.entreprise_nom || '')}_${new Date().toISOString().split('T')[0]}.xlsx`
  )
  return { ok: true, count: acceptes.length }
}
