'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { useRole } from '@/hooks/useRole'
import { getAssistanceAuthHeaders } from '@/lib/assistanceAuthClient'
import { 
  Search, 
  Filter, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  MessageSquare,
  User,
  Calendar,
  Phone,
  Mail,
  Eye,
  Edit,
  Check,
  X,
  BarChart3,
  Users,
  TrendingUp,
  Trash2,
  Download
} from 'lucide-react'
import Link from 'next/link'
import * as XLSX from 'xlsx'
import { buildBilanConseillerWorkbook } from '@/lib/bilanConseillerExcel'
import { buildBilanCopWorkbook } from '@/lib/bilanCopExcel'
import { buildBilanInsertionWorkbook } from '@/lib/bilanInsertionExcel'
import { calcInseresFromTaux, calcTauxInsertion } from '@/lib/bilanInsertion'

interface DemandeAssistance {
  id: string
  nom: string
  prenom: string
  telephone: string
  type_assistance: string
  statut: 'en_attente' | 'en_cours' | 'terminee'
  created_at: string
  updated_at: string
  conseiller_id: string
  notes?: string
  poles?: {
    nom: string
    code: string
  }
  filieres?: {
    nom: string
    code: string
  }
  profiles?: {
    nom: string
    prenom: string
    email: string
    role: string
  }
}

const typesAssistance = {
  orientation: 'Orientation',
  strategie: 'Stratégie de recherche d\'emploi',
  entretiens: 'Préparation aux entretiens',
  developpement: 'Développement personnel',
  paraformations: 'Activités Paraformations'
}

