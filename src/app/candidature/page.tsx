'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useSettings } from '@/hooks/useSettings'
import { 
  User, Mail, Phone, FileText, 
  Building2, Send, CheckCircle, X,
  AlertCircle, AlertTriangle, Loader2, Target, GraduationCap, CalendarDays
} from 'lucide-react'
import type { OffrePublique } from '@/lib/candidatureOffres'
import { isJobDayDemande, mentionJobDayCarte } from '@/lib/jobDayDemande'
import { CopSpacePublicMark } from '@/components/CopSpacePublicMark'
import { CandidatureOffresVitrine } from '@/components/CandidatureOffresVitrine'
import { ENT_BANNER, ENT_BODY, ENT_MUTED, ENT_NAVY, ENT_ORANGE, ENT_TEAL } from '@/lib/espaceEntreprisesTheme'

interface FormData {
  nom: string
  prenom: string
  email: string
  telephone: string
  // Nouvelle étape CMC
  est_cmc: boolean | null // null = pas encore défini, true = stagiaire/lauréat CMC, false = externe
  pole_id: string
  filiere_id: string
  demande_id: string
  profil_selectionne: string
  cv_file: File | null
}

export default function CandidaturePage() {
  const { poles, filieres } = useSettings()
  const [demandes, setDemandes] = useState<OffrePublique[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [alreadyAppliedMessage, setAlreadyAppliedMessage] = useState<string | null>(null)
  const [error, setError] = useState('')
  
  const [formData, setFormData] = useState<FormData>({
    nom: '',
    prenom: '',
    email: '',
    telephone: '',
    est_cmc: null, // Nouvelle étape CMC
    pole_id: '',
    filiere_id: '',
    demande_id: '',
    profil_selectionne: '',
    cv_file: null
  })

  // Charger les demandes d'entreprises en statut "en attente" ou "en cours"
  const loadDemandes = useCallback(async () => {
    try {
      setLoading(true)

      const res = await fetch('/api/candidature/offres', { cache: 'no-store' })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Erreur lors du chargement des offres')
      }

      setDemandes(data.offres ?? [])
    } catch (err: unknown) {
      console.error('Erreur chargement demandes:', err)
      setError('Erreur lors du chargement des offres')
    } finally {
      setLoading(false)
    }
  }, [])

  // Obtenir le nom d'un pôle (mémorisé)
  const getPoleName = useCallback((poleId: string) => {
    return poles.find(p => p.id === poleId)?.nom || 'Pôle inconnu'
  }, [poles])

  // Obtenir le nom d'une filière (mémorisé)
  const getFiliereName = useCallback((filiereId: string) => {
    return filieres.find(f => f.id === filiereId)?.nom || 'Filière inconnue'
  }, [filieres])

  // Filtrer les filières par pôle sélectionné
  const filteredFilieres = useMemo(() => {
    if (!formData.pole_id) return filieres
    return filieres.filter(f => f.pole_id === formData.pole_id)
  }, [filieres, formData.pole_id])

  const offreChoisie = useMemo(() => {
    if (!formData.profil_selectionne) return null
    const [demandeId, profilRaw] = formData.profil_selectionne.split('_')
    const demande = demandes.find((d) => d.id === demandeId)
    if (!demande) return null
    const idx = parseInt(profilRaw, 10)
    const profil = Number.isNaN(idx) ? undefined : demande.profils?.[idx]
    return {
      poste: profil?.poste_intitule || demande.poste_recherche || 'Poste à définir',
      entreprise: demande.entreprise_nom || demande.nom_entreprise || '',
      reference: demande.reference || '',
      jobDayMention: isJobDayDemande(demande) ? mentionJobDayCarte(demande.evenement_date) : null,
    }
  }, [formData.profil_selectionne, demandes])

  const closeForm = () => {
    setFormData((prev) => ({ ...prev, demande_id: '', profil_selectionne: '' }))
    setError('')
  }

  const fieldClass =
    'w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-base outline-none transition focus:border-[#1AA7A3] focus:ring-2 focus:ring-[#1AA7A3]/20'

  // Réinitialiser la filière quand le pôle change
  const handlePoleChange = (poleId: string) => {
    setFormData(prev => ({ 
      ...prev, 
      pole_id: poleId,
      filiere_id: '' // Réinitialiser la filière
    }))
  }

  // Gérer la sélection d'une demande
  const handleSelectDemande = (demande: OffrePublique, profilIndex: number) => {
    setFormData(prev => ({
      ...prev,
      demande_id: demande.id,
      profil_selectionne: `${demande.id}_${profilIndex}`
    }))
  }

  // Gérer le changement de fichier CV
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setFormData(prev => ({ ...prev, cv_file: file }))
  }

  // Gérer la soumission du formulaire
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validation CMC
    if (formData.est_cmc === null) {
      setError('Veuillez indiquer si vous êtes stagiaire/lauréat CMC ou candidat externe')
      return
    }
    
    // Validation pôle/filière pour les CMC
    if (formData.est_cmc === true && (!formData.pole_id || !formData.filiere_id)) {
      setError('Veuillez sélectionner votre pôle et filière CMC')
        return
      }
      
    if (!formData.cv_file) {
      setError('Veuillez sélectionner un fichier CV')
        return
      }
      
      setSubmitting(true)
    setError('')

    try {
      // 1. Upload du CV vers le bucket cv-stagiaires
      const filePath = `candidatures/${Date.now()}_${formData.cv_file.name}`
      const { error: uploadError } = await supabase.storage
        .from('cv-stagiaires') // Bucket dédié aux CV
        .upload(filePath, formData.cv_file)

      if (uploadError) throw uploadError

      const { data: publicUrlData } = supabase.storage
        .from('cv-stagiaires') // Bucket dédié aux CV
        .getPublicUrl(filePath)

      // 2. Récupérer les détails de la demande et du profil
      const [demandeId, profilIndex] = formData.profil_selectionne.split('_')
      const demande = demandes.find(d => d.id === demandeId)
      
      if (!demande) {
        throw new Error('Demande introuvable')
      }

      // 3. Préparer les données selon le type de demande (structure conforme à la table)
      let candidatureData: any = {
        // demande_cv_id sera null car nous n'avons pas d'UUID valide
        demande_cv_id: null,
         date_candidature: new Date().toISOString().split('T')[0],
        source_offre: 'Site web',
         statut_candidature: 'envoye',
        cv_url: publicUrlData.publicUrl,
         nom: formData.nom,
         prenom: formData.prenom,
         email: formData.email,
         telephone: formData.telephone,
        type_contrat: 'cv',
        // Nouveau champ CMC
        est_cmc: formData.est_cmc,
        pole_id: formData.pole_id || null,
        filiere_id: formData.filiere_id || null
        // created_at et updated_at sont gérés automatiquement par Supabase
      }

      if (demande.source === 'entreprises' && demande.profils.length > 0) {
        // Demande avec profils détaillés
        const profilIndexNum = parseInt(profilIndex)
        const profil = demande.profils[profilIndexNum]
        if (!profil) {
          throw new Error('Profil introuvable')
        }
        candidatureData = {
          ...candidatureData,
          entreprise_nom: demande.entreprise_nom,
          poste: profil.poste_intitule,
          type_contrat: profil.type_contrat,
          // Nouveaux champs pour organiser par demande et poste
          demande_entreprise_id: demande.id,
          poste_index: profilIndexNum
        }
      } else {
        // Demande CV simple
        candidatureData = {
          ...candidatureData,
          entreprise_nom: demande.nom_entreprise || demande.entreprise_nom,
          poste: demande.poste_recherche || 'Poste à définir',
          type_contrat: 'À définir',
          // Pour les demandes CV, on peut aussi lier si c'est une demande_entreprise
          demande_entreprise_id: demande.id || null,
          poste_index: null
        }
      }

      // 4. Insérer la candidature via API route (contourne RLS)
      const response = await fetch('/api/candidatures', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(candidatureData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        if (response.status === 409 && errorData.message) {
          setAlreadyAppliedMessage(errorData.message)
          setSuccess(true)
          return
        }
        throw new Error(errorData.error || 'Erreur lors de l\'enregistrement')
      }

      const result = await response.json()
      
      setAlreadyAppliedMessage(null)
      setSuccess(true)
      setFormData({
        nom: '',
        prenom: '',
        email: '',
        telephone: '',
        est_cmc: null, // Nouvelle étape CMC
        pole_id: '',
        filiere_id: '',
        demande_id: '',
        profil_selectionne: '',
        cv_file: null
      })
      
    } catch (err: any) {
      console.error('Erreur soumission candidature:', err)
      setError('Erreur lors de l\'envoi de votre candidature: ' + err.message)
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    loadDemandes()
    
    // Rafraîchissement automatique toutes les 30 secondes
    const interval = setInterval(() => {
      loadDemandes()
    }, 30000)
    
    return () => clearInterval(interval)
  }, [loadDemandes])

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-4">
        <div className="cop-card relative w-full max-w-lg overflow-hidden p-8 text-center">
          <div className="relative z-10">
            {alreadyAppliedMessage ? (
              <>
                <AlertTriangle className="mx-auto mb-6 h-16 w-16" style={{ color: ENT_ORANGE }} />
                <h2 className="mb-4 text-3xl font-semibold" style={{ color: ENT_NAVY }}>Candidature déjà enregistrée</h2>
                <div className="cop-banner mb-6 p-4">
                  <p className="text-lg font-medium" style={{ color: ENT_NAVY }}>{alreadyAppliedMessage}</p>
                  <p className="mt-2 text-sm" style={{ color: ENT_MUTED }}>
                    Inutile de renvoyer votre CV pour cette offre. Notre équipe COP dispose déjà de votre dossier.
                  </p>
                </div>
              </>
            ) : (
              <>
                <CheckCircle className="mx-auto mb-6 h-16 w-16" style={{ color: ENT_TEAL }} />
                <h2 className="mb-4 text-3xl font-semibold" style={{ color: ENT_NAVY }}>Candidature transmise au COP</h2>
                <div className="cop-banner mb-6 p-4">
                  <p className="mb-2 text-lg font-medium" style={{ color: ENT_NAVY }}>
                    Votre candidature a été transmise au Centre d’Orientation Professionnelle
                  </p>
                  <p className="text-sm" style={{ color: ENT_MUTED }}>
                    Notre équipe examinera votre profil et vous contactera dans les plus brefs délais.
                  </p>
                </div>
              </>
            )}
            <div className="space-y-3">
              <button 
                onClick={() => {
                  setSuccess(false)
                  setAlreadyAppliedMessage(null)
                }}
                className="w-full rounded-full px-6 py-3 font-semibold text-white"
                style={{ backgroundColor: ENT_TEAL }}
              >
                Déposer une autre candidature
              </button>
              <button
                onClick={() => window.location.href = '/'}
                className="w-full rounded-full border-2 bg-white px-6 py-2.5 font-semibold"
                style={{ borderColor: ENT_NAVY, color: ENT_NAVY }}
              >
                Retour à l’accueil
              </button>
            </div>
          </div>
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
              Espace candidatures
            </p>
          </div>
        </header>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold" style={{ color: ENT_TEAL }}>
            CMC Souss-Massa · Centre d’Orientation Professionnelle (COP)
          </p>
          <h1 className="mt-2 max-w-3xl text-[1.7rem] font-bold leading-tight sm:text-4xl lg:text-[2.5rem]" style={{ color: ENT_TEAL }}>
            Les offres partenaires vous attendent
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed" style={{ color: ENT_MUTED }}>
            Choisissez le poste qui vous correspond, déposez votre CV. Le COP traite votre candidature.
          </p>
          <div className="mt-10">
            <CandidatureOffresVitrine
              demandes={demandes}
              loading={loading}
              selectedKey={formData.profil_selectionne}
              onSelect={handleSelectDemande}
              onRefresh={loadDemandes}
              getPoleName={getPoleName}
              getFiliereName={getFiliereName}
            />
          </div>
        </div>
        {formData.demande_id && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto"
            style={{ backgroundColor: 'rgba(27, 58, 95, 0.48)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeForm()
            }}
          >
            <div className="cop-card relative mx-auto my-4 w-[95%] max-w-2xl overflow-hidden sm:my-6 md:max-w-3xl xl:max-w-4xl">
              <div className="h-1.5 w-full" style={{ backgroundColor: ENT_TEAL }} />
              <div className="relative px-6 pb-2 pt-5 sm:px-8">
                <button
                  type="button"
                  onClick={closeForm}
                  className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}
                  aria-label="Fermer"
                >
                  <X className="h-5 w-5" />
                </button>
                <p className="text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
                  Candidature COP
                </p>
                <h3 className="mt-1 pr-10 text-2xl font-bold" style={{ color: ENT_NAVY }}>
                  Déposer votre candidature
                </h3>
                {offreChoisie && (
                  <div className="cop-banner mt-4 px-4 py-3">
                    {offreChoisie.reference && (
                      <p className="mb-2 inline-flex items-center rounded-full px-3 py-1 text-sm font-bold" style={{ backgroundColor: '#fff', color: ENT_NAVY }}>
                        <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: ENT_TEAL }}>
                          Réf.
                        </span>
                        {offreChoisie.reference}
                      </p>
                    )}
                    <p className="text-sm font-semibold" style={{ color: ENT_NAVY }}>
                      {offreChoisie.poste}
                    </p>
                    {offreChoisie.entreprise && (
                      <p className="mt-0.5 flex items-center text-sm" style={{ color: ENT_TEAL }}>
                        <Building2 className="mr-1.5 h-4 w-4" />
                        {offreChoisie.entreprise}
                      </p>
                    )}
                    {offreChoisie.jobDayMention && (
                      <p className="kiosk-jobday-badge mt-2 inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-white" style={{ backgroundColor: ENT_TEAL }}>
                        <CalendarDays className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                        {offreChoisie.jobDayMention}
                      </p>
                    )}
                    <p className="mt-1 text-xs" style={{ color: ENT_MUTED }}>
                      Le COP traite votre candidature.
                    </p>
                  </div>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 px-6 pb-6 pt-4 sm:px-8">
                  <div className="rounded-2xl p-5" style={{ backgroundColor: ENT_BANNER }}>
                    <h4 className="mb-4 flex items-center text-base font-semibold" style={{ color: ENT_NAVY }}>
                      <User className="mr-2 h-5 w-5" style={{ color: ENT_TEAL }} />
                      Informations personnelles
                    </h4>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                        <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                          Nom <span style={{ color: ENT_ORANGE }}>*</span>
                    </label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: ENT_MUTED }} />
                    <input
                      type="text"
                            value={formData.nom}
                            onChange={(e) => setFormData(prev => ({ ...prev, nom: e.target.value }))}
                      required
                            className={fieldClass}
                            placeholder="Votre nom de famille"
                    />
                  </div>
                      </div>
                  <div>
                        <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                          Prénom <span style={{ color: ENT_ORANGE }}>*</span>
                    </label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: ENT_MUTED }} />
                    <input
                      type="text"
                            value={formData.prenom}
                            onChange={(e) => setFormData(prev => ({ ...prev, prenom: e.target.value }))}
                      required
                            className={fieldClass}
                      placeholder="Votre prénom"
                    />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl p-5" style={{ backgroundColor: ENT_BANNER }}>
                    <h4 className="mb-4 flex items-center text-base font-semibold" style={{ color: ENT_NAVY }}>
                      <Mail className="mr-2 h-5 w-5" style={{ color: ENT_TEAL }} />
                      Contact
                    </h4>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                          Email <span style={{ color: ENT_ORANGE }}>*</span>
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: ENT_MUTED }} />
                          <input
                            type="email"
                            value={formData.email}
                            onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                            required
                            className={fieldClass}
                            placeholder="nom@exemple.com"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                          Téléphone
                        </label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: ENT_MUTED }} />
                          <input
                            type="tel"
                            value={formData.telephone}
                            onChange={(e) => setFormData(prev => ({ ...prev, telephone: e.target.value }))}
                            className={fieldClass}
                            placeholder="06 12 34 56 78"
                          />
                        </div>
                      </div>
                  </div>
                </div>

                  <div className="rounded-2xl p-5" style={{ backgroundColor: ENT_BANNER }}>
                    <h4 className="mb-1 flex items-center text-base font-semibold" style={{ color: ENT_NAVY }}>
                      <GraduationCap className="mr-2 h-5 w-5" style={{ color: ENT_TEAL }} />
                      Statut CMC
                    </h4>
                    <p className="mb-4 text-sm" style={{ color: ENT_BODY }}>
                      Êtes-vous stagiaire ou lauréat de la CMC SM ?
                    </p>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, est_cmc: true }))}
                          className="rounded-2xl border-2 bg-white p-4 text-left"
                          style={{
                            borderColor: formData.est_cmc === true ? ENT_TEAL : 'rgba(27,58,95,0.12)',
                            boxShadow: formData.est_cmc === true ? '0 0 0 3px rgba(26,167,163,0.15)' : undefined,
                          }}
                        >
                          <div className="font-semibold" style={{ color: ENT_NAVY }}>Oui, je suis CMC</div>
                          <div className="text-sm" style={{ color: ENT_MUTED }}>Stagiaire ou lauréat</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, est_cmc: false, pole_id: '', filiere_id: '' }))}
                          className="rounded-2xl border-2 bg-white p-4 text-left"
                          style={{
                            borderColor: formData.est_cmc === false ? ENT_TEAL : 'rgba(27,58,95,0.12)',
                            boxShadow: formData.est_cmc === false ? '0 0 0 3px rgba(26,167,163,0.15)' : undefined,
                          }}
                        >
                          <div className="font-semibold" style={{ color: ENT_NAVY }}>Non, je suis externe</div>
                          <div className="text-sm" style={{ color: ENT_MUTED }}>Candidat externe</div>
                        </button>
                      </div>
                </div>

                  {/* Sélection Pôle/Filière - Conditionnelle */}
                  {formData.est_cmc === true && (
                    <div className="rounded-2xl p-5" style={{ backgroundColor: ENT_BANNER }}>
                      <h4 className="mb-4 flex items-center text-base font-semibold" style={{ color: ENT_NAVY }}>
                        <Target className="mr-2 h-5 w-5" style={{ color: ENT_TEAL }} />
                        Formation CMC
                      </h4>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                          <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                            Pôle <span style={{ color: ENT_ORANGE }}>*</span>
                    </label>
                          <div className="relative">
                            <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: ENT_MUTED }} />
                    <select
                              value={formData.pole_id}
                              onChange={(e) => handlePoleChange(e.target.value)}
                      required
                              className={`${fieldClass} appearance-none`}
                    >
                              <option value="">Sélectionner un pôle</option>
                      {poles.map((pole) => (
                        <option key={pole.id} value={pole.id}>
                          {pole.nom}
                        </option>
                      ))}
                    </select>
                  </div>
                        </div>
                  <div>
                          <label className="mb-1.5 block text-sm font-semibold" style={{ color: ENT_NAVY }}>
                            Filière <span style={{ color: ENT_ORANGE }}>*</span>
                    </label>
                          <div className="relative">
                            <GraduationCap className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: ENT_MUTED }} />
                    <select
                              value={formData.filiere_id}
                              onChange={(e) => setFormData(prev => ({ ...prev, filiere_id: e.target.value }))}
                      required
                      disabled={!formData.pole_id}
                              className={`${fieldClass} appearance-none disabled:cursor-not-allowed disabled:bg-slate-50`}
                    >
                              <option value="">
                                {formData.pole_id ? "Sélectionner une filière" : "Sélectionnez d'abord un pôle"}
                              </option>
                      {filteredFilieres.map((filiere) => (
                        <option key={filiere.id} value={filiere.id}>
                          {filiere.nom}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                  </div>
                </div>
                  )}

                  {/* Message pour candidats externes */}
                  {formData.est_cmc === false && (
                    <div className="cop-banner px-4 py-3">
                      <p className="text-sm" style={{ color: ENT_BODY }}>
                        Candidat externe : vous pouvez déposer votre CV sans renseigner de formation CMC.
                      </p>
                    </div>
                  )}

                  <div className="rounded-2xl p-5" style={{ backgroundColor: ENT_BANNER }}>
                    <h4 className="mb-3 flex items-center text-base font-semibold" style={{ color: ENT_NAVY }}>
                      <FileText className="mr-2 h-5 w-5" style={{ color: ENT_TEAL }} />
                      CV (PDF) <span className="ml-1" style={{ color: ENT_ORANGE }}>*</span>
                    </h4>
                    <label
                      className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed bg-white px-4 py-6 text-center"
                      style={{ borderColor: formData.cv_file ? ENT_TEAL : 'rgba(26,167,163,0.35)' }}
                    >
                    <input
                      type="file"
                      accept=".pdf"
                          onChange={handleFileChange}
                      required
                      className="sr-only"
                    />
                      <FileText className="mb-2 h-8 w-8" style={{ color: ENT_TEAL }} />
                      <span className="text-sm font-semibold" style={{ color: ENT_NAVY }}>
                        {formData.cv_file ? formData.cv_file.name : 'Choisir un fichier PDF'}
                      </span>
                      <span className="mt-1 text-xs" style={{ color: ENT_MUTED }}>
                        PDF uniquement · 10 Mo max
                      </span>
                    </label>
                </div>

                  {error && (
                    <div className="rounded-xl px-4 py-3 text-sm" style={{ backgroundColor: '#FDECEC', color: '#9B2C2C' }} role="alert">
                      <AlertCircle className="mr-2 inline h-4 w-4" />
                      {error}
                  </div>
                  )}

                  <div className="flex flex-col pt-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={closeForm}
                        className="mb-3 min-h-[52px] flex-1 rounded-full border-2 bg-white px-6 py-3 text-base font-semibold sm:mb-0 sm:mr-3"
                        style={{ borderColor: ENT_NAVY, color: ENT_NAVY }}
                      >
                        Annuler
                      </button>
                <button
                  type="submit"
                        disabled={submitting}
                        className="flex min-h-[52px] flex-1 items-center justify-center rounded-full px-6 py-3 text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                        style={{ backgroundColor: ENT_TEAL }}
                >
                        {submitting ? (
                    <>
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            Envoi en cours...
                    </>
                  ) : (
                    <>
                            <Send className="mr-2 h-5 w-5" />
                      Envoyer ma candidature
                    </>
                  )}
                </button>
                  </div>
                    <p className="text-center text-xs" style={{ color: ENT_MUTED }}>
                      En envoyant, vous confirmez que les informations sont exactes.
                    </p>
              </form>
            </div>
          </div>
        )}
        
      </div>
    </div>
  )
}

