'use client'

import React, { useEffect, useState } from 'react'
import { 
  Archive, ArchiveRestore, Building2, Users, Calendar, 
  ChevronRight, ChevronDown, FileText, Eye, Edit3, 
  Trash2, CheckCircle, AlertTriangle, Clock, XCircle,
  MapPin, Phone, Mail, Briefcase, TrendingUp, Download, FileSpreadsheet, UserCheck,   FilePlus, Printer, Copy, CalendarDays
} from 'lucide-react'
import { DupliquerDemandeModal } from '@/components/DupliquerDemandeModal'
import { DelaiTraitementDemandeBadge } from '@/components/DelaiTraitementDemandeBadge'
import JSZip from 'jszip'
import { downloadDossierTraitementExcel } from '@/lib/dossierTraitementExcel'
import { downloadContactsCandidatsAcceptesExcel } from '@/lib/contactsCandidatsAcceptesExcel'
import { ConvocationJobDayModal } from '@/components/ConvocationJobDayModal'
import { isJobDayDemande, mentionJobDayCarte } from '@/lib/jobDayDemande'
import { useSettings } from '@/hooks/useSettings'
import { FicheSourcingEditor } from '@/components/FicheSourcingEditor'
import {
  fetchFichesResumes,
  ficheStatutLabel,
  type FicheSourcingResume,
} from '@/lib/fichesSourcing'
import {
  getCvTriColor,
  getCvTriLabel,
  isCvAcceptedForDownload,
  getPremierEnvoiBadge,
  hasPremierEnvoi,
  getCandidatureTriShellClass,
  getCandidatureTriBorderClass,
  formatCvTriParLabel,
  type CvTriStatut,
} from '@/lib/cvTriStatut'
import { ENT_BANNER, ENT_MUTED, ENT_NAVY, ENT_TEAL } from '@/lib/espaceEntreprisesTheme'

interface DemandeEntreprise {
  id: string
  entreprise_nom: string
  secteur: string
  entreprise_ville: string
  contact_nom: string
  contact_email: string
  contact_tel: string
  profils: any[]
  evenement_type?: string
  evenement_date?: string
  fichier_url?: string
  type_demande: string
  statut: string
  traite_par?: string | null
  traite_par_nom?: string | null
  created_at: string
  updated_at?: string
  date_cloture?: string | null
  reference?: string
  entreprise_adresse?: string
  entreprise_email?: string
  candidatures_count?: number
  candidatures?: any[]
}

interface Candidature {
  id: string
  entreprise_nom: string
  poste: string
  type_contrat?: string
  date_candidature?: string
  statut_candidature?: string
  cv_url?: string
  nom?: string
  prenom?: string
  email?: string
  telephone?: string
  created_at: string
  demande_entreprise_id?: string
  poste_index?: number
  cv_tri_statut?: string
  cv_tri_par_nom?: string | null
  cv_tri_le?: string | null
  cv_telecharge_le?: string | null
  cv_dernier_envoi_le?: string | null
  cv_nb_envois?: number
  feedback_entreprise?: string
}

interface DemandesFoldersProps {
  demandes: DemandeEntreprise[]
  loading: boolean
  onSelectDemande: (demande: DemandeEntreprise) => void
  onUpdateStatut: (candidatureId: string, newStatut: string, notes?: string) => Promise<{success: boolean}>
  onUpdateCvTriStatut: (
    candidatureId: string,
    statut: CvTriStatut
  ) => Promise<{ success: boolean; error?: string }>
  onMarkCvsTelecharges: (candidatureIds: string[]) => Promise<{ success: boolean; error?: string; marked?: number }>
  onDeleteCandidature: (candidatureId: string) => Promise<{success: boolean}>
  onUpdateTraitePar?: (demandeId: string, userId: string | null) => Promise<{ success: boolean; error?: string }>
  onUpdateProfils?: (demandeId: string, profils: any[]) => Promise<{ success: boolean; error?: string }>
  onUpdateJobDay?: (
    demandeId: string,
    payload: { jobDay: boolean; evenement_date?: string | null }
  ) => Promise<{ success: boolean; error?: string }>
  onDuplicateDemande?: (
    demandeId: string,
    nombreParProfil: number[]
  ) => Promise<{ success: boolean; error?: string; demande?: { id: string; reference?: string } }>
  staffProfiles?: { id: string; nom: string; prenom: string; role?: string }[]
  isAdmin?: boolean
  isCarriere?: boolean
  canDownloadAllCVs?: boolean
  canManageFiche?: boolean
  currentUserId?: string | null
}

function getDernierEnvoiMs(candidatures: Candidature[] | undefined): number | null {
  const times = (candidatures || [])
    .map((c) => c.cv_dernier_envoi_le || c.cv_telecharge_le)
    .filter((iso): iso is string => Boolean(iso))
    .map((iso) => new Date(iso).getTime())
    .filter((t) => !Number.isNaN(t))
  if (times.length === 0) return null
  return Math.max(...times)
}

/**
 * CV à envoyer dans le lot suivant : acceptés après le dernier envoi à l'entreprise,
 * avec fichier, et pas encore inclus dans un ZIP d'envoi.
 */
function isNouveauCv(c: Candidature, dernierEnvoiMs: number | null) {
  if (!c.cv_url) return false
  if (hasPremierEnvoi(c.cv_telecharge_le)) return false
  if (c.cv_tri_statut !== 'accepte') return false
  if (dernierEnvoiMs == null) return false
  if (!c.cv_tri_le) return true
  const triLe = new Date(c.cv_tri_le).getTime()
  if (Number.isNaN(triLe)) return true
  return triLe > dernierEnvoiMs
}