const statuts = {
  en_attente: { label: 'En attente', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  en_cours: { label: 'En cours', color: 'bg-blue-100 text-blue-800', icon: AlertCircle },
  terminee: { label: 'Terminée', color: 'bg-green-100 text-green-800', icon: CheckCircle }
}

export default function InterfaceAdmin() {
  const router = useRouter()
  const { profile, loading: authLoading } = useAuth()
  const { isAdmin } = useRole()

  const [demandes, setDemandes] = useState<DemandeAssistance[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    statut: '',
    type_assistance: '',
    conseiller: '',
    pole: '',
    filiere: '',
    date_debut: '',
    date_fin: ''
  })
  const [selectedDemande, setSelectedDemande] = useState<DemandeAssistance | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [notes, setNotes] = useState<string>('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [poles, setPoles] = useState<any[]>([])
  const [filieres, setFilieres] = useState<any[]>([])
  const [conseillersBilan, setConseillersBilan] = useState<{ id: string; nom: string; prenom: string }[]>([])
  const [bilanConseillerId, setBilanConseillerId] = useState('')
  const [bilanPeriod, setBilanPeriod] = useState('current_year')
  const [bilanLoading, setBilanLoading] = useState(false)
  const [bilanCopLoading, setBilanCopLoading] = useState(false)
  const [insertionEffectif, setInsertionEffectif] = useState(0)
  const [insertionInseres, setInsertionInseres] = useState(0)
  const [insertionTaux, setInsertionTaux] = useState(0)
  const [insertionNotes, setInsertionNotes] = useState('')
  const [insertionSuggested, setInsertionSuggested] = useState<{
    effectif: number
    inseres: number
    taux: number
    source?: string
  } | null>(null)
  const [insertionSaving, setInsertionSaving] = useState(false)
  const [insertionDownloading, setInsertionDownloading] = useState(false)

  // Charger les pôles et filières
  const loadPolesFilieres = async () => {
    try {
      const [polesRes, filieresRes] = await Promise.all([
        fetch('/api/settings?type=poles'),
        fetch('/api/settings?type=filieres')
      ])
      
      const polesData = await polesRes.json()
      const filieresData = await filieresRes.json()
      
      if (polesData.success) setPoles(polesData.data || [])
      if (filieresData.success) setFilieres(filieresData.data || [])
    } catch (err) {
      console.error('Erreur chargement pôles/filières:', err)
    }
  }

  const loadConseillersBilan = useCallback(async () => {
    try {
      const headers = await getAssistanceAuthHeaders()
      const bilanRes = await fetch('/api/assistance-stagiaires/bilan-conseiller/', { headers })
      if (bilanRes.ok) {
        const payload = await bilanRes.json()
        if (Array.isArray(payload.conseillers) && payload.conseillers.length > 0) {
          setConseillersBilan(payload.conseillers)
          return
        }
      }

      const refRes = await fetch('/api/assistance-stagiaires/referentiels/')
      if (refRes.ok) {
        const ref = await refRes.json()
        if (Array.isArray(ref.conseillers) && ref.conseillers.length > 0) {
          setConseillersBilan(ref.conseillers)
          return
        }
      }
    } catch (err) {
      console.error('Erreur chargement conseillers bilan:', err)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!profile) {
      router.replace('/login')
      return
    }
    if (!isAdmin) {
      router.replace('/assistance-stagiaires/conseiller')
    }
  }, [authLoading, profile, isAdmin, router])

  const loadDemandes = useCallback(async () => {
    try {
      setLoading(true)
      const headers = await getAssistanceAuthHeaders()
      const response = await fetch('/api/assistance-stagiaires', { headers })
      const result = await response.json()

      if (response.status === 403) {
        setError(result.error || 'Accès réservé aux administrateurs')
        return
      }

      if (result.success) {
        setDemandes(result.data || [])
      } else {
        setError(result.error || 'Erreur lors du chargement des demandes')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAdmin && profile) {
      loadDemandes()
      loadPolesFilieres()
      loadConseillersBilan()
    }
  }, [isAdmin, profile, loadDemandes, loadConseillersBilan])

  const loadBilanInsertion = useCallback(async () => {
    try {
      const headers = await getAssistanceAuthHeaders()
      const res = await fetch(
        `/api/assistance-stagiaires/bilan-insertion/?period=${encodeURIComponent(bilanPeriod)}`,
        { headers }
      )
      if (!res.ok) return
      const payload = await res.json()
      setInsertionSuggested(payload.suggested || null)
      if (payload.saved) {
        setInsertionEffectif(Number(payload.saved.effectif) || 0)
        setInsertionInseres(Number(payload.saved.inseres) || 0)
        setInsertionTaux(Number(payload.saved.taux) || 0)
        setInsertionNotes(payload.saved.notes || '')
      } else if (payload.suggested) {
        setInsertionEffectif(Number(payload.suggested.effectif) || 0)
        setInsertionInseres(Number(payload.suggested.inseres) || 0)
        setInsertionTaux(Number(payload.suggested.taux) || 0)
        setInsertionNotes('')
      }
    } catch (err) {
      console.error('Erreur chargement bilan insertion:', err)
    }
  }, [bilanPeriod])

  useEffect(() => {
    if (isAdmin && profile) loadBilanInsertion()
  }, [isAdmin, profile, loadBilanInsertion])

  useEffect(() => {
    if (conseillersBilan.length > 0 || demandes.length === 0) return
    const map = new Map<string, { id: string; nom: string; prenom: string }>()
    demandes.forEach((d) => {
      if (!d.conseiller_id || !d.profiles) return
      map.set(d.conseiller_id, {
        id: d.conseiller_id,
        nom: d.profiles.nom || '',
        prenom: d.profiles.prenom || '',
      })
    })
    if (map.size > 0) {
      setConseillersBilan(
        [...map.values()].sort((a, b) =>
          `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`, 'fr')
        )
      )
    }
  }, [demandes, conseillersBilan.length])

  // Fonction pour supprimer une demande (admin uniquement)
  const handleDeleteDemande = async (demandeId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette demande ? Cette action est irréversible.')) {
      return
    }

    try {
      setActionLoading(true)
      const headers = await getAssistanceAuthHeaders()
      const response = await fetch(`/api/assistance-stagiaires/${demandeId}`, {
        method: 'DELETE',
        headers,
      })
      
      const result = await response.json()
      
      if (response.ok) {
        await loadDemandes() // Recharger les demandes
        setError('')
      } else {
        setError(result.error || 'Erreur lors de la suppression')
      }
    } catch (err) {
      setError('Erreur de connexion')
    } finally {
      setActionLoading(false)
    }
  }

  // Filtrer les demandes
  const filteredDemandes = demandes.filter(demande => {
    const matchesSearch = searchTerm === '' || 
      demande.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      demande.prenom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      demande.telephone.includes(searchTerm)
    
    const matchesStatut = filters.statut === '' || demande.statut === filters.statut
    const matchesType = filters.type_assistance === '' || demande.type_assistance === filters.type_assistance
    const matchesConseiller = filters.conseiller === '' || 
      (demande.profiles?.prenom + ' ' + demande.profiles?.nom).toLowerCase().includes(filters.conseiller.toLowerCase())
    const matchesPole = filters.pole === '' || demande.pole_id === filters.pole
    const matchesFiliere = filters.filiere === '' || demande.filiere_id === filters.filiere
    
    const matchesDate = () => {
      if (!filters.date_debut && !filters.date_fin) return true
      const demandeDate = new Date(demande.created_at)
      const dateDebut = filters.date_debut ? new Date(filters.date_debut) : null
      const dateFin = filters.date_fin ? new Date(filters.date_fin) : null
      
      if (dateDebut && demandeDate < dateDebut) return false
      if (dateFin && demandeDate > dateFin) return false
      return true
    }
    
    return matchesSearch && matchesStatut && matchesType && matchesConseiller && matchesPole && matchesFiliere && matchesDate()
  })

  const getStatutIcon = (statut: string) => {
    const IconComponent = statuts[statut as keyof typeof statuts]?.icon || Clock
    return <IconComponent className="w-4 h-4" />
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const handleSaveInsertion = async () => {
    try {
      setInsertionSaving(true)
      const headers = await getAssistanceAuthHeaders(true)
      const res = await fetch('/api/assistance-stagiaires/bilan-insertion/', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          period: bilanPeriod,
          effectif: insertionEffectif,
          inseres: insertionInseres,
          taux: insertionTaux,
          notes: insertionNotes,
        }),
      })
      const payload = await res.json()
      if (!res.ok) throw new Error(payload.error || 'Enregistrement impossible')
      alert('Taux d’insertion enregistré pour cette période.')
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur d’enregistrement')
    } finally {
      setInsertionSaving(false)
    }
  }

  const handleDownloadBilanInsertion = async () => {
    try {
      setInsertionDownloading(true)
      const headers = await getAssistanceAuthHeaders()
      const response = await fetch(
        `/api/assistance-stagiaires/bilan-cop/?period=${encodeURIComponent(bilanPeriod)}`,
        { headers }
      )
      const cop = await response.json()
      if (!response.ok) throw new Error(cop.error || 'Erreur lors du bilan COP')
      const wb = buildBilanInsertionWorkbook({
        periodLabel: cop.periodLabel || '',
        effectif: insertionEffectif,
        inseres: insertionInseres,
        taux: insertionTaux,
        notes: insertionNotes,
        suggested: insertionSuggested || undefined,
        cop,
      })
      XLSX.writeFile(
        wb,
        `Bilan_insertion_COP_${(cop.periodLabel || 'periode').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`
      )
    } catch (err) {
      console.error(err)
      alert(err instanceof Error ? err.message : 'Erreur lors du téléchargement')
    } finally {
      setInsertionDownloading(false)
    }
  }

  const handleDownloadBilanCop = async () => {
    try {
      setBilanCopLoading(true)
      const headers = await getAssistanceAuthHeaders()
      const response = await fetch(
        `/api/assistance-stagiaires/bilan-cop/?period=${encodeURIComponent(bilanPeriod)}`,
        { headers }
      )
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.error || 'Erreur lors du bilan global')
      }
      const wb = buildBilanCopWorkbook(result)
      XLSX.writeFile(
        wb,
        `Bilan_global_COP_${(result.periodLabel || 'periode').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`
      )
    } catch (err) {
      console.error(err)
      alert(err instanceof Error ? err.message : 'Erreur lors du téléchargement du bilan global')
    } finally {
      setBilanCopLoading(false)
    }
  }

  const handleDownloadBilanConseiller = async () => {
    if (!bilanConseillerId) {
      alert('Sélectionnez un conseiller.')
      return
    }
    try {
      setBilanLoading(true)
      const headers = await getAssistanceAuthHeaders()
      const response = await fetch(
        `/api/assistance-stagiaires/bilan-conseiller/?conseiller_id=${encodeURIComponent(bilanConseillerId)}&period=${encodeURIComponent(bilanPeriod)}`,
        { headers }
      )
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.error || 'Erreur lors du bilan')
      }
      const wb = buildBilanConseillerWorkbook(result)
      const slug = (result.conseiller?.nomComplet || 'conseiller')
        .replace(/\s+/g, '_')
        .replace(/[^\w\-]/g, '')
      XLSX.writeFile(wb, `Bilan_activite_${slug}_${new Date().toISOString().slice(0, 10)}.xlsx`)
    } catch (err) {
      console.error(err)
      alert(err instanceof Error ? err.message : 'Erreur lors du téléchargement du bilan')
    } finally {
      setBilanLoading(false)
    }
  }

  // Fonction d'export Excel
  const handleExportExcel = () => {
    try {
      // Préparer les données pour l'export
      const exportData = filteredDemandes.map(demande => ({
        'ID': demande.id,
        'Nom': demande.nom,
        'Prénom': demande.prenom,
        'Téléphone': demande.telephone,
        'Pôle': demande.poles?.nom || 'N/A',
        'Filière': demande.filieres?.nom || 'N/A',
        'Type d\'assistance': typesAssistance[demande.type_assistance as keyof typeof typesAssistance] || demande.type_assistance,
        'Conseiller assigné': demande.profiles ? `${demande.profiles.prenom} ${demande.profiles.nom}` : 'Non assigné',
        'Rôle conseiller': demande.profiles?.role || 'N/A',
        'Statut': statuts[demande.statut].label,
        'Date de création': new Date(demande.created_at).toLocaleString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        'Date de mise à jour': new Date(demande.updated_at).toLocaleString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        'Notes': demande.notes || ''
      }))

      // Créer un workbook et une feuille
      const ws = XLSX.utils.json_to_sheet(exportData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Demandes d\'assistance')

      // Ajuster la largeur des colonnes
      const colWidths = [
        { wch: 36 }, // ID
        { wch: 15 }, // Nom
        { wch: 15 }, // Prénom
        { wch: 15 }, // Téléphone
        { wch: 20 }, // Pôle
        { wch: 20 }, // Filière
        { wch: 30 }, // Type d'assistance
        { wch: 25 }, // Conseiller assigné
        { wch: 20 }, // Rôle conseiller
        { wch: 15 }, // Statut
        { wch: 20 }, // Date de création
        { wch: 20 }, // Date de mise à jour
        { wch: 40 }  // Notes
      ]
      ws['!cols'] = colWidths

      // Générer le nom du fichier avec la date actuelle
      const dateStr = new Date().toISOString().split('T')[0]
      const fileName = `demandes_assistance_${dateStr}.xlsx`

      // Télécharger le fichier
      XLSX.writeFile(wb, fileName)
    } catch (error) {
      console.error('Erreur lors de l\'export Excel:', error)
      alert('Erreur lors de l\'export Excel. Veuillez réessayer.')
    }
  }

  // Statistiques
  const stats = {
    total: demandes.length,
    en_attente: demandes.filter(d => d.statut === 'en_attente').length,
    en_cours: demandes.filter(d => d.statut === 'en_cours').length,
    terminees: demandes.filter(d => d.statut === 'terminee').length,
    par_type: {
      orientation: demandes.filter(d => d.type_assistance === 'orientation').length,
      strategie: demandes.filter(d => d.type_assistance === 'strategie').length,
      entretiens: demandes.filter(d => d.type_assistance === 'entretiens').length,
      developpement: demandes.filter(d => d.type_assistance === 'developpement').length
    }
  }

  if (authLoading || !profile || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                📊 Tableau de Bord Admin - Assistance Stagiaires
              </h1>
              <p className="text-gray-600">
                Vue d'ensemble de toutes les demandes d'assistance
              </p>
            </div>
            <Link
              href="/assistance-stagiaires"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <User className="w-4 h-4" />
              Retour à l'accueil
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 mb-6 border border-[#0f3d6c]/10">
          <h2 className="text-lg font-semibold text-[#0f3d6c] mb-1">Bilan d’activité conseiller</h2>
          <p className="text-sm text-gray-500 mb-4">
            Sélectionnez un conseiller pour télécharger son bilan Excel (demandes entreprises, CV, assistances, événements et ateliers).
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">Conseiller</label>
              <select
                value={bilanConseillerId}
                onChange={(e) => setBilanConseillerId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="">Choisir un conseiller…</option>
                {conseillersBilan.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.prenom} {c.nom}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Période</label>
              <select
                value={bilanPeriod}
                onChange={(e) => setBilanPeriod(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="current_year">Cette année ({new Date().getFullYear()})</option>
                <option value="previous_year">Année précédente ({new Date().getFullYear() - 1})</option>
                <option value="current_semester">Ce semestre</option>
                <option value="current_month">Ce mois</option>
                <option value="all_time">Tout le temps</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleDownloadBilanConseiller}
              disabled={!bilanConseillerId || bilanLoading}
              className="px-4 py-2 bg-[#0f3d6c] text-white rounded-lg hover:bg-[#0c3259] transition-colors flex items-center gap-2 disabled:opacity-50 text-sm font-medium"
            >
              <Download className="w-4 h-4" />
              {bilanLoading ? 'Préparation…' : 'Télécharger le bilan'}
            </button>
          </div>
          <div className="mt-5 pt-4 border-t border-[#0f3d6c]/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#0f3d6c]">Bilan global COP</p>
              <p className="text-xs text-gray-500">
                Toute l’activité COP sur la période choisie (équipe, événements, entreprises, CV, assistances, visites, conventions).
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadBilanCop}
              disabled={bilanCopLoading}
              className="px-4 py-2 bg-[#0f3d6c] text-white rounded-lg hover:bg-[#0c3259] transition-colors flex items-center gap-2 disabled:opacity-50 text-sm font-medium"
            >
              <Download className="w-4 h-4" />
              {bilanCopLoading ? 'Préparation…' : 'Télécharger le bilan global'}
            </button>
          </div>
          <div className="mt-5 pt-4 border-t border-[#0f3d6c]/10">
            <p className="text-sm font-semibold text-[#0f3d6c]">Taux d’insertion (officiel)</p>
            <p className="text-xs text-gray-500 mb-3">
              Ajustez l’effectif et les insérés, ou saisissez directement le taux. Le fichier Excel reprend ce taux officiel plus le détail COP.
              {insertionSuggested
                ? ` Suggestion événements : ${insertionSuggested.taux}% (${insertionSuggested.inseres}/${insertionSuggested.effectif}).`
                : ''}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Effectif de référence</label>
                <input
                  type="number"
                  min={0}
                  value={insertionEffectif}
                  onChange={(e) => {
                    const effectif = Math.max(0, Number(e.target.value) || 0)
                    setInsertionEffectif(effectif)
                    setInsertionTaux(calcTauxInsertion(effectif, insertionInseres))
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nombre insérés</label>
                <input
                  type="number"
                  min={0}
                  value={insertionInseres}
                  onChange={(e) => {
                    const inseres = Math.max(0, Number(e.target.value) || 0)
                    setInsertionInseres(inseres)
                    setInsertionTaux(calcTauxInsertion(insertionEffectif, inseres))
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Taux d’insertion (%)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={insertionTaux}
                  onChange={(e) => {
                    const taux = Math.max(0, Number(e.target.value) || 0)
                    setInsertionTaux(taux)
                    setInsertionInseres(calcInseresFromTaux(insertionEffectif, taux))
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-semibold text-[#0f3d6c]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
                <input
                  type="text"
                  value={insertionNotes}
                  onChange={(e) => setInsertionNotes(e.target.value)}
                  placeholder="Source, promo, commentaire…"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveInsertion}
                disabled={insertionSaving}
                className="px-4 py-2 border border-[#0f3d6c]/30 text-[#0f3d6c] rounded-lg hover:bg-[#0f3d6c]/5 text-sm font-medium disabled:opacity-50"
              >
                {insertionSaving ? 'Enregistrement…' : 'Enregistrer le taux'}
              </button>
              <button
                type="button"
                onClick={handleDownloadBilanInsertion}
                disabled={insertionDownloading}
                className="px-4 py-2 bg-[#0f3d6c] text-white rounded-lg hover:bg-[#0c3259] flex items-center gap-2 text-sm font-medium disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                {insertionDownloading ? 'Préparation…' : 'Télécharger le bilan insertion'}
              </button>
            </div>
          </div>
        </div>

        {/* Statistiques globales */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total demandes</p>
                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-full">
                <MessageSquare className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">En attente</p>
                <p className="text-2xl font-bold text-yellow-600">{stats.en_attente}</p>
              </div>
              <div className="p-3 bg-yellow-100 rounded-full">
                <Clock className="w-6 h-6 text-yellow-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">En cours</p>
                <p className="text-2xl font-bold text-blue-600">{stats.en_cours}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-full">
                <AlertCircle className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Terminées</p>
                <p className="text-2xl font-bold text-green-600">{stats.terminees}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-full">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Statistiques par type */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Orientation</p>
                <p className="text-2xl font-bold text-purple-600">{stats.par_type.orientation}</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-full">
                <TrendingUp className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Stratégie emploi</p>
                <p className="text-2xl font-bold text-indigo-600">{stats.par_type.strategie}</p>
              </div>
              <div className="p-3 bg-indigo-100 rounded-full">
                <BarChart3 className="w-6 h-6 text-indigo-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Entretiens</p>
                <p className="text-2xl font-bold text-orange-600">{stats.par_type.entretiens}</p>
              </div>
              <div className="p-3 bg-orange-100 rounded-full">
                <Users className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Développement</p>
                <p className="text-2xl font-bold text-pink-600">{stats.par_type.developpement}</p>
              </div>
              <div className="p-3 bg-pink-100 rounded-full">
                <User className="w-6 h-6 text-pink-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Filtres et recherche */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-8 gap-4">
            {/* Recherche */}
            <div className="lg:col-span-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Rechercher par nom, prénom, téléphone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            {/* Filtre statut */}
            <div>
              <select
                value={filters.statut}
                onChange={(e) => setFilters(prev => ({ ...prev, statut: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Tous les statuts</option>
                <option value="en_attente">En attente</option>
                <option value="en_cours">En cours</option>
                <option value="terminee">Terminée</option>
              </select>
            </div>

            {/* Filtre type */}
            <div>
              <select
                value={filters.type_assistance}
                onChange={(e) => setFilters(prev => ({ ...prev, type_assistance: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Tous les types</option>
                <option value="orientation">Orientation</option>
                <option value="strategie">Stratégie emploi</option>
                <option value="entretiens">Préparation entretiens</option>
                <option value="developpement">Développement personnel</option>
              </select>
            </div>

            {/* Filtre conseiller */}
            <div>
              <input
                type="text"
                placeholder="Filtrer par conseiller..."
                value={filters.conseiller}
                onChange={(e) => setFilters(prev => ({ ...prev, conseiller: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Filtre pôle */}
            <div>
              <select
                value={filters.pole}
                onChange={(e) => setFilters(prev => ({ ...prev, pole: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Tous les pôles</option>
                {poles.map(pole => (
                  <option key={pole.id} value={pole.id}>{pole.nom}</option>
                ))}
              </select>
            </div>

            {/* Filtre filière */}
            <div>
              <select
                value={filters.filiere}
                onChange={(e) => setFilters(prev => ({ ...prev, filiere: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Toutes les filières</option>
                {filieres.map(filiere => (
                  <option key={filiere.id} value={filiere.id}>{filiere.nom}</option>
                ))}
              </select>
            </div>

            {/* Bouton actualiser */}
            <div>
              <button
                onClick={loadDemandes}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
              >
                <Filter className="w-4 h-4" />
                Actualiser
              </button>
            </div>
          </div>
        </div>

        {/* Liste des demandes */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              Toutes les demandes d'assistance ({filteredDemandes.length})
            </h2>
            <button
              onClick={handleExportExcel}
              disabled={filteredDemandes.length === 0}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Exporter les demandes filtrées en Excel"
            >
              <Download className="w-4 h-4" />
              Exporter en Excel
            </button>
          </div>

          {loading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Chargement des demandes...</p>
            </div>
          ) : error ? (
            <div className="p-8 text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <p className="text-red-600">{error}</p>
              <button
                onClick={loadDemandes}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Réessayer
              </button>
            </div>
          ) : filteredDemandes.length === 0 ? (
            <div className="p-8 text-center">
              <MessageSquare className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">Aucune demande trouvée</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Stagiaire
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Pôle / Filière
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Type d'assistance
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Conseiller assigné
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Statut
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date de création
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredDemandes.map((demande) => (
                    <tr key={demande.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {demande.prenom} {demande.nom}
                          </div>
                          <div className="text-sm text-gray-500 flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {demande.telephone}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {demande.poles?.nom || 'N/A'}
                          </div>
                          <div className="text-sm text-gray-500">
                            {demande.filieres?.nom || 'N/A'}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-gray-900">
                          {typesAssistance[demande.type_assistance as keyof typeof typesAssistance]}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {demande.profiles ? 
                            `${demande.profiles.prenom} ${demande.profiles.nom}` : 
                            'Non assigné'
                          }
                        </div>
                        <div className="text-sm text-gray-500">
                          {demande.profiles?.role || ''}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statuts[demande.statut].color}`}>
                          {getStatutIcon(demande.statut)}
                          {statuts[demande.statut].label}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(demande.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => {
                              setSelectedDemande(demande)
                              setNotes(demande.notes || '')
                              setShowModal(true)
                            }}
                            className="text-blue-600 hover:text-blue-900 flex items-center gap-1"
                          >
                            <Eye className="w-4 h-4" />
                            Voir
                          </button>
                          <button
                            onClick={() => handleDeleteDemande(demande.id)}
                            disabled={actionLoading}
                            className="text-red-600 hover:text-red-900 flex items-center gap-1 disabled:opacity-50"
                            title="Supprimer cette demande (Admin uniquement)"
                          >
                            <Trash2 className="w-4 h-4" />
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal de détail */}
        {showModal && selectedDemande && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-semibold text-gray-900">
                    Détails de la demande
                  </h3>
                  <button
                    onClick={() => {
                      setShowModal(false)
                      setSelectedDemande(null)
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Nom</label>
                      <p className="mt-1 text-sm text-gray-900">{selectedDemande.nom}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Prénom</label>
                      <p className="mt-1 text-sm text-gray-900">{selectedDemande.prenom}</p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Téléphone</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedDemande.telephone}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Pôle</label>
                      <p className="mt-1 text-sm text-gray-900">{selectedDemande.poles?.nom || 'N/A'}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Filière</label>
                      <p className="mt-1 text-sm text-gray-900">{selectedDemande.filieres?.nom || 'N/A'}</p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Type d'assistance</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {typesAssistance[selectedDemande.type_assistance as keyof typeof typesAssistance]}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Conseiller assigné</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedDemande.profiles ? 
                        `${selectedDemande.profiles.prenom} ${selectedDemande.profiles.nom} (${selectedDemande.profiles.role})` : 
                        'Non assigné'
                      }
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Statut</label>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statuts[selectedDemande.statut].color}`}>
                      {getStatutIcon(selectedDemande.statut)}
                      {statuts[selectedDemande.statut].label}
                    </span>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Date de création</label>
                    <p className="mt-1 text-sm text-gray-900">{formatDate(selectedDemande.created_at)}</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Notes du conseiller</label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ajoutez vos notes ici..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                      rows={4}
                    />
                    <button
                      onClick={async () => {
                        if (!selectedDemande) return
                        setSavingNotes(true)
                        try {
                          const noteHeaders = await getAssistanceAuthHeaders(true)
                          const response = await fetch(`/api/assistance-stagiaires/${selectedDemande.id}`, {
                            method: 'PUT',
                            headers: noteHeaders,
                            body: JSON.stringify({ notes }),
                          })
                          const result = await response.json()
                          if (result.success) {
                            // Mettre à jour la demande locale
                            setSelectedDemande({ ...selectedDemande, notes })
                            // Mettre à jour dans la liste
                            setDemandes(demandes.map(d => d.id === selectedDemande.id ? { ...d, notes } : d))
                            alert('Notes sauvegardées avec succès')
                          } else {
                            alert('Erreur lors de la sauvegarde des notes')
                          }
                        } catch (error) {
                          console.error('Erreur sauvegarde notes:', error)
                          alert('Erreur lors de la sauvegarde des notes')
                        } finally {
                          setSavingNotes(false)
                        }
                      }}
                      disabled={savingNotes}
                      className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {savingNotes ? 'Sauvegarde...' : 'Enregistrer les notes'}
                    </button>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    onClick={() => {
                      setShowModal(false)
                      setSelectedDemande(null)
                    }}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
