import * as XLSX from 'xlsx'
import { groupDemandesBySecteur } from '@/lib/bilanDemandesSecteur'

const TYPE_ASSISTANCE: Record<string, string> = {
  orientation: 'Orientation',
  strategie: 'Stratégie et recherche d’emploi',
  entretiens: 'Préparation aux entretiens',
  developpement: 'Développement personnel',
  paraformations: 'Activités paraformations',
}

const STATUT: Record<string, string> = {
  en_attente: 'En attente',
  en_cours: 'En cours',
  terminee: 'Terminée',
  refusee: 'Refusée',
  annulee: 'Annulée',
  planifie: 'Planifié',
  termine: 'Terminé',
}

function fmt(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function typeDemande(t?: string | null) {
  if (t === 'cv') return 'Demande CV'
  if (t === 'evenement') return 'Événement'
  return t || ''
}

function typeEvenement(t?: string | null) {
  if (!t) return 'Événement'
  if (t === 'atelier') return 'Atelier'
  return t
}

function voletLabel(v?: string | null) {
  const map: Record<string, string> = {
    information_communication: 'Information / Communication',
    accompagnement_projets: 'Accompagnement projets',
    assistance_carriere: 'Assistance carrière',
    assistance_filiere: 'Assistance filière',
  }
  return map[v || ''] || v || ''
}

function sheet(wb: XLSX.WorkBook, name: string, rows: Record<string, unknown>[], widths: number[]) {
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Information: 'Aucune donnée sur la période' }])
  ws['!cols'] = widths.map((wch) => ({ wch }))
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31))
}

export function buildBilanConseillerWorkbook(data: {
  conseiller: { nomComplet: string; role?: string; email?: string }
  periodLabel: string
  synthese: {
    demandesEntreprises: number
    cvTraites: number
    assistances: number
    assistancesTraitees: number
    evenements: number
    ateliers: number
  }
  demandesEntreprises: any[]
  cvs: any[]
  assistances: any[]
  evenements: any[]
  ateliers: any[]
}) {
  const wb = XLSX.utils.book_new()
  const c = data.conseiller
  const s = data.synthese

  sheet(
    wb,
    'Synthese',
    [
      {
        Conseiller: c.nomComplet,
        Rôle: c.role || '',
        Email: c.email || '',
        Période: data.periodLabel,
        'Demandes entreprises assignées': s.demandesEntreprises,
        'CV traités': s.cvTraites,
        'Demandes d’assistance': s.assistances,
        'Assistances traitées (terminées)': s.assistancesTraitees,
        'Événements organisés': s.evenements,
        Ateliers: s.ateliers,
        'Généré le': new Date().toLocaleString('fr-FR'),
      },
    ],
    [28, 22, 32, 16, 18, 12, 22, 28, 20, 12, 20]
  )

  sheet(
    wb,
    'Demandes entreprises',
    data.demandesEntreprises.map((d) => ({
      Référence: d.reference || '',
      Entreprise: d.entreprise_nom || '',
      Secteur: d.secteur || 'Non renseigné',
      Type: typeDemande(d.type_demande),
      Statut: STATUT[d.statut] || d.statut || '',
      'Date demande': fmt(d.created_at),
      Clôture: fmt(d.date_cloture),
      'Type événement': d.evenement_type || '',
      'Date événement': fmt(d.evenement_date),
    })),
    [16, 32, 22, 16, 14, 14, 14, 22, 16]
  )

  sheet(wb, 'Demandes par secteur', groupDemandesBySecteur(data.demandesEntreprises), [
    28, 12, 14, 20, 12, 20, 12,
  ])

  sheet(
    wb,
    'CV traites',
    data.cvs.map((cv) => ({
      Stagiaire: `${cv.prenom || ''} ${cv.nom || ''}`.trim(),
      Entreprise: cv.entreprise_nom || '',
      Poste: cv.poste || '',
      'Date CV': fmt(cv.created_at),
      'Tri CV':
        cv.cv_tri_statut === 'accepte' ? 'Accepté' : cv.cv_tri_statut === 'refuse' ? 'Refusé' : 'À trier',
      'Statut candidature': cv.statut_candidature || '',
      Résultat: cv.resultat_final || '',
      'CV joint': cv.cv_url ? 'Oui' : 'Non',
    })),
    [24, 28, 24, 12, 12, 18, 16, 10]
  )

  sheet(
    wb,
    'Demandes assistance',
    data.assistances.map((d) => ({
      Nom: d.nom || '',
      Prénom: d.prenom || '',
      Téléphone: d.telephone || '',
      Pôle: d.poles?.nom || (Array.isArray(d.poles) ? d.poles[0]?.nom : '') || '',
      Filière: d.filieres?.nom || (Array.isArray(d.filieres) ? d.filieres[0]?.nom : '') || '',
      Type: TYPE_ASSISTANCE[d.type_assistance] || d.type_assistance || '',
      Statut: STATUT[d.statut] || d.statut || '',
      'Date création': fmt(d.created_at),
      'Dernière mise à jour': fmt(d.updated_at),
    })),
    [16, 16, 14, 22, 22, 32, 14, 14, 18]
  )

  const evenementsRows = [
    ...data.evenements.map((e) => ({
      Nature: typeEvenement(e.type_evenement),
      Titre: e.titre || '',
      Date: fmt(e.date_debut),
      Lieu: e.lieu || '',
      Volet: voletLabel(e.volet),
      Responsable: e.responsable_cop || '',
      Bénéficiaires: e.nombre_beneficiaires ?? '',
      Statut: e.statut || '',
    })),
    ...data.ateliers.map((a) => ({
      Nature: 'Atelier',
      Titre: a.titre || '',
      Date: fmt(a.date_debut),
      Lieu: a.lieu || '',
      Volet: '',
      Responsable: a.animateur_nom || '',
      Bénéficiaires: a.capacite_actuelle ?? '',
      Statut: STATUT[a.statut] || a.statut || '',
    })),
  ]

  sheet(wb, 'Evenements et ateliers', evenementsRows, [14, 50, 12, 22, 28, 24, 14, 14])
  return wb
}