export const DemandesFolders: React.FC<DemandesFoldersProps> = ({
  demandes,
  loading,
  onSelectDemande,
  onUpdateStatut,
  onUpdateCvTriStatut,
  onMarkCvsTelecharges,
  onDeleteCandidature,
  onUpdateTraitePar,
  onUpdateProfils,
  onUpdateJobDay,
  onDuplicateDemande,
  staffProfiles = [],
  isAdmin = false,
  isCarriere = false,
  canDownloadAllCVs = false,
  canManageFiche = false,
  currentUserId = null
}) => {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set())
  const [expandedPostes, setExpandedPostes] = useState<Set<string>>(new Set())
  const [selectedCandidature, setSelectedCandidature] = useState<Candidature | null>(null)
  const [showCandidatureDetail, setShowCandidatureDetail] = useState(false)
  const [candidatureNotes, setCandidatureNotes] = useState('')
  const [downloadingCVs, setDownloadingCVs] = useState<string | null>(null)
  const [exportingDossierId, setExportingDossierId] = useState<string | null>(null)
  const [exportingContactsId, setExportingContactsId] = useState<string | null>(null)
  const canExportTraitement = isAdmin || isCarriere
  const canConvoquerDemande = (demande: DemandeEntreprise) =>
    isAdmin || Boolean(currentUserId && demande.traite_par === currentUserId)
  const [updatingCvTriId, setUpdatingCvTriId] = useState<string | null>(null)
  const [assigningDemandeId, setAssigningDemandeId] = useState<string | null>(null)
  const [ficheDemande, setFicheDemande] = useState<DemandeEntreprise | null>(null)
  const [fichesResumes, setFichesResumes] = useState<Record<string, FicheSourcingResume>>({})
  const [savingProfilKey, setSavingProfilKey] = useState<string | null>(null)
  const [duplicateDemande, setDuplicateDemande] = useState<DemandeEntreprise | null>(null)
  const [convocationDemande, setConvocationDemande] = useState<DemandeEntreprise | null>(null)
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null)
  const { poles, filieres } = useSettings()
  const showFicheList = canManageFiche || isAdmin || canDownloadAllCVs
  const canAccessFiche = (demande: DemandeEntreprise) => {
    if (isAdmin) return true
    if (!showFicheList) return false
    return Boolean(currentUserId && demande.traite_par === currentUserId)
  }

  const reloadFiches = async () => {
    const { data } = await fetchFichesResumes()
    const map: Record<string, FicheSourcingResume> = {}
    data.forEach((f) => {
      map[f.demande_id] = f
    })
    setFichesResumes(map)
  }

  useEffect(() => {
    if (!showFicheList) return
    void reloadFiches()
  }, [showFicheList])

  const toggleFolder = (demandeId: string) => {
    const newExpanded = new Set(expandedFolders)
    if (newExpanded.has(demandeId)) {
      newExpanded.delete(demandeId)
    } else {
      newExpanded.add(demandeId)
    }
    setExpandedFolders(newExpanded)
  }

  const togglePoste = (demandeId: string, posteIndex: number) => {
    const key = `${demandeId}-${posteIndex}`
    const newExpanded = new Set(expandedPostes)
    if (newExpanded.has(key)) {
      newExpanded.delete(key)
    } else {
      newExpanded.add(key)
    }
    setExpandedPostes(newExpanded)
  }

  // Grouper les candidatures par poste
  const groupCandidaturesByPoste = (demande: DemandeEntreprise) => {
    if (!demande.candidatures || demande.candidatures.length === 0) {
      return {}
    }

    const grouped: { [key: string]: Candidature[] } = {}
    
    demande.candidatures.forEach((candidature) => {
      // Utiliser poste_index si disponible et valide, sinon utiliser le nom du poste
      let key: string
      if (candidature.poste_index !== null && candidature.poste_index !== undefined && candidature.poste_index >= 0) {
        key = `poste_${candidature.poste_index}`
      } else {
        // Utiliser le nom du poste comme clé (nettoyer pour éviter les problèmes)
        const posteName = candidature.poste || 'autre'
        key = `poste_${posteName.replace(/[^a-zA-Z0-9]/g, '_')}`
      }
      
      if (!grouped[key]) {
        grouped[key] = []
      }
      grouped[key].push(candidature)
    })

    return grouped
  }

  // Obtenir le nom du poste depuis les profils
  const getPosteName = (demande: DemandeEntreprise, posteIndex: number | null | undefined): string => {
    if (posteIndex !== null && posteIndex !== undefined && demande.profils && Array.isArray(demande.profils)) {
      const profil = demande.profils[posteIndex]
      if (profil && profil.poste_intitule) {
        return profil.poste_intitule
      }
    }
    return 'Poste non spécifié'
  }

  const getNbProfilsDemandes = (
    demande: DemandeEntreprise,
    posteIndex: number | null | undefined,
    posteName?: string
  ): number | null => {
    if (!demande.profils || !Array.isArray(demande.profils)) return null

    if (posteIndex !== null && posteIndex !== undefined && posteIndex >= 0) {
      const profil = demande.profils[posteIndex]
      if (profil?.nb_profils != null) return Number(profil.nb_profils)
    }

    if (posteName) {
      const profil = demande.profils.find((p) => p.poste_intitule === posteName)
      if (profil?.nb_profils != null) return Number(profil.nb_profils)
    }

    return null
  }

  const getStatutColor = (statut: string) => {
    switch (statut) {
      case 'en_attente': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'en_cours': return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'termine':
      case 'terminee': return 'bg-green-100 text-green-800 border-green-200'
      case 'refusee':
      case 'annule':
      case 'annulee': return 'bg-red-100 text-red-800 border-red-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatutLabel = (statut: string) => {
    switch (statut) {
      case 'en_attente': return 'En attente'
      case 'en_cours': return 'En cours'
      case 'termine':
      case 'terminee': return 'Terminée'
      case 'refusee': return 'Refusée'
      case 'annule':
      case 'annulee': return 'Annulée'
      default: return statut
    }
  }

  const getCandidatureStatutColor = (statut: string) => {
    switch (statut) {
      case 'envoye': return 'bg-blue-100 text-blue-800'
      case 'en_etude': return 'bg-yellow-100 text-yellow-800'
      case 'invite_entretien': return 'bg-purple-100 text-purple-800'
      case 'entretien_programme': return 'bg-indigo-100 text-indigo-800'
      case 'entretien_realise': return 'bg-orange-100 text-orange-800'
      case 'acceptee': return 'bg-green-100 text-green-800'
      case 'refusee': return 'bg-red-100 text-red-800'
      case 'en_attente': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getCandidatureStatutLabel = (statut: string) => {
    switch (statut) {
      case 'envoye': return 'Envoyé'
      case 'en_etude': return 'En étude'
      case 'invite_entretien': return 'Invité entretien'
      case 'entretien_programme': return 'Entretien programmé'
      case 'entretien_realise': return 'Entretien réalisé'
      case 'acceptee': return 'Accepté'
      case 'refusee': return 'Refusé'
      case 'en_attente': return 'En attente'
      default: return statut
    }
  }

  const handleViewCandidature = (candidature: Candidature) => {
    setSelectedCandidature(candidature)
    setCandidatureNotes(candidature.feedback_entreprise || '')
    setShowCandidatureDetail(true)
  }

  const handleUpdateStatut = async (candidatureId: string, newStatut: string) => {
    const result = await onUpdateStatut(candidatureId, newStatut, candidatureNotes)
    if (result.success) {
      setShowCandidatureDetail(false)
      setSelectedCandidature(null)
    }
  }

  const handleCvTriStatut = async (candidatureId: string, statut: CvTriStatut) => {
    setUpdatingCvTriId(candidatureId)
    try {
      const result = await onUpdateCvTriStatut(candidatureId, statut)
      if (!result.success) {
        alert(result.error || 'Impossible de mettre à jour le tri CV.')
      } else if (selectedCandidature?.id === candidatureId) {
        setSelectedCandidature((prev) => (prev ? { ...prev, cv_tri_statut: statut } : prev))
      }
    } finally {
      setUpdatingCvTriId(null)
    }
  }

  const handleDeleteCandidature = async (candidatureId: string) => {
    if (confirm('Êtes-vous sûr de vouloir supprimer cette candidature ?')) {
      const result = await onDeleteCandidature(candidatureId)
      if (result.success) {
        setShowCandidatureDetail(false)
        setSelectedCandidature(null)
      }
    }
  }

  // Télécharger une sélection de CV dans un ZIP (toute la demande, un poste, ou CV acceptés)
  const downloadCVsAsZip = async (
    demande: DemandeEntreprise,
    candidatures: Candidature[],
    downloadKey: string,
    options?: {
      zipLabel?: string
      variant?: 'tous' | 'acceptes' | 'nouveaux' | 'acceptes-nouveaux'
    }
  ) => {
    const variant = options?.variant ?? 'tous'
    const zipLabel = options?.zipLabel
    const dernierEnvoiMs = getDernierEnvoiMs(demande.candidatures)
    const candidaturesWithCV = candidatures.filter((c) => {
      if (!c.cv_url) return false
      if (variant === 'nouveaux' || variant === 'acceptes-nouveaux') {
        return isNouveauCv(c, dernierEnvoiMs)
      }
      if (variant === 'acceptes') return isCvAcceptedForDownload(c.cv_tri_statut)
      return true
    })

    if (candidaturesWithCV.length === 0) {
      if (variant === 'nouveaux' || variant === 'acceptes-nouveaux') {
        alert(
          zipLabel
            ? `Aucun nouveau CV à télécharger pour le poste « ${zipLabel} ». Tous les CV de ce poste ont déjà été envoyés.`
            : 'Aucun nouveau CV à télécharger. Aucun CV n’a été accepté depuis le dernier envoi à l’entreprise.'
        )
      } else if (variant === 'acceptes') {
        alert(
          zipLabel
            ? `Aucun CV accepté à télécharger pour le poste « ${zipLabel} ». Utilisez le bouton « CV accepté » sur chaque candidature.`
            : 'Aucun CV accepté à télécharger. Utilisez le bouton « CV accepté » sur chaque candidature.'
        )
      } else {
        alert(
          zipLabel
            ? `Aucun CV disponible à télécharger pour le poste « ${zipLabel} ».`
            : 'Aucun CV disponible à télécharger pour cette demande.'
        )
      }
      return
    }

    setDownloadingCVs(downloadKey)

    try {
      const zip = new JSZip()
      let downloadedCount = 0
      let failedCount = 0
      const successfullyDownloadedIds: string[] = []

      await Promise.all(
        candidaturesWithCV.map(async (candidature) => {
          try {
            if (!candidature.cv_url) return

            const response = await fetch(candidature.cv_url)
            if (!response.ok) {
              throw new Error(`Erreur HTTP: ${response.status}`)
            }

            const blob = await response.blob()

            const urlParts = candidature.cv_url.split('.')
            const extension = urlParts[urlParts.length - 1].split('?')[0] || 'pdf'

            const nomCandidat = `${candidature.nom || 'Nom'}_${candidature.prenom || 'Prenom'}`.replace(/[^a-zA-Z0-9_-]/g, '_')
            const poste = candidature.poste ? candidature.poste.replace(/[^a-zA-Z0-9_-]/g, '_') : 'Poste'
            const fileName = `${nomCandidat}_${poste}.${extension}`

            zip.file(fileName, blob)
            downloadedCount++
            successfullyDownloadedIds.push(candidature.id)
          } catch (error) {
            console.error(`Erreur lors du téléchargement du CV de ${candidature.nom} ${candidature.prenom}:`, error)
            failedCount++
          }
        })
      )

      if (downloadedCount === 0) {
        alert('Aucun CV n\'a pu être téléchargé.')
        setDownloadingCVs(null)
        return
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' })

      const url = window.URL.createObjectURL(zipBlob)
      const a = document.createElement('a')
      a.href = url
      const entrepriseName = demande.entreprise_nom.replace(/[^a-zA-Z0-9_-]/g, '_')
      const posteSuffix = zipLabel ? `_${zipLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}` : ''
      const zipPrefix =
        variant === 'acceptes-nouveaux'
          ? 'CV_acceptes_nouveaux_'
          : variant === 'nouveaux'
            ? 'CV_nouveaux_'
            : variant === 'acceptes'
              ? 'CV_acceptes_'
              : 'CV_'
      a.download = `${zipPrefix}${entrepriseName}${posteSuffix}_${new Date().toISOString().split('T')[0]}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)

      if (successfullyDownloadedIds.length > 0) {
        const markResult = await onMarkCvsTelecharges(successfullyDownloadedIds)
        if (!markResult.success) {
          alert(
            markResult.error ||
              'Les CV ont été téléchargés mais la date d\'envoi n\'a pas pu être enregistrée. Contactez l\'administrateur ou réessayez.'
          )
        }
      }

      if (failedCount > 0) {
        alert(`${downloadedCount} CV téléchargé(s) avec succès. ${failedCount} CV n'ont pas pu être téléchargés.`)
      } else if (variant === 'nouveaux' || variant === 'acceptes-nouveaux') {
        alert(`${downloadedCount} nouveau(x) CV téléchargé(s) avec succès dans le fichier ZIP.`)
      } else {
        alert(`${downloadedCount} CV téléchargé(s) avec succès dans le fichier ZIP.`)
      }
    } catch (error) {
      console.error('Erreur lors de la création du ZIP:', error)
      alert('Erreur lors de la création du fichier ZIP. Veuillez réessayer.')
    } finally {
      setDownloadingCVs(null)
    }
  }

  const handleDownloadAllCVs = async (demande: DemandeEntreprise) => {
    if (!demande.candidatures || demande.candidatures.length === 0) {
      alert('Aucune candidature avec CV disponible pour cette demande.')
      return
    }

    await downloadCVsAsZip(demande, demande.candidatures, demande.id)
  }

  const handleDownloadAcceptedCVs = async (demande: DemandeEntreprise) => {
    if (!demande.candidatures || demande.candidatures.length === 0) {
      alert('Aucune candidature disponible pour cette demande.')
      return
    }

    await downloadCVsAsZip(demande, demande.candidatures, `${demande.id}-acceptes`, {
      variant: 'acceptes',
    })
  }

  const handleDownloadNewCVs = async (demande: DemandeEntreprise) => {
    if (!demande.candidatures || demande.candidatures.length === 0) {
      alert('Aucune candidature avec CV disponible pour cette demande.')
      return
    }

    await downloadCVsAsZip(demande, demande.candidatures, `${demande.id}-nouveaux`, {
      variant: 'nouveaux',
    })
  }

  const handleDownloadPosteCVs = async (
    demande: DemandeEntreprise,
    candidatures: Candidature[],
    posteName: string,
    posteKey: string
  ) => {
    await downloadCVsAsZip(demande, candidatures, `${demande.id}-${posteKey}`, { zipLabel: posteName })
  }

  const handleDownloadPosteAcceptedCVs = async (
    demande: DemandeEntreprise,
    candidatures: Candidature[],
    posteName: string,
    posteKey: string
  ) => {
    await downloadCVsAsZip(demande, candidatures, `${demande.id}-${posteKey}-acceptes`, {
      zipLabel: posteName,
      variant: 'acceptes',
    })
  }

  const handleDownloadPosteNewCVs = async (
    demande: DemandeEntreprise,
    candidatures: Candidature[],
    posteName: string,
    posteKey: string
  ) => {
    await downloadCVsAsZip(demande, candidatures, `${demande.id}-${posteKey}-nouveaux`, {
      zipLabel: posteName,
      variant: 'nouveaux',
    })
  }

  const handleAssignSuivi = async (demandeId: string, userId: string) => {
    if (!onUpdateTraitePar) return
    setAssigningDemandeId(demandeId)
    const result = await onUpdateTraitePar(demandeId, userId || null)
    if (!result.success) {
      alert(result.error || "Impossible de modifier le suivi du dossier.")
    }
    setAssigningDemandeId(null)
  }

  const handleUpdateProfilPoleFiliere = async (
    demande: DemandeEntreprise,
    index: number,
    poleId: string,
    filiereId: string
  ) => {
    if (!onUpdateProfils) return
    const key = `${demande.id}-${index}`
    const pole = poles.find((p) => p.id === poleId)
    const filiere = filieres.find((f) => f.id === filiereId)
    const profils = (demande.profils || []).map((profil, i) =>
      i === index
        ? {
            ...profil,
            pole_id: poleId,
            filiere_id: filiereId,
            filiere: filiere?.nom || '',
            pole_nom: pole?.nom || '',
          }
        : profil
    )
    setSavingProfilKey(key)
    const result = await onUpdateProfils(demande.id, profils)
    if (!result.success) {
      alert(result.error || "Impossible d'enregistrer le pôle / la filière.")
    }
    setSavingProfilKey(null)
  }

  const handleExportDossier = async (demande: DemandeEntreprise) => {
    setExportingDossierId(demande.id)
    try {
      await downloadDossierTraitementExcel(demande, demande.candidatures || [])
    } catch (error) {
      console.error('Erreur export dossier traitement:', error)
      alert("Impossible de générer le dossier Excel. Veuillez réessayer.")
    } finally {
      setExportingDossierId(null)
    }
  }

  const handleToggleJobDay = async (demande: DemandeEntreprise) => {
    if (!onUpdateJobDay) return
    if (isJobDayDemande(demande)) {
      if (!confirm('Retirer le statut Job Day de cette demande ?')) return
      const result = await onUpdateJobDay(demande.id, { jobDay: false })
      if (!result.success) alert(result.error || 'Impossible de modifier le statut Job Day.')
      return
    }
    const current = (demande.evenement_date || '').slice(0, 10)
    const result = await onUpdateJobDay(demande.id, {
      jobDay: true,
      evenement_date: current || new Date().toISOString().slice(0, 10),
    })
    if (!result.success) alert(result.error || 'Impossible de désigner cette demande comme Job Day.')
  }

  const handleExportContactsAcceptes = async (demande: DemandeEntreprise) => {
    setExportingContactsId(demande.id)
    try {
      const result = await downloadContactsCandidatsAcceptesExcel(
        demande,
        demande.candidatures || []
      )
      if (!result.ok) {
        alert(result.error)
      }
    } catch (error) {
      console.error('Erreur export contacts CV acceptés:', error)
      alert('Impossible de générer le fichier de contacts. Veuillez réessayer.')
    } finally {
      setExportingContactsId(null)
    }
  }

  const ficheBadgeClass = (statut?: string) => {
    switch (statut) {
      case 'validee':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200'
      case 'soumise':
        return 'bg-orange-50 text-orange-800 border-orange-200'
      case 'a_revoir':
        return 'bg-red-50 text-red-800 border-red-200'
      case 'brouillon':
        return 'bg-slate-50 text-slate-700 border-slate-200'
      default:
        return 'bg-gray-50 text-gray-600 border-gray-200'
    }
  }

  const renderCandidatureCard = (candidature: Candidature) => {
    const cvTri = candidature.cv_tri_statut || 'en_attente'
    const isUpdatingTri = updatingCvTriId === candidature.id
    const premierEnvoiBadge = getPremierEnvoiBadge(candidature.cv_telecharge_le)
    const triParLabel = formatCvTriParLabel(candidature.cv_tri_par_nom, candidature.cv_tri_le)

    return (
    <div className={`overflow-hidden rounded-xl min-w-0 ${getCandidatureTriShellClass(cvTri)}`}>
      <div className="flex items-stretch min-w-0">
        <div
          className="w-1.5 sm:w-[72px] shrink-0 flex items-center justify-center"
          style={{ backgroundColor: ENT_BANNER }}
          title={getCvTriLabel(cvTri)}
        >
          <span className="hidden sm:flex">
          {cvTri === 'accepte' ? (
            <CheckCircle className="h-7 w-7 text-emerald-600" />
          ) : cvTri === 'refuse' ? (
            <XCircle className="h-7 w-7 text-red-600" />
          ) : (
            <Users className="h-7 w-7" style={{ color: ENT_TEAL }} />
          )}
          </span>
        </div>
        <div className="min-w-0 flex-1 px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-start gap-2 mb-2">
            <div className="min-w-0 flex-1">
              <h5 className="text-base font-semibold leading-snug break-words" style={{ color: ENT_NAVY }}>
                {candidature.nom} {candidature.prenom}
              </h5>
              <p className="text-sm break-all" style={{ color: ENT_MUTED }}>
                {candidature.email}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getCandidatureStatutColor(candidature.statut_candidature || 'envoye')}`}>
                {getCandidatureStatutLabel(candidature.statut_candidature || 'envoye')}
              </span>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getCvTriColor(cvTri)}`}>
                {getCvTriLabel(cvTri)}
              </span>
              {premierEnvoiBadge && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}
                  title={premierEnvoiBadge.title}
                >
                  <Download className="w-3 h-3" style={{ color: ENT_TEAL }} />
                  {premierEnvoiBadge.label}
                </span>
              )}
            </div>
          </div>

          {(cvTri === 'accepte' || cvTri === 'refuse' || triParLabel) && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs mb-2" style={{ color: ENT_MUTED }}>
              {cvTri === 'accepte' && (
                <span className="font-semibold text-emerald-800">Tri : CV retenu pour envoi entreprise</span>
              )}
              {cvTri === 'refuse' && (
                <span className="font-semibold text-red-800">Tri : CV écarté</span>
              )}
              {triParLabel && (
                <span className="italic">{triParLabel}</span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm mb-3">
            {candidature.poste && (
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wide" style={{ color: ENT_TEAL }}>Poste</span>
                <span className="font-medium" style={{ color: ENT_NAVY }}>{candidature.poste}</span>
              </div>
            )}
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wide" style={{ color: ENT_TEAL }}>Reçue le</span>
              <span className="font-medium" style={{ color: ENT_NAVY }}>{new Date(candidature.created_at).toLocaleDateString('fr-FR')}</span>
            </div>
            {candidature.telephone && (
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wide" style={{ color: ENT_TEAL }}>Téléphone</span>
                <span className="font-medium" style={{ color: ENT_NAVY }}>{candidature.telephone}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isUpdatingTri}
              onClick={() => handleCvTriStatut(candidature.id, 'accepte')}
            className={`inline-flex min-h-10 items-center gap-1 px-3 py-2 rounded-full text-xs font-semibold transition-colors ${
              cvTri === 'accepte'
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
            } disabled:opacity-50`}
            >
              <CheckCircle className="w-3.5 h-3.5" />
              CV accepté
            </button>
            <button
              type="button"
              disabled={isUpdatingTri}
              onClick={() => handleCvTriStatut(candidature.id, 'refuse')}
            className={`inline-flex min-h-10 items-center gap-1 px-3 py-2 rounded-full text-xs font-semibold transition-colors ${
              cvTri === 'refuse'
                ? 'bg-red-600 text-white'
                : 'bg-red-50 text-red-800 border border-red-200 hover:bg-red-100'
            } disabled:opacity-50`}
            >
              <XCircle className="w-3.5 h-3.5" />
              CV refusé
            </button>
            {cvTri !== 'en_attente' && (
              <button
                type="button"
                disabled={isUpdatingTri}
                onClick={() => handleCvTriStatut(candidature.id, 'en_attente')}
                className="px-2 py-1.5 text-xs underline disabled:opacity-50"
                style={{ color: ENT_MUTED }}
              >
                Réinitialiser
              </button>
            )}
            <div className="flex items-center gap-1 w-full sm:w-auto sm:ml-auto">
              {candidature.cv_url ? (
                <a
                  href={candidature.cv_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-4 py-2 min-h-10 rounded-full text-xs font-semibold"
                  style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}
                  title="Visualiser le CV"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Eye className="w-3.5 h-3.5" style={{ color: ENT_TEAL }} />
                  Voir le CV
                </a>
              ) : (
                <span
                  className="inline-flex items-center px-3 py-2 min-h-10 rounded-full text-xs text-gray-400"
                  title="Aucun CV joint"
                >
                  Pas de CV
                </span>
              )}
              <button
                onClick={() => handleViewCandidature(candidature)}
                className="px-4 py-2 min-h-10 rounded-full text-xs font-semibold text-white"
                style={{ backgroundColor: ENT_TEAL }}
                title="Voir détails"
              >
                Détails
              </button>
              <button
                onClick={() => handleDeleteCandidature(candidature.id)}
                className="p-2 text-red-600 hover:bg-red-50 rounded-full"
                title="Supprimer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    )
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#1AA7A3] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Chargement des demandes...</p>
        </div>
      </div>
    )
  }

  if (demandes.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12">
        <div className="text-center">
          <Archive className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Aucune demande d'entreprise
          </h3>
          <p className="text-gray-600">
            Les demandes d'entreprises apparaîtront ici une fois qu'elles seront soumises.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 min-w-0 overflow-x-hidden">
      {duplicateMessage && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {duplicateMessage}
        </div>
      )}
      {/* Liste des dossiers de demandes */}
      {demandes.map((demande) => {
        const isExpanded = expandedFolders.has(demande.id)
        const candidaturesCount = demande.candidatures_count || 0
        const dernierEnvoiMs = getDernierEnvoiMs(demande.candidatures)
        const aDejaUnPremierEnvoi = dernierEnvoiMs != null
        const nouveauxCvCount = (demande.candidatures || []).filter((c) =>
          isNouveauCv(c, dernierEnvoiMs)
        ).length
        
        return (
          <div key={demande.id} className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: '#C5D4DA' }}>
            {/* Header du dossier */}
            <div 
              className="cursor-pointer transition-colors"
              onClick={() => toggleFolder(demande.id)}
            >
              <div className="flex items-stretch">
                <div
                  className="hidden sm:flex w-[88px] shrink-0 items-center justify-center"
                  style={{ backgroundColor: ENT_BANNER }}
                >
                  {isExpanded ? (
                    <ArchiveRestore className="w-6 h-6" style={{ color: ENT_TEAL }} />
                  ) : (
                    <Archive className="w-6 h-6" style={{ color: ENT_TEAL }} />
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-3 sm:flex-row sm:items-start sm:justify-between sm:p-5 min-w-0">
                <div className="flex items-center space-x-4 min-w-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] mb-1" style={{ color: ENT_TEAL }}>
                      Demande entreprise
                    </p>
                    <div className="flex items-center flex-wrap gap-2 mb-2">
                      <h3 className="text-base sm:text-lg font-semibold break-words" style={{ color: ENT_NAVY }}>
                        {demande.entreprise_nom}
                      </h3>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatutColor(demande.statut)}`}>
                        {getStatutLabel(demande.statut)}
                      </span>
                      {isJobDayDemande(demande) && (
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold text-white max-w-full"
                          style={{ backgroundColor: ENT_TEAL }}
                          title={mentionJobDayCarte(demande.evenement_date)}
                        >
                          <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                          <span className="break-words">{mentionJobDayCarte(demande.evenement_date)}</span>
                        </span>
                      )}
                      {isAdmin && isJobDayDemande(demande) && onUpdateJobDay && (
                        <label
                          className="inline-flex items-center gap-1.5 text-xs"
                          style={{ color: ENT_NAVY }}
                          title="Date exacte du Job Day"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="font-medium whitespace-nowrap">Date</span>
                          <input
                            type="date"
                            value={(demande.evenement_date || '').slice(0, 10)}
                            onChange={(e) => {
                              void onUpdateJobDay(demande.id, {
                                jobDay: true,
                                evenement_date: e.target.value || null,
                              })
                            }}
                            className="rounded-lg border border-gray-300 px-2 py-1 text-xs bg-white"
                          />
                        </label>
                      )}
                      <DelaiTraitementDemandeBadge demande={demande} />
                      {canAccessFiche(demande) && (
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${ficheBadgeClass(fichesResumes[demande.id]?.statut)}`}>
                          Fiche : {ficheStatutLabel(fichesResumes[demande.id]?.statut)}
                        </span>
                      )}
                      {isAdmin && onUpdateTraitePar ? (
                        <label
                          className="inline-flex items-center gap-1.5"
                          title="Changer la personne qui suit ce dossier"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <UserCheck className="w-3.5 h-3.5 text-indigo-700" />
                          <select
                            value={demande.traite_par || ''}
                            disabled={assigningDemandeId === demande.id}
                            onChange={(e) => {
                              e.stopPropagation()
                              void handleAssignSuivi(demande.id, e.target.value)
                            }}
                            className="text-xs font-medium bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-full px-2 py-1 max-w-[220px] focus:outline-none focus:ring-2 focus:ring-indigo-300"
                          >
                            <option value="">Non assignée</option>
                            {staffProfiles.map((profile) => (
                              <option key={profile.id} value={profile.id}>
                                {`${profile.prenom || ''} ${profile.nom || ''}`.trim()}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : demande.traite_par_nom ? (
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-800 border border-indigo-200"
                          title="Personne en charge du suivi de cette demande"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Assignée à : {demande.traite_par_nom}
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200"
                          title="Aucun conseiller n'a encore pris en charge cette demande"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Demande non assignée
                        </span>
                      )}
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
                      <div className="flex items-center space-x-1">
                        <MapPin className="w-4 h-4" />
                        <span>{demande.entreprise_ville}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Briefcase className="w-4 h-4" />
                        <span>{demande.secteur}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Users className="w-4 h-4" />
                        <span>{candidaturesCount} candidature{candidaturesCount > 1 ? 's' : ''}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Calendar className="w-4 h-4" />
                        <span>{new Date(demande.created_at).toLocaleDateString('fr-FR')}</span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="flex flex-wrap items-center gap-1 sm:gap-2 shrink-0">
                  {isAdmin && onDuplicateDemande && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setDuplicateDemande(demande)
                      }}
                      className="p-2 text-gray-400 hover:text-blue-700 transition-colors"
                      title="Dupliquer la demande (nouvelle référence)"
                    >
                      <Copy className="w-5 h-5" />
                    </button>
                  )}
                  {canExportTraitement && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleExportDossier(demande)
                      }}
                      disabled={exportingDossierId === demande.id}
                      className={`p-2 text-gray-400 hover:text-emerald-600 transition-colors ${
                        exportingDossierId === demande.id ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                      title="Télécharger le dossier de traitement (Excel)"
                    >
                      {exportingDossierId === demande.id ? (
                        <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FileSpreadsheet className="w-5 h-5" />
                      )}
                    </button>
                  )}
                  {isAdmin && onUpdateJobDay && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleToggleJobDay(demande)
                      }}
                      className={`p-2 transition-colors ${
                        isJobDayDemande(demande)
                          ? 'text-[#1AA7A3] hover:text-[#168f8c]'
                          : 'text-gray-400 hover:text-[#1AA7A3]'
                      }`}
                      title={
                        isJobDayDemande(demande)
                          ? 'Retirer le statut Job Day'
                          : 'Désigner cette demande comme Job Day'
                      }
                    >
                      <CalendarDays className="w-5 h-5" />
                    </button>
                  )}
                  {canConvoquerDemande(demande) && isJobDayDemande(demande) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setConvocationDemande(demande)
                      }}
                      className="p-2 text-gray-400 hover:text-[#1AA7A3] transition-colors"
                      title="Convoquer par e-mail les candidats dont le CV est accepté"
                    >
                      <Mail className="w-5 h-5" />
                    </button>
                  )}
                  {canExportTraitement && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleExportContactsAcceptes(demande)
                      }}
                      disabled={exportingContactsId === demande.id}
                      className={`p-2 text-gray-400 hover:text-[#1AA7A3] transition-colors ${
                        exportingContactsId === demande.id ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                      title="Télécharger nom, téléphone et e-mail des CV acceptés"
                    >
                      {exportingContactsId === demande.id ? (
                        <div className="w-5 h-5 border-2 border-[#1AA7A3] border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Phone className="w-5 h-5" />
                      )}
                    </button>
                  )}
                  {canAccessFiche(demande) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setFicheDemande(demande)
                      }}
                      className="p-2 text-gray-400 hover:text-[#0f3d6c] transition-colors"
                      title={
                        isAdmin
                          ? 'Fiche sourcing : saisir, modifier, valider ou imprimer'
                          : 'Fiche sourcing de votre dossier : saisir et imprimer si validée'
                      }
                    >
                      <Printer className="w-5 h-5" />
                    </button>
                  )}
                  {canDownloadAllCVs && nouveauxCvCount > 0 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleDownloadNewCVs(demande)
                      }}
                      disabled={downloadingCVs === `${demande.id}-nouveaux`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-colors ${
                        downloadingCVs === `${demande.id}-nouveaux` ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                      title="Télécharger les CV acceptés après le dernier envoi, pas encore envoyés à l'entreprise"
                    >
                      {downloadingCVs === `${demande.id}-nouveaux` ? (
                        <div className="w-4 h-4 border-2 border-orange-600 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FilePlus className="w-4 h-4" />
                      )}
                      Nouveaux CV ({nouveauxCvCount})
                    </button>
                  )}
                  {canDownloadAllCVs &&
                    !aDejaUnPremierEnvoi &&
                    demande.candidatures &&
                    demande.candidatures.some((c) => c.cv_url) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDownloadAllCVs(demande)
                      }}
                      disabled={downloadingCVs === demande.id}
                      className={`p-2 text-gray-400 hover:text-green-600 transition-colors ${
                        downloadingCVs === demande.id ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                      title="Télécharger tous les CV (ZIP)"
                    >
                      {downloadingCVs === demande.id ? (
                        <div className="w-5 h-5 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <Download className="w-5 h-5" />
                      )}
                    </button>
                  )}
                  {canDownloadAllCVs &&
                    demande.candidatures &&
                    demande.candidatures.some(
                      (c) => c.cv_url && isCvAcceptedForDownload(c.cv_tri_statut)
                    ) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDownloadAcceptedCVs(demande)
                        }}
                        disabled={downloadingCVs === `${demande.id}-acceptes`}
                        className={`p-2 text-gray-400 hover:text-emerald-600 transition-colors ${
                          downloadingCVs === `${demande.id}-acceptes`
                            ? 'opacity-50 cursor-not-allowed'
                            : ''
                        }`}
                        title="Télécharger les CV acceptés (ZIP)"
                      >
                        {downloadingCVs === `${demande.id}-acceptes` ? (
                          <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                          <CheckCircle className="w-5 h-5" />
                        )}
                      </button>
                    )}
                  
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectDemande(demande)
                    }}
                    className="p-2 text-gray-400 hover:text-[#1AA7A3] transition-colors"
                    title="Voir détails de la demande"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  
                  {isExpanded ? (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-gray-400" />
                  )}
                </div>
                </div>
              </div>
            </div>

            {/* Contenu du dossier (candidatures organisées par poste) */}
            {isExpanded && (
              <div className="border-t border-gray-200 p-3 sm:p-6">
                {isAdmin && onUpdateProfils && Array.isArray(demande.profils) && demande.profils.length > 0 && (
                  <div className="mb-6 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                    <h4 className="text-sm font-semibold text-indigo-900 mb-3">Corriger pôle et filière (admin)</h4>
                    <div className="space-y-3">
                      {demande.profils.map((profil, index) => (
                        <div key={index} className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white rounded-lg p-3 border border-indigo-100">
                          <div className="text-sm font-medium text-gray-800 self-center">
                            {profil.poste_intitule || profil.poste || profil.titre || `Profil ${index + 1}`}
                          </div>
                          <select
                            value={profil.pole_id || ''}
                            disabled={savingProfilKey === `${demande.id}-${index}`}
                            onChange={(e) => {
                              const poleId = e.target.value
                              const stillValid = filieres.some(
                                (f) => f.id === profil.filiere_id && f.pole_id === poleId
                              )
                              void handleUpdateProfilPoleFiliere(
                                demande,
                                index,
                                poleId,
                                stillValid ? (profil.filiere_id || '') : ''
                              )
                            }}
                            className="px-3 py-2 text-sm border border-gray-300 rounded-lg"
                          >
                            <option value="">Pôle...</option>
                            {poles.filter((p) => p.actif !== false).map((p) => (
                              <option key={p.id} value={p.id}>{p.nom}</option>
                            ))}
                          </select>
                          <select
                            value={profil.filiere_id || ''}
                            disabled={!profil.pole_id || savingProfilKey === `${demande.id}-${index}`}
                            onChange={(e) =>
                              void handleUpdateProfilPoleFiliere(
                                demande,
                                index,
                                profil.pole_id || '',
                                e.target.value
                              )
                            }
                            className="px-3 py-2 text-sm border border-gray-300 rounded-lg disabled:bg-gray-100"
                          >
                            <option value="">Filière...</option>
                            {filieres
                              .filter((f) => f.pole_id === profil.pole_id && f.actif !== false)
                              .map((f) => (
                                <option key={f.id} value={f.id}>{f.nom}</option>
                              ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {candidaturesCount === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-600">Aucune candidature reçue pour cette demande</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <h4 className="text-md font-semibold text-gray-900 mb-4">
                      Candidatures reçues ({candidaturesCount}) - Organisées par poste
                    </h4>
                    
                    {/* Grouper les candidatures par poste */}
                    {(() => {
                      const candidaturesByPoste = groupCandidaturesByPoste(demande)
                      const posteKeys = Object.keys(candidaturesByPoste).sort()
                      
                      // Si pas de postes définis, afficher toutes les candidatures
                      if (posteKeys.length === 0 && demande.candidatures && demande.candidatures.length > 0) {
                        return (
                          <div className="space-y-3">
                            {demande.candidatures.map((candidature) => (
                              <div
                                key={candidature.id}
                                className={`rounded-xl overflow-hidden ${getCandidatureTriBorderClass(candidature.cv_tri_statut)}`}
                              >
                                {renderCandidatureCard(candidature)}
                              </div>
                            ))}
                          </div>
                        )
                      }
                      
                      return posteKeys.map((posteKey) => {
                        const candidatures = candidaturesByPoste[posteKey]
                        // Extraire l'index du poste depuis la clé
                        const posteIndexMatch = posteKey.match(/^poste_(\d+)$/)
                        const posteIndex = posteIndexMatch ? Number(posteIndexMatch[1]) : null
                        const posteName = posteIndex !== null && posteIndex >= 0
                          ? getPosteName(demande, posteIndex)
                          : candidatures[0]?.poste || 'Poste non spécifié'
                        const nbProfilsDemandes = getNbProfilsDemandes(demande, posteIndex, posteName)
                        const posteToggleKey = posteIndex !== null && posteIndex >= 0 
                          ? `${demande.id}-${posteIndex}`
                          : `${demande.id}-${posteKey}`
                        const isPosteExpanded = expandedPostes.has(posteToggleKey)
                        const posteDownloadKey = `${demande.id}-${posteKey}`
                        const posteAcceptedDownloadKey = `${demande.id}-${posteKey}-acceptes`
                        const posteHasCvs = candidatures.some((c) => c.cv_url)
                        const posteHasAcceptedCvs = candidatures.some(
                          (c) => c.cv_url && isCvAcceptedForDownload(c.cv_tri_statut)
                        )
                        const posteNewCvCount = candidatures.filter((c) =>
                          isNouveauCv(c, dernierEnvoiMs)
                        ).length
                        const posteNewDownloadKey = `${demande.id}-${posteKey}-nouveaux`
                        
                        return (
                          <div key={posteKey} className="border border-gray-200 rounded-lg overflow-hidden">
                            {/* Header du poste */}
                            <div className="p-3 sm:p-4 transition-colors flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between" style={{ backgroundColor: ENT_BANNER }}>
                              <div
                                className="flex items-center space-x-3 flex-1 cursor-pointer min-w-0"
                                onClick={() => {
                                  if (posteIndex !== null && posteIndex >= 0) {
                                    togglePoste(demande.id, posteIndex)
                                  } else {
                                    const key = `${demande.id}-${posteKey}`
                                    const newExpanded = new Set(expandedPostes)
                                    if (newExpanded.has(key)) {
                                      newExpanded.delete(key)
                                    } else {
                                      newExpanded.add(key)
                                    }
                                    setExpandedPostes(newExpanded)
                                  }
                                }}
                              >
                                <Briefcase className="w-5 h-5 flex-shrink-0" style={{ color: ENT_TEAL }} />
                                <div className="min-w-0">
                                  <h5 className="font-semibold break-words" style={{ color: ENT_NAVY }}>{posteName}</h5>
                                  <p className="text-sm text-gray-600 break-words">
                                    {nbProfilsDemandes != null && (
                                      <>
                                        {nbProfilsDemandes} profil{nbProfilsDemandes > 1 ? 's' : ''} demandé
                                        {nbProfilsDemandes > 1 ? 's' : ''}
                                        {' · '}
                                      </>
                                    )}
                                    {candidatures.length} candidature{candidatures.length > 1 ? 's' : ''}
                                    {' · '}
                                    {candidatures.filter((c) => isCvAcceptedForDownload(c.cv_tri_statut)).length} CV accepté
                                    {candidatures.filter((c) => c.cv_tri_statut === 'refuse').length > 0 &&
                                      ` · ${candidatures.filter((c) => c.cv_tri_statut === 'refuse').length} refusé`}
                                    {candidatures.filter((c) => hasPremierEnvoi(c.cv_telecharge_le)).length > 0 &&
                                      ` · ${candidatures.filter((c) => hasPremierEnvoi(c.cv_telecharge_le)).length} déjà envoyés`}
                                    {posteNewCvCount > 0 && ` · ${posteNewCvCount} nouveau${posteNewCvCount > 1 ? 'x' : ''}`}
                                  </p>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0 sm:ml-3">
                                {canDownloadAllCVs && !aDejaUnPremierEnvoi && posteHasCvs && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleDownloadPosteCVs(demande, candidatures, posteName, posteKey)
                                    }}
                                    disabled={downloadingCVs === posteDownloadKey}
                                    className={`p-2 text-gray-500 hover:text-green-600 transition-colors rounded-lg hover:bg-white/70 ${
                                      downloadingCVs === posteDownloadKey ? 'opacity-50 cursor-not-allowed' : ''
                                    }`}
                                    title={`Télécharger tous les CV du poste « ${posteName} » (ZIP)`}
                                  >
                                    {downloadingCVs === posteDownloadKey ? (
                                      <div className="w-5 h-5 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                      <Download className="w-5 h-5" />
                                    )}
                                  </button>
                                )}
                                {canDownloadAllCVs && posteNewCvCount > 0 && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      void handleDownloadPosteNewCVs(demande, candidatures, posteName, posteKey)
                                    }}
                                    disabled={downloadingCVs === posteNewDownloadKey}
                                    className={`relative p-2 text-orange-500 hover:text-orange-700 transition-colors rounded-lg hover:bg-white/70 ${
                                      downloadingCVs === posteNewDownloadKey ? 'opacity-50 cursor-not-allowed' : ''
                                    }`}
                                    title={`Télécharger les ${posteNewCvCount} nouveau(x) CV du poste « ${posteName} »`}
                                  >
                                    {downloadingCVs === posteNewDownloadKey ? (
                                      <div className="w-5 h-5 border-2 border-orange-600 border-t-transparent rounded-full animate-spin" />
                                    ) : (
                                      <>
                                        <FilePlus className="w-5 h-5" />
                                        <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center">
                                          {posteNewCvCount}
                                        </span>
                                      </>
                                    )}
                                  </button>
                                )}
                                {canDownloadAllCVs && posteHasAcceptedCvs && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleDownloadPosteAcceptedCVs(
                                        demande,
                                        candidatures,
                                        posteName,
                                        posteKey
                                      )
                                    }}
                                    disabled={downloadingCVs === posteAcceptedDownloadKey}
                                    className={`p-2 text-gray-500 hover:text-emerald-600 transition-colors rounded-lg hover:bg-white/70 ${
                                      downloadingCVs === posteAcceptedDownloadKey
                                        ? 'opacity-50 cursor-not-allowed'
                                        : ''
                                    }`}
                                    title={`Télécharger les CV acceptés du poste « ${posteName} » (ZIP)`}
                                  >
                                    {downloadingCVs === posteAcceptedDownloadKey ? (
                                      <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                      <CheckCircle className="w-5 h-5" />
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="p-1 text-gray-400"
                                  onClick={() => {
                                    if (posteIndex !== null && posteIndex >= 0) {
                                      togglePoste(demande.id, posteIndex)
                                    } else {
                                      const key = `${demande.id}-${posteKey}`
                                      const newExpanded = new Set(expandedPostes)
                                      if (newExpanded.has(key)) {
                                        newExpanded.delete(key)
                                      } else {
                                        newExpanded.add(key)
                                      }
                                      setExpandedPostes(newExpanded)
                                    }
                                  }}
                                  aria-label={isPosteExpanded ? 'Replier le poste' : 'Déplier le poste'}
                                >
                                  {isPosteExpanded ? (
                                    <ChevronDown className="w-5 h-5" />
                                  ) : (
                                    <ChevronRight className="w-5 h-5" />
                                  )}
                                </button>
                              </div>
                            </div>
                            
                            {/* Candidatures du poste */}
                            {isPosteExpanded && (
                              <div className="bg-white p-4 space-y-3">
                                {candidatures.map((candidature) => (
                                  <div
                                key={candidature.id}
                                className={`rounded-xl overflow-hidden ${getCandidatureTriBorderClass(candidature.cv_tri_statut)}`}
                              >
                                    {renderCandidatureCard(candidature)}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}

      {/* Modal de détail de candidature */}
      {showCandidatureDetail && selectedCandidature && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">
                  Détails de la candidature
                </h2>
                <button
                  onClick={() => setShowCandidatureDetail(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Informations du candidat */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Informations du candidat</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Nom complet</label>
                    <p className="text-gray-900">{selectedCandidature.nom} {selectedCandidature.prenom}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <p className="text-gray-900">{selectedCandidature.email}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Téléphone</label>
                    <p className="text-gray-900">{selectedCandidature.telephone || 'Non renseigné'}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Poste</label>
                    <p className="text-gray-900">{selectedCandidature.poste}</p>
                  </div>
                </div>
              </div>

              {/* CV */}
              {selectedCandidature.cv_url && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">CV</h3>
                  {(() => {
                    const premierEnvoi = getPremierEnvoiBadge(selectedCandidature.cv_telecharge_le)
                    if (!premierEnvoi) return null
                    return (
                      <p
                        className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 text-sm text-sky-800"
                        title={premierEnvoi.title}
                      >
                        <Download className="w-4 h-4" />
                        {premierEnvoi.label}
                      </p>
                    )
                  })()}
                  <a
                    href={selectedCandidature.cv_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Voir le CV
                  </a>
                </div>
              )}

              {/* Tri CV */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Tri du CV</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={updatingCvTriId === selectedCandidature.id}
                    onClick={() => handleCvTriStatut(selectedCandidature.id, 'accepte')}
                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold ${
                      (selectedCandidature.cv_tri_statut || 'en_attente') === 'accepte'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    <CheckCircle className="w-4 h-4" />
                    CV accepté
                  </button>
                  <button
                    type="button"
                    disabled={updatingCvTriId === selectedCandidature.id}
                    onClick={() => handleCvTriStatut(selectedCandidature.id, 'refuse')}
                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold ${
                      selectedCandidature.cv_tri_statut === 'refuse'
                        ? 'bg-red-600 text-white'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    <XCircle className="w-4 h-4" />
                    CV refusé
                  </button>
                  <span className={`text-xs px-2 py-1 rounded-full ${getCvTriColor(selectedCandidature.cv_tri_statut)}`}>
                    {getCvTriLabel(selectedCandidature.cv_tri_statut)}
                  </span>
                </div>
                {formatCvTriParLabel(selectedCandidature.cv_tri_par_nom, selectedCandidature.cv_tri_le) && (
                  <p className="mt-2 text-sm text-gray-600 italic">
                    {formatCvTriParLabel(selectedCandidature.cv_tri_par_nom, selectedCandidature.cv_tri_le)}
                  </p>
                )}
              </div>

              {/* Notes */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Notes</h3>
                <textarea
                  value={candidatureNotes}
                  onChange={(e) => setCandidatureNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  rows={4}
                  placeholder="Ajoutez des notes sur cette candidature..."
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                <div className="flex space-x-2">
                  <select
                    onChange={(e) => handleUpdateStatut(selectedCandidature.id, e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    defaultValue={selectedCandidature.statut_candidature || 'envoye'}
                  >
                    <option value="envoye">Envoyé</option>
                    <option value="en_etude">En étude</option>
                    <option value="invite_entretien">Invité entretien</option>
                    <option value="entretien_programme">Entretien programmé</option>
                    <option value="entretien_realise">Entretien réalisé</option>
                    <option value="acceptee">Accepté</option>
                    <option value="refusee">Refusé</option>
                    <option value="en_attente">En attente</option>
                  </select>
                </div>
                
                <div className="flex space-x-2">
                  <button
                    onClick={() => setShowCandidatureDetail(false)}
                    className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    Fermer
                  </button>
                  <button
                    onClick={() => handleUpdateStatut(selectedCandidature.id, selectedCandidature.statut_candidature || 'envoye')}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Sauvegarder
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {ficheDemande && (
        <FicheSourcingEditor
          demande={ficheDemande}
          conseillerNom={ficheDemande.traite_par_nom}
          isAdmin={isAdmin}
          onClose={() => setFicheDemande(null)}
          onChanged={() => void reloadFiches()}
        />
      )}
      {convocationDemande && (
        <ConvocationJobDayModal
          demande={convocationDemande}
          candidatures={convocationDemande.candidatures || []}
          onClose={() => setConvocationDemande(null)}
        />
      )}
      {duplicateDemande && onDuplicateDemande && (
        <DupliquerDemandeModal
          demande={duplicateDemande}
          onClose={() => setDuplicateDemande(null)}
          onConfirm={async (nombres) => {
            const result = await onDuplicateDemande(duplicateDemande.id, nombres)
            if (!result.success) {
              throw new Error(result.error || 'Duplication impossible')
            }
            setDuplicateDemande(null)
            setDuplicateMessage(
              `Demande dupliquée${result.demande?.reference ? ` — référence ${result.demande.reference}` : ''}. Notification email envoyée.`
            )
            window.setTimeout(() => setDuplicateMessage(null), 6000)
          }}
        />
      )}
    </div>
  )
}
