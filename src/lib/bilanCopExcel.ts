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

const ROLE: Record<string, string> = {
  conseiller_cop: 'Conseiller COP',
  conseillere_carriere: 'Conseillère carrière',
  business_developer: 'Business Developer',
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

function entrepriseNom(v: { entreprise?: { nom?: string } | { nom?: string }[] | null }) {
  const e = v.entreprise
  if (Array.isArray(e)) return e[0]?.nom || ''
  return e?.nom || ''
}

export function buildBilanCopWorkbook(data: {
  periodLabel: string
  synthese: Record<string, number>
  equipe: any[]
  evenements: any[]
  ateliers: any[]
  demandesEntreprises: any[]
  cvs: any[]
  assistances: any[]
  visites: any[]
  conventions: any[]
  missions: any[]
}) {
  const wb = XLSX.utils.book_new()
  const s = data.synthese

  sheet(
    wb,
    'Synthese COP',
    [
      {
        Période: data.periodLabel,
        'Événements': s.evenements,
        Ateliers: s.ateliers,
        Bénéficiaires: s.beneficiaires,
        'Demandes entreprises': s.demandesEntreprises,
        'CV traités': s.cvTraites,
        Assistances: s.assistances,
        'Assistances traitées': s.assistancesTraitees,
        'Visites BD': s.visites,
        Conventions: s.conventions,
        'Missions ambassadeurs': s.missions,
        'Généré le': new Date().toLocaleString('fr-FR'),
      },
    ],
    [18, 14, 12, 14, 20, 12, 14, 20, 12, 14, 22, 20]
  )

  sheet(
    wb,
    'Equipe',
    data.equipe.map((p) => ({
      Personne: p.nomComplet,
      Rôle: ROLE[p.role] || p.role,
      'Demandes entreprises': p.demandesEntreprises,
      'CV traités': p.cvTraites,
      Assistances: p.assistances,
      'Assistances traitées': p.assistancesTraitees,
      Événements: p.evenements,
      Ateliers: p.ateliers,
    })),
    [28, 22, 22, 12, 14, 20, 14, 12]
  )

  sheet(
    wb,
    'Evenements et ateliers',
    [
      ...data.evenements.map((e) => ({
        Nature: e.type_evenement === 'atelier' ? 'Atelier' : e.type_evenement || 'Événement',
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
    ],
    [14, 50, 12, 22, 28, 24, 14, 14]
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
      'Traité par': d.conseiller || '',
      'Date demande': fmt(d.created_at),
      Clôture: fmt(d.date_cloture),
    })),
    [16, 32, 22, 16, 14, 28, 14, 14]
  )

  sheet(wb, 'Demandes par secteur', groupDemandesBySecteur(data.demandesEntreprises), [
    28, 12, 14, 20, 12, 20, 12,
  ])

  sheet(
    wb,
    'CV',
    data.cvs.map((cv) => ({
      Stagiaire: `${cv.prenom || ''} ${cv.nom || ''}`.trim(),
      Entreprise: cv.entreprise_nom || '',
      Poste: cv.poste || '',
      'Date CV': fmt(cv.created_at),
      'Tri CV':
        cv.cv_tri_statut === 'accepte' ? 'Accepté' : cv.cv_tri_statut === 'refuse' ? 'Refusé' : 'À trier',
      'Statut candidature': cv.statut_candidature || '',
      Résultat: cv.resultat_final || '',
    })),
    [24, 28, 24, 12, 12, 18, 16]
  )

  sheet(
    wb,
    'Assistances',
    data.assistances.map((d) => ({
      Nom: d.nom || '',
      Prénom: d.prenom || '',
      Téléphone: d.telephone || '',
      Pôle: d.poles?.nom || (Array.isArray(d.poles) ? d.poles[0]?.nom : '') || '',
      Filière: d.filieres?.nom || (Array.isArray(d.filieres) ? d.filieres[0]?.nom : '') || '',
      Type: TYPE_ASSISTANCE[d.type_assistance] || d.type_assistance || '',
      Statut: STATUT[d.statut] || d.statut || '',
      Conseiller: d.conseiller || '',
      'Date création': fmt(d.created_at),
    })),
    [16, 16, 14, 22, 22, 32, 14, 28, 14]
  )

  sheet(
    wb,
    'Visites BD',
    data.visites.map((v) => ({
      Entreprise: entrepriseNom(v),
      Date: fmt(v.date_visite),
      Heure: v.heure_visite || '',
      Objectif: v.objectif || '',
      Relation: v.etat_relation || '',
      Intérêt: v.statut_relation || '',
      'Besoins détectés': v.besoins_detectes || '',
    })),
    [32, 12, 10, 28, 14, 12, 40]
  )

  sheet(
    wb,
    'Conventions',
    data.conventions.map((c) => ({
      Partenaire: Array.isArray(c.partenaires_entreprises)
        ? c.partenaires_entreprises[0]?.nom || ''
        : c.partenaires_entreprises?.nom || '',
      Type: c.type_convention || '',
      Statut: c.statut || '',
      Signature: fmt(c.date_signature),
      Création: fmt(c.created_at),
    })),
    [32, 18, 22, 14, 14]
  )

  sheet(
    wb,
    'Ambassadeurs',
    data.missions.map((m) => ({
      Intitulé: m.intitule || '',
      Date: fmt(m.date_mission),
      Lieu: m.lieu || '',
      Horaires: [m.heure_debut, m.heure_fin].filter(Boolean).join(' – '),
      'Conseiller responsable': m.conseiller_responsable || '',
    })),
    [40, 12, 24, 16, 28]
  )

  return wb
}
