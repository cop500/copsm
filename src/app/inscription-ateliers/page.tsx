'use client'

import React, { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useSettings } from '@/hooks/useSettings'
import { 
  Calendar, Clock, MapPin, Users, BookOpen, CheckCircle, XCircle,
  AlertCircle, Loader2, ArrowRight, Target, User
} from 'lucide-react'
import { isAtelierComplet, isAtelierDatePassee, peutNoterAtelier, peutSInscrireAtelier } from '@/lib/atelierInscriptionDisponible'
import { formatCreneauAtelier, formatDateAtelier } from '@/lib/atelierCreneaux'
import {
  appliquerComptesInscriptions,
  compterInscriptionsActives,
} from '@/lib/atelierInscriptionsCount'
import { CopSpacePublicMark } from '@/components/CopSpacePublicMark'
import { AtelierNotationModal } from '@/components/AtelierNotationModal'
import { ENT_BANNER, ENT_MUTED, ENT_NAVY, ENT_ORANGE, ENT_TEAL } from '@/lib/espaceEntreprisesTheme'

interface Atelier {
  id: string
  titre: string
  description: string
  date_debut: string
  date_fin: string
  capacite_maximale: number
  capacite_actuelle: number
  pole: string | null
  filliere: string | null
  lieu: string
  statut: string
  animateur_nom?: string
  animateur_role?: string
}

interface InscriptionForm {
  nom: string
  email: string
  pole: string
  filliere: string
  telephone?: string
}

