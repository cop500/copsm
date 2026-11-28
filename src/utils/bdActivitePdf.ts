import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const NAVY: [number, number, number] = [15, 61, 108]

export type BdActivitePdfInput = {
  periodLabel: string
  statutBd: string
  kpis: { label: string; value: string | number }[]
  prochaines: { nom: string; date: string; objectif: string }[]
  actionsRetard: { entreprise: string; tache: string; date: string }[]
  besoins: string[]
  conventions: { nom: string; type: string; statut: string }[]
}

export function generateBdActivitePdf(data: BdActivitePdfInput) {
  const doc = new jsPDF('p', 'mm', 'a4')
  const date = new Date().toLocaleDateString('fr-FR')

  doc.setFillColor(...NAVY)
  doc.rect(0, 0, 210, 28, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Activite Business Developer', 14, 12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(`COP CMC Souss-Massa  ·  ${data.periodLabel}  ·  ${date}`, 14, 20)
  doc.text(data.statutBd, 196, 20, { align: 'right' })

  autoTable(doc, {
    startY: 36,
    head: [['Indicateur', 'Valeur']],
    body: data.kpis.map((k) => [k.label, String(k.value)]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    columnStyles: { 1: { halign: 'right', cellWidth: 28 } },
    margin: { left: 14, right: 14 },
  })

  const afterKpis = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90

  autoTable(doc, {
    startY: afterKpis + 8,
    head: [['Prochaines visites', 'Date', 'Objectif']],
    body:
      data.prochaines.length > 0
        ? data.prochaines.map((v) => [v.nom, v.date, v.objectif])
        : [['Aucune visite planifiee', '', '']],
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  })

  const afterVisites = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140

  autoTable(doc, {
    startY: afterVisites + 8,
    head: [['Actions en retard', 'Entreprise', 'Echeance']],
    body:
      data.actionsRetard.length > 0
        ? data.actionsRetard.map((a) => [a.tache, a.entreprise, a.date])
        : [['Aucune action en retard', '', '']],
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  })

  const afterActions = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 190

  autoTable(doc, {
    startY: afterActions + 8,
    head: [['Besoins detectes']],
    body: (data.besoins.length > 0 ? data.besoins : ['Aucun besoin saisi sur la periode']).map((b) => [b]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  })

  const afterBesoins = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 230

  autoTable(doc, {
    startY: afterBesoins + 8,
    head: [['Conventions recentes', 'Type', 'Statut']],
    body:
      data.conventions.length > 0
        ? data.conventions.map((c) => [c.nom, c.type, c.statut])
        : [['Aucune convention sur la periode', '', '']],
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  })

  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(100)
    doc.text(`Document d'appreciation BD — page ${i}/${pageCount}`, 14, 290)
  }

  return doc
}