export default function InscriptionAteliersPage() {
  const { poles, filieres } = useSettings()
  const [ateliers, setAteliers] = useState<Atelier[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedAtelier, setSelectedAtelier] = useState<Atelier | null>(null)
  const [showInscriptionForm, setShowInscriptionForm] = useState(false)
  const [inscriptionSuccess, setInscriptionSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Filtres
  const [filterPole, setFilterPole] = useState('')
  const [filterFiliere, setFilterFiliere] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  // Formulaire d'inscription
  const [formData, setFormData] = useState<InscriptionForm>({
    nom: '',
    email: '',
    pole: '',
    filliere: '',
    telephone: ''
  })
  const [submitting, setSubmitting] = useState(false)
  const [atelierANoter, setAtelierANoter] = useState<Atelier | null>(null)
  const [atelierAAnnuler, setAtelierAAnnuler] = useState<Atelier | null>(null)
  const [annulationOk, setAnnulationOk] = useState(false)
  const [annulForm, setAnnulForm] = useState({
    nom: '',
    email: '',
    motif: 'empechement',
    commentaire: '',
  })

  // Charger les ateliers disponibles
  const loadAteliers = async () => {
    try {
      setLoading(true)
      setError(null)
      
      console.log('🔄 Chargement des ateliers depuis evenements...')
      
      // Utiliser la table evenements pour la cohérence
      // Trier par created_at décroissant pour afficher les ateliers récents en premier
      const { data, error } = await supabase
        .from('evenements')
        .select('*')
        .eq('type_evenement', 'atelier')
        .eq('visible_inscription', true)
        .in('statut', ['planifie', 'en_cours', 'termine'])
        .order('date_debut', { ascending: false })

      if (error) {
        console.error('❌ Erreur chargement ateliers:', error)
        throw error
      }
      
      console.log('✅ Ateliers chargés:', data)
      
      // Debug: vérifier les valeurs de capacité
      if (data && data.length > 0) {
        console.log('🔍 Premier atelier debug (inscription):', {
          id: data[0].id,
          titre: data[0].titre,
          capacite_maximale: data[0].capacite_maximale,
          capacite_actuelle: data[0].capacite_actuelle,
          visible_inscription: data[0].visible_inscription
        });
      }
      
      const list = data || []
      const counts = await compterInscriptionsActives(
        supabase,
        list.map((a: Atelier) => a.id)
      )
      const withCounts = appliquerComptesInscriptions(list, counts)
      withCounts.sort((a: Atelier, b: Atelier) => {
        const aPasse = isAtelierDatePassee(a.date_debut, a.date_fin) ? 1 : 0
        const bPasse = isAtelierDatePassee(b.date_debut, b.date_fin) ? 1 : 0
        if (aPasse !== bPasse) return aPasse - bPasse
        return new Date(b.date_debut).getTime() - new Date(a.date_debut).getTime()
      })
      setAteliers(withCounts)
    } catch (err: any) {
      console.error('❌ Erreur chargement ateliers:', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Filtrer les filières selon le pôle sélectionné
  const filieresFiltered = React.useMemo(() => {
    if (!formData.pole) return []
    const pole = poles.find(p => p.nom === formData.pole)
    return pole ? filieres.filter(f => f.pole_id === pole.id) : []
  }, [formData.pole, poles, filieres])

  // Filtrer les ateliers
  const filteredAteliers = React.useMemo(() => {
    return ateliers.filter(atelier => {
      const matchesSearch = searchTerm === '' || 
        atelier.titre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (atelier.description && atelier.description.toLowerCase().includes(searchTerm.toLowerCase()))
      
      const matchesPole = !filterPole || atelier.pole === filterPole
      const matchesFiliere = !filterFiliere || atelier.filliere === filterFiliere

      return matchesSearch && matchesPole && matchesFiliere
    })
  }, [ateliers, searchTerm, filterPole, filterFiliere])

  const nAteliersFaits = React.useMemo(
    () => ateliers.filter((a) => isAtelierDatePassee(a.date_debut, a.date_fin)).length,
    [ateliers]
  )
  const nAteliersOuverts = React.useMemo(
    () => ateliers.filter((a) => peutSInscrireAtelier(a)).length,
    [ateliers]
  )

  // S'inscrire à un atelier
  const handleInscription = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      // Validation des champs obligatoires
      if (!formData.nom || !formData.email || !formData.pole || !formData.filliere) {
        throw new Error('Veuillez remplir tous les champs obligatoires')
      }

      // Validation de l'email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(formData.email)) {
        throw new Error('Veuillez entrer une adresse email valide')
      }

      // Validation du nom (au moins 2 caractères)
      if (formData.nom.trim().length < 2) {
        throw new Error('Le nom doit contenir au moins 2 caractères')
      }

      if (isAtelierDatePassee(selectedAtelier!.date_debut, selectedAtelier!.date_fin)) {
        throw new Error('Les inscriptions sont closes : cet atelier est déjà passé.')
      }

      const res = await fetch('/api/ateliers/inscription/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          atelier_id: selectedAtelier!.id,
          nom: formData.nom.trim(),
          email: formData.email.trim().toLowerCase(),
          pole: formData.pole,
          filliere: formData.filliere,
          telephone: formData.telephone?.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Une erreur est survenue lors de l\'inscription')
      }

      setInscriptionSuccess(true)
      setFormData({
        nom: '',
        email: '',
        pole: '',
        filliere: '',
        telephone: ''
      })
      
      await loadAteliers()
    } catch (err: any) {
      // Gestion des erreurs avec messages clairs pour mobile
      let errorMessage = 'Une erreur est survenue lors de l\'inscription'
      
      if (err.message) {
        errorMessage = err.message
      } else if (err.error?.message) {
        errorMessage = err.error.message
      } else if (typeof err === 'string') {
        errorMessage = err
      }
      
      // Messages d'erreur spécifiques pour les problèmes courants
      if (errorMessage.includes('check constraint')) {
        errorMessage = 'Erreur technique. Veuillez réessayer ou contacter le support.'
      } else if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
        errorMessage = 'Problème de connexion. Vérifiez votre connexion internet et réessayez.'
      } else if (errorMessage.includes('session') || errorMessage.includes('auth')) {
        errorMessage = 'Session expirée. Veuillez rafraîchir la page et réessayer.'
      }
      
      setError(errorMessage)
      console.error('Erreur inscription atelier:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleAnnulation = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!atelierAAnnuler) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/ateliers/inscription/annuler/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          atelier_id: atelierAAnnuler.id,
          nom: annulForm.nom,
          email: annulForm.email,
          motif: annulForm.motif,
          commentaire: annulForm.commentaire,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Annulation impossible')
      setAnnulationOk(true)
      setAnnulForm({ nom: '', email: '', motif: 'empechement', commentaire: '' })
      await loadAteliers()
    } catch (err: any) {
      setError(err.message || 'Annulation impossible')
    } finally {
      setSubmitting(false)
    }
  }

  // Ouvrir le formulaire d'inscription
  const openInscriptionForm = (atelier: Atelier) => {
    if (isAtelierDatePassee(atelier.date_debut, atelier.date_fin)) {
      setError('Les inscriptions sont closes : cet atelier est déjà passé.')
      return
    }
    if (isAtelierComplet(atelier.capacite_maximale, atelier.capacite_actuelle)) {
      setError('Cet atelier est complet. Aucune place disponible.')
      return
    }
    
    setSelectedAtelier(atelier)
    setShowInscriptionForm(true)
    setInscriptionSuccess(false)
    setError(null)
  }

  // Fermer le formulaire
  const closeInscriptionForm = () => {
    setShowInscriptionForm(false)
    setSelectedAtelier(null)
    setInscriptionSuccess(false)
    setError(null)
  }

  // Obtenir le statut de l'atelier
  const getAtelierStatus = (atelier: Atelier) => {
    if (isAtelierDatePassee(atelier.date_debut, atelier.date_fin)) {
      return { text: 'Non disponible pour inscription', bg: '#EEF2F4', color: ENT_MUTED }
    }
    if (isAtelierComplet(atelier.capacite_maximale, atelier.capacite_actuelle)) {
      return { text: 'Complet', bg: '#FFF6E5', color: ENT_ORANGE }
    }
    if (atelier.statut === 'planifie') {
      return { text: 'Places disponibles', bg: ENT_BANNER, color: ENT_TEAL }
    }
    return { text: 'Planifié', bg: ENT_BANNER, color: ENT_NAVY }
  }

  const fieldClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-base outline-none transition focus:border-[#1AA7A3] focus:ring-2 focus:ring-[#1AA7A3]/20'

  useEffect(() => {
    loadAteliers()
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-12 w-12 animate-spin" style={{ color: ENT_TEAL }} />
          <p className="text-lg" style={{ color: ENT_MUTED }}>Chargement des ateliers…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-white">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 55% 40% at 90% 0%, rgba(229,246,248,0.95), transparent 55%), radial-gradient(ellipse 35% 30% at 0% 0%, rgba(26,167,163,0.08), transparent 50%)',
        }}
      />
      <div className="relative z-10">
        <header className="border-b border-slate-100">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 px-4 py-5 sm:justify-between sm:px-6">
            <CopSpacePublicMark size="md" />
            <p className="text-[11px] font-medium uppercase tracking-wide sm:text-xs" style={{ color: ENT_TEAL }}>
              Espace ateliers
            </p>
          </div>
        </header>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold" style={{ color: ENT_TEAL }}>
            CMC Souss-Massa · Centre d’Orientation Professionnelle (COP)
          </p>
          <h1 className="mt-2 max-w-3xl text-[1.7rem] font-bold leading-tight sm:text-4xl" style={{ color: ENT_TEAL }}>
            Inscrivez-vous aux ateliers
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed" style={{ color: ENT_MUTED }}>
            Choisissez un atelier, réservez votre place.
          </p>

          <div className="cop-banner mt-8 mb-6 flex flex-wrap items-center justify-between px-5 py-4">
            <p className="font-semibold" style={{ color: ENT_NAVY }}>
              {nAteliersFaits} atelier{nAteliersFaits > 1 ? 's' : ''} réalisé{nAteliersFaits > 1 ? 's' : ''}
              {nAteliersOuverts > 0
                ? ` · ${nAteliersOuverts} ouvert${nAteliersOuverts > 1 ? 's' : ''} à l’inscription`
                : ''}
            </p>
            <button
              type="button"
              onClick={loadAteliers}
              className="mt-2 inline-flex items-center rounded-full border-2 bg-white px-4 py-2 text-sm font-semibold sm:mt-0"
              style={{ borderColor: ENT_NAVY, color: ENT_NAVY }}
            >
              Actualiser
            </button>
          </div>

          <div className="space-y-4">
            {filteredAteliers.length === 0 ? (
              <div className="cop-card px-8 py-16 text-center">
                <BookOpen className="mx-auto mb-4 h-12 w-12" style={{ color: ENT_TEAL }} />
                <h3 className="text-xl font-semibold" style={{ color: ENT_NAVY }}>Aucun atelier disponible</h3>
                <p className="mt-2" style={{ color: ENT_MUTED }}>
                  {searchTerm || filterPole || filterFiliere 
                    ? 'Aucun atelier ne correspond à vos critères de recherche.'
                    : 'Aucun atelier n\'est actuellement disponible pour inscription.'
                  }
                </p>
              </div>
            ) : (
              filteredAteliers.map(atelier => {
                const status = getAtelierStatus(atelier)
                const canInscrire = peutSInscrireAtelier(atelier)
                const datePassee = isAtelierDatePassee(atelier.date_debut, atelier.date_fin)
                const peutNoter = peutNoterAtelier(atelier)
                return (
                  <article key={atelier.id} className="cop-card overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-stretch">
                      <div className="min-w-0 flex-1 px-5 py-4">
                        <span
                          className="mb-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold"
                          style={{ backgroundColor: status.bg, color: status.color }}
                        >
                          {status.text}
                        </span>
                        <h3 className="text-xl font-semibold" style={{ color: ENT_NAVY }}>
                          {atelier.titre}
                        </h3>
                        {atelier.description && (
                          <p className="mt-2 line-clamp-2 text-sm" style={{ color: ENT_MUTED }}>
                            {atelier.description}
                          </p>
                        )}
                        <div className="mt-3 space-y-1.5 text-sm" style={{ color: ENT_NAVY }}>
                          <p className="flex items-center">
                            <Calendar className="mr-2 h-4 w-4" style={{ color: ENT_TEAL }} />
                            {formatDateAtelier(atelier.date_debut)}
                          </p>
                          <p className="flex items-center">
                            <Clock className="mr-2 h-4 w-4" style={{ color: ENT_TEAL }} />
                            {formatCreneauAtelier(atelier.date_debut, atelier.date_fin)}
                          </p>
                          <p className="flex items-center">
                            <MapPin className="mr-2 h-4 w-4" style={{ color: ENT_TEAL }} />
                            {atelier.lieu}
                          </p>
                          <p className="flex items-center">
                            <Users className="mr-2 h-4 w-4" style={{ color: ENT_TEAL }} />
                            {atelier.capacite_actuelle || 0} / {atelier.capacite_maximale || 'N/A'} places
                          </p>
                          {atelier.animateur_nom && (
                            <p className="flex items-center">
                              <User className="mr-2 h-4 w-4" style={{ color: ENT_TEAL }} />
                              {atelier.animateur_nom}
                              {atelier.animateur_role ? ` (${atelier.animateur_role})` : ''}
                            </p>
                          )}
                          {atelier.pole && (
                            <p className="flex items-center">
                              <Target className="mr-2 h-4 w-4" style={{ color: ENT_TEAL }} />
                              {atelier.pole}{atelier.filliere ? ` · ${atelier.filliere}` : ''}
                            </p>
                          )}
                        </div>
                        <div className="mt-3 flex flex-wrap">
                          {!datePassee && (
                            <button
                              type="button"
                              onClick={() => {
                                setAnnulationOk(false)
                                setError(null)
                                setAtelierAAnnuler(atelier)
                              }}
                              className="mr-2 mb-2 rounded-full border-2 bg-white px-4 py-2 text-sm font-semibold"
                              style={{ borderColor: ENT_NAVY, color: ENT_NAVY }}
                            >
                              Annuler l’inscription
                            </button>
                          )}
                          {peutNoter && (
                            <button
                              type="button"
                              onClick={() => setAtelierANoter(atelier)}
                              className="mb-2 rounded-full border-2 bg-white px-4 py-2 text-sm font-semibold"
                              style={{ borderColor: ENT_ORANGE, color: ENT_ORANGE }}
                            >
                              Noter l’atelier
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openInscriptionForm(atelier)}
                        disabled={!canInscrire}
                        className="flex w-full shrink-0 flex-col items-center justify-center px-4 py-6 text-lg font-bold sm:w-[220px] xl:w-[250px]"
                        style={{
                          backgroundColor: canInscrire ? ENT_TEAL : '#C5D4DA',
                          color: '#fff',
                          minHeight: 88,
                          cursor: canInscrire ? 'pointer' : 'not-allowed',
                        }}
                      >
                        <ArrowRight className="mb-1 h-5 w-5" />
                        {canInscrire ? "S'inscrire" : datePassee ? 'Clôturé' : 'Complet'}
                      </button>
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Modal Formulaire d'inscription */}
      {showInscriptionForm && selectedAtelier && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto"
          style={{ backgroundColor: 'rgba(27, 58, 95, 0.48)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeInscriptionForm()
          }}
        >
          <div className="cop-card relative mx-auto my-6 w-[95%] max-w-2xl overflow-hidden md:max-w-3xl">
            <div className="h-1.5 w-full" style={{ backgroundColor: ENT_TEAL }} />
            <div className="p-6">
              {inscriptionSuccess ? (
                <div className="py-6 text-center">
                  <CheckCircle className="mx-auto mb-4 h-16 w-16" style={{ color: ENT_TEAL }} />
                  <h3 className="mb-3 text-2xl font-bold" style={{ color: ENT_NAVY }}>Inscription confirmée</h3>
                  <p className="mb-8" style={{ color: ENT_MUTED }}>
                    Votre inscription à l&apos;atelier <strong style={{ color: ENT_NAVY }}>&quot;{selectedAtelier.titre}&quot;</strong> a été enregistrée.
                  </p>
                  <button
                    onClick={closeInscriptionForm}
                    className="rounded-full px-8 py-3 font-semibold text-white"
                    style={{ backgroundColor: ENT_TEAL }}
                  >
                    Fermer
                  </button>
                </div>
              ) : (
                <>
                  <div className="mb-5 flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: ENT_TEAL }}>Inscription atelier</p>
                      <h2 className="mt-1 text-2xl font-bold" style={{ color: ENT_NAVY }}>S&apos;inscrire</h2>
                    </div>
                    <button
                      type="button"
                      onClick={closeInscriptionForm}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                      style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}
                    >
                      <XCircle className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="cop-banner mb-6 px-4 py-3">
                    <h3 className="font-semibold" style={{ color: ENT_NAVY }}>{selectedAtelier.titre}</h3>
                    <div className="mt-2 space-y-1 text-sm" style={{ color: ENT_MUTED }}>
                      <p>{formatDateAtelier(selectedAtelier.date_debut)} · {formatCreneauAtelier(selectedAtelier.date_debut, selectedAtelier.date_fin)}</p>
                      <p>{selectedAtelier.lieu}</p>
                      <p>{selectedAtelier.capacite_actuelle || 0} / {selectedAtelier.capacite_maximale || 'N/A'} places</p>
                      {selectedAtelier.animateur_nom && <p>{selectedAtelier.animateur_nom}</p>}
                    </div>
                  </div>

                  {error && (
                    <div className="mb-6 rounded-xl px-4 py-3 text-sm" style={{ backgroundColor: '#FDECEC', color: '#9B2C2C' }}>
                      <AlertCircle className="mr-2 inline h-4 w-4" />
                      {error}
                    </div>
                  )}

                  <form onSubmit={handleInscription} className="space-y-4">
                    <div className="rounded-2xl p-5" style={{ backgroundColor: ENT_BANNER }}>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                          Nom complet <span style={{ color: ENT_ORANGE }}>*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.nom}
                          onChange={(e) => setFormData(prev => ({ ...prev, nom: e.target.value }))}
                          className={fieldClass}
                          placeholder="Votre nom complet"
                          required
                          autoComplete="name"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                          Email <span style={{ color: ENT_ORANGE }}>*</span>
                        </label>
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                          className={fieldClass}
                          placeholder="votre.email@exemple.com"
                          required
                          autoComplete="email"
                          inputMode="email"
                        />
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                          Téléphone
                        </label>
                        <input
                          type="tel"
                          value={formData.telephone}
                          onChange={(e) => setFormData(prev => ({ ...prev, telephone: e.target.value }))}
                          className={fieldClass}
                          placeholder="06 12 34 56 78"
                          autoComplete="tel"
                          inputMode="tel"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                          Pôle <span style={{ color: ENT_ORANGE }}>*</span>
                        </label>
                        <select
                          value={formData.pole}
                          onChange={(e) => setFormData(prev => ({ 
                            ...prev, 
                            pole: e.target.value,
                            filliere: ''
                          }))}
                          className={fieldClass}
                          required
                        >
                          <option value="">Sélectionnez un pôle</option>
                          {poles.filter(p => p.actif).map(pole => (
                            <option key={pole.id} value={pole.nom}>{pole.nom}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mt-4">
                      <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                        Filière <span style={{ color: ENT_ORANGE }}>*</span>
                      </label>
                      <select
                        value={formData.filliere}
                        onChange={(e) => setFormData(prev => ({ ...prev, filliere: e.target.value }))}
                        className={`${fieldClass} disabled:bg-slate-50`}
                        disabled={!formData.pole}
                        required
                      >
                        <option value="">
                          {formData.pole ? 'Sélectionnez une filière' : 'Sélectionnez d\'abord un pôle'}
                        </option>
                        {filieresFiltered.map(filiere => (
                          <option key={filiere.id} value={filiere.nom}>{filiere.nom}</option>
                        ))}
                      </select>
                    </div>
                    </div>

                    <div className="flex flex-col pt-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={closeInscriptionForm}
                        className="mb-3 min-h-[52px] flex-1 rounded-full border-2 bg-white px-6 py-3 font-semibold sm:mb-0 sm:mr-3"
                        style={{ borderColor: ENT_NAVY, color: ENT_NAVY }}
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex min-h-[52px] flex-1 items-center justify-center rounded-full px-8 py-3 font-semibold text-white disabled:opacity-50"
                        style={{ backgroundColor: ENT_TEAL }}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Inscription en cours…
                          </>
                        ) : (
                          <>
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Confirmer l&apos;inscription
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {atelierAAnnuler && (
        <div className="fixed inset-0 z-50 overflow-y-auto p-4" style={{ backgroundColor: 'rgba(27, 58, 95, 0.48)' }}>
          <div className="cop-card mx-auto my-4 w-full max-w-lg overflow-hidden">
            <div className="h-1.5 w-full" style={{ backgroundColor: ENT_TEAL }} />
            <div className="p-6">
              {annulationOk ? (
                <div className="text-center">
                  <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-3" />
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Inscription annulée</h3>
                  <p className="text-gray-600 mb-6">Une place a été libérée sur « {atelierAAnnuler.titre} ».</p>
                  <button
                    type="button"
                    onClick={() => {
                      setAtelierAAnnuler(null)
                      setAnnulationOk(false)
                      setError(null)
                    }}
                    className="rounded-full px-6 py-2 font-semibold text-white"
                    style={{ backgroundColor: ENT_TEAL }}
                  >
                    Fermer
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">Annuler l’inscription</h2>
                      <p className="text-sm text-gray-600 mt-1">{atelierAAnnuler.titre}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAtelierAAnnuler(null)
                        setError(null)
                      }}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <XCircle className="w-6 h-6" />
                    </button>
                  </div>
                  <p className="text-sm text-gray-600 mb-4">
                    Saisissez le nom et l’e-mail utilisés à l’inscription. Motifs possibles : empêchement,
                    changement d’emploi du temps, difficulté d’accès.
                  </p>
                  {error && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                      {error}
                    </div>
                  )}
                  <form onSubmit={handleAnnulation} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Nom complet *</label>
                      <input
                        required
                        value={annulForm.nom}
                        onChange={(e) => setAnnulForm((p) => ({ ...p, nom: e.target.value }))}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">E-mail *</label>
                      <input
                        required
                        type="email"
                        value={annulForm.email}
                        onChange={(e) => setAnnulForm((p) => ({ ...p, email: e.target.value }))}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Motif *</label>
                      <select
                        value={annulForm.motif}
                        onChange={(e) => setAnnulForm((p) => ({ ...p, motif: e.target.value }))}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      >
                        <option value="empechement">Empêchement</option>
                        <option value="emploi_du_temps">Changement d’emploi du temps</option>
                        <option value="acces">Difficulté d’accès</option>
                        <option value="autre">Autre</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Commentaire (facultatif)</label>
                      <textarea
                        value={annulForm.commentaire}
                        onChange={(e) => setAnnulForm((p) => ({ ...p, commentaire: e.target.value }))}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                        rows={2}
                      />
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAtelierAAnnuler(null)
                          setError(null)
                        }}
                        className="flex-1 px-4 py-2 rounded-lg bg-gray-100 text-gray-700 font-semibold"
                      >
                        Fermer
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex-1 px-4 py-2 rounded-lg bg-gray-800 text-white font-semibold disabled:opacity-50"
                      >
                        {submitting ? 'Annulation…' : 'Confirmer l’annulation'}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {atelierANoter && (
        <AtelierNotationModal
          atelierId={atelierANoter.id}
          atelierTitre={atelierANoter.titre}
          onClose={() => setAtelierANoter(null)}
        />
      )}
     </div>
   )
}