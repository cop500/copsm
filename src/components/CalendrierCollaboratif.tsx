'use client'

import React, { useState, useEffect } from 'react'
import { Plus, Trash2, Clock, User, ChevronLeft, ChevronRight, Grid, CalendarDays, X, MapPin } from 'lucide-react'
import { useCalendrierCollaboratif, CalendrierEvent } from '@/hooks/useCalendrierCollaboratif'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { PlanningVisitesJpo } from '@/components/PlanningVisitesJpo'
import {
  ENT_BANNER,
  ENT_BODY,
  ENT_MUTED,
  ENT_NAVY,
  ENT_ORANGE,
  ENT_TEAL,
} from '@/lib/espaceEntreprisesTheme'

type ViewMode = 'month' | 'week'

interface UserProfile {
  id: string
  nom: string
  prenom: string
  email: string
  role: string
}

const CalendrierCollaboratif: React.FC = () => {
  const { events, loading, createEvent, updateEvent, deleteEvent, loadEvents } = useCalendrierCollaboratif()
  const { user } = useAuth()
  const [viewMode, setViewMode] = useState<ViewMode>('month')
  const [currentDate, setCurrentDate] = useState(new Date())
  const [showModal, setShowModal] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [editingEvent, setEditingEvent] = useState<CalendrierEvent | null>(null)
  const [users, setUsers] = useState<UserProfile[]>([])
  const [animateurSearch, setAnimateurSearch] = useState('')
  const [showAnimateurDropdown, setShowAnimateurDropdown] = useState(false)
  const [formData, setFormData] = useState({
    titre: '',
    description: '',
    date_debut: '',
    date_fin: '',
    heure_debut: '',
    heure_fin: '',
    couleur: ENT_TEAL,
    animateur_id: '',
    salle: ''
  })

  // Charger les utilisateurs pour le sélecteur d'animateur
  useEffect(() => {
    const loadUsers = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, nom, prenom, email, role')
          .eq('actif', true)
          .order('nom')

        if (error) throw error
        setUsers(data || [])
      } catch (err) {
        console.error('Erreur chargement utilisateurs:', err)
      }
    }
    loadUsers()
  }, [])

  // Navigation
  const goToPrevious = () => {
    const newDate = new Date(currentDate)
    if (viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() - 1)
    } else {
      newDate.setDate(newDate.getDate() - 7)
    }
    setCurrentDate(newDate)
    loadEventsForPeriod(newDate)
  }

  const goToNext = () => {
    const newDate = new Date(currentDate)
    if (viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() + 1)
    } else {
      newDate.setDate(newDate.getDate() + 7)
    }
    setCurrentDate(newDate)
    loadEventsForPeriod(newDate)
  }

  const goToToday = () => {
    const today = new Date()
    setCurrentDate(today)
    loadEventsForPeriod(today)
  }

  const loadEventsForPeriod = (date: Date) => {
    if (viewMode === 'month') {
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1)
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59)
      loadEvents(startOfMonth, endOfMonth)
    } else {
      const startOfWeek = getStartOfWeek(date)
      const endOfWeek = new Date(startOfWeek)
      endOfWeek.setDate(endOfWeek.getDate() + 6)
      endOfWeek.setHours(23, 59, 59, 999)
      loadEvents(startOfWeek, endOfWeek)
    }
  }

  const getStartOfWeek = (date: Date) => {
    const d = new Date(date)
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? -6 : 1) // Lundi = 1
    return new Date(d.setDate(diff))
  }

  // Charger les événements au changement de vue ou de date
  useEffect(() => {
    loadEventsForPeriod(currentDate)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, currentDate])

  // Générer les jours du mois (sans samedi/dimanche)
  const getDaysInMonth = () => {
    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()
    const firstDay = new Date(year, month, 1)
    
    // Trouver le premier lundi avant ou égal au premier jour ouvrable du mois
    // Si le 1er est un lundi-vendredi, on commence à ce jour
    // Sinon, on remonte au lundi de la semaine précédente
    let startDate = new Date(firstDay)
    const firstDayOfWeek = firstDay.getDay()
    
    // Si le premier jour est samedi (6) ou dimanche (0), avancer jusqu'au lundi suivant
    if (firstDayOfWeek === 0) { // Dimanche
      startDate.setDate(firstDay.getDate() + 1) // Passer au lundi
    } else if (firstDayOfWeek === 6) { // Samedi
      startDate.setDate(firstDay.getDate() + 2) // Passer au lundi
    } else {
      // Le premier jour est lundi-vendredi, trouver le lundi de cette semaine
      const daysFromMonday = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1
      startDate.setDate(firstDay.getDate() - daysFromMonday)
    }

    const days = []
    let currentDay = new Date(startDate)
    let daysAdded = 0
    const targetDays = 25 // 5 semaines * 5 jours

    // Générer les jours jusqu'à avoir 25 jours ouvrables
    while (daysAdded < targetDays) {
      const dayOfWeek = currentDay.getDay()
      // Exclure samedi (6) et dimanche (0)
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        const isCurrentMonth = currentDay.getMonth() === month && currentDay.getFullYear() === year
        days.push({
          date: new Date(currentDay),
          isCurrentMonth
        })
        daysAdded++
      }
      // Passer au jour suivant
      currentDay.setDate(currentDay.getDate() + 1)
    }

    return days
  }

  // Générer les jours de la semaine (lundi-vendredi)
  const getDaysInWeek = () => {
    const startOfWeek = getStartOfWeek(currentDate)
    const days = []
    
    for (let i = 0; i < 5; i++) { // Lundi à Vendredi
      const date = new Date(startOfWeek)
      date.setDate(startOfWeek.getDate() + i)
      days.push({
        date,
        isCurrentMonth: true
      })
    }
    
    return days
  }

  // Obtenir les événements d'un jour
  const getEventsForDay = (date: Date) => {
    return events.filter((event) => {
      const eventDate = new Date(event.date_debut)
      return (
        eventDate.getDate() === date.getDate() &&
        eventDate.getMonth() === date.getMonth() &&
        eventDate.getFullYear() === date.getFullYear()
      )
    })
  }

  const openModal = (date?: Date, event?: CalendrierEvent) => {
    if (event) {
      const dateDebut = new Date(event.date_debut)
      const dateFin = new Date(event.date_fin)
      setEditingEvent(event)
      setSelectedDate(null)
      setFormData({
        titre: event.titre,
        description: event.description || '',
        date_debut: dateDebut.toISOString().split('T')[0],
        date_fin: dateFin.toISOString().split('T')[0],
        heure_debut: dateDebut.toTimeString().slice(0, 5),
        heure_fin: dateFin.toTimeString().slice(0, 5),
        couleur: event.couleur,
        animateur_id: event.animateur_id || '',
        salle: event.salle || ''
      })
    } else if (date) {
      setSelectedDate(date)
      setEditingEvent(null)
      const dateStr = date.toISOString().split('T')[0]
      setFormData({
        titre: '',
        description: '',
        date_debut: dateStr,
        date_fin: dateStr,
        heure_debut: '09:00',
        heure_fin: '10:00',
        couleur: ENT_TEAL,
        animateur_id: '',
        salle: ''
      })
    }
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingEvent(null)
    setSelectedDate(null)
    setAnimateurSearch('')
    setShowAnimateurDropdown(false)
    setFormData({
      titre: '',
      description: '',
      date_debut: '',
      date_fin: '',
      heure_debut: '09:00',
      heure_fin: '10:00',
      couleur: ENT_TEAL,
      animateur_id: '',
      salle: ''
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const dateDebut = new Date(`${formData.date_debut}T${formData.heure_debut}`)
    const dateFin = new Date(`${formData.date_fin}T${formData.heure_fin}`)

    // Vérifier que ce n'est pas un samedi ou dimanche
    if (dateDebut.getDay() === 0 || dateDebut.getDay() === 6) {
      alert('Les événements ne peuvent pas être créés le samedi ou le dimanche')
      return
    }

    if (dateFin <= dateDebut) {
      alert('L\'heure de fin doit être après l\'heure de début')
      return
    }

    // Vérifier les conflits de réservation uniquement pour la MÊME salle
    // Permettre deux événements simultanés sur des salles différentes
    if (formData.salle && formData.salle.trim() !== '') {
      try {
        console.log('🔍 Vérification conflit pour salle:', formData.salle)
        console.log('🔍 Créneau demandé:', dateDebut, '→', dateFin)
        
        // Vérifier dans calendrier_collaboratif - TOUS les événements de TOUS les utilisateurs
        let queryCalendrier = supabase
          .from('calendrier_collaboratif')
          .select('id, titre, date_debut, date_fin, salle')
          .eq('salle', formData.salle)
        
        // Ne pas exclure l'événement en cours d'édition si on est en mode édition
        if (editingEvent && editingEvent.id) {
          queryCalendrier = queryCalendrier.neq('id', editingEvent.id)
        }
        
        const { data: calendrierEvents, error: calendrierError } = await queryCalendrier

        console.log('🔍 Événements trouvés dans calendrier_collaboratif:', calendrierEvents?.length || 0, calendrierEvents)

        if (calendrierError) {
          console.error('❌ Erreur vérification calendrier:', calendrierError)
          alert(`Erreur lors de la vérification des conflits: ${calendrierError.message}`)
          return
        } else if (calendrierEvents && calendrierEvents.length > 0) {
          for (const event of calendrierEvents) {
            const eventStart = new Date(event.date_debut)
            const eventEnd = new Date(event.date_fin)
            
            console.log('🔍 Comparaison avec événement:', event.titre, eventStart, '→', eventEnd)
            console.log('🔍 Chevauchement?', dateDebut < eventEnd, '&&', dateFin > eventStart)
            
            // Vérifier si les créneaux se chevauchent
            if (dateDebut < eventEnd && dateFin > eventStart) {
              const conflictStart = eventStart.toLocaleString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })
              const conflictEnd = eventEnd.toLocaleString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })
              console.log('⚠️ CONFLIT DÉTECTÉ!')
              alert(`⚠️ Conflit de réservation : Il y a déjà un événement planifié sur le même créneau horaire et la même salle.\n\nSalle : "${formData.salle}"\nÉvénement existant : "${event.titre}"\nCréneau : ${conflictStart} - ${conflictEnd}\n\nVeuillez choisir une autre salle ou un autre créneau horaire.`)
              return
            }
          }
        }

        // Vérifier dans evenements
        const { data: evenementsEvents, error: evenementsError } = await supabase
          .from('evenements')
          .select('id, titre, date_debut, date_fin, lieu, statut')
          .eq('lieu', formData.salle)
          .neq('statut', 'annule')

        console.log('🔍 Événements trouvés dans evenements:', evenementsEvents?.length || 0, evenementsEvents)

        if (evenementsError) {
          console.error('❌ Erreur vérification evenements:', evenementsError)
          alert(`Erreur lors de la vérification des conflits: ${evenementsError.message}`)
          return
        } else if (evenementsEvents && evenementsEvents.length > 0) {
          for (const event of evenementsEvents) {
            const eventStart = new Date(event.date_debut)
            const eventEnd = event.date_fin ? new Date(event.date_fin) : new Date(eventStart.getTime() + 2 * 60 * 60 * 1000)
            
            console.log('🔍 Comparaison avec événement evenements:', event.titre, eventStart, '→', eventEnd)
            console.log('🔍 Chevauchement?', dateDebut < eventEnd, '&&', dateFin > eventStart)
            
            // Vérifier si les créneaux se chevauchent
            if (dateDebut < eventEnd && dateFin > eventStart) {
              const conflictStart = eventStart.toLocaleString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })
              const conflictEnd = event.date_fin 
                ? eventEnd.toLocaleString('fr-FR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                : 'Non spécifiée'
              alert(`⚠️ Conflit de réservation : Il y a déjà un événement planifié sur le même créneau horaire et la même salle.\n\nSalle : "${formData.salle}"\nÉvénement existant : "${event.titre}"\nCréneau : ${conflictStart} - ${conflictEnd}\n\nVeuillez choisir une autre salle ou un autre créneau horaire.`)
              return
            }
          }
        }
      } catch (error) {
        console.error('Erreur vérification conflit:', error)
        // Continuer malgré l'erreur pour ne pas bloquer l'utilisateur
      }
    }

    if (editingEvent) {
      const result = await updateEvent(editingEvent.id, {
        titre: formData.titre,
        description: formData.description || undefined,
        date_debut: dateDebut.toISOString(),
        date_fin: dateFin.toISOString(),
        couleur: formData.couleur,
        animateur_id: formData.animateur_id || undefined,
        salle: formData.salle || undefined
      })

      if (result.success) {
        closeModal()
      } else {
        alert(result.error || 'Erreur lors de la modification')
      }
    } else {
      const result = await createEvent({
        titre: formData.titre,
        description: formData.description || undefined,
        date_debut: dateDebut.toISOString(),
        date_fin: dateFin.toISOString(),
        couleur: formData.couleur,
        animateur_id: formData.animateur_id || undefined,
        salle: formData.salle || undefined
      })

      if (result.success) {
        closeModal()
      } else {
        alert(result.error || 'Erreur lors de la création')
      }
    }
  }

  const handleDelete = async (eventId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet événement ?')) return

    const result = await deleteEvent(eventId)
    if (!result.success) {
      alert(result.error || 'Erreur lors de la suppression')
    }
  }

  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  }

  const isMyEvent = (event: CalendrierEvent) => event.user_id === user?.id
  const isToday = (date: Date) => {
    const today = new Date()
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    )
  }

  const monthNames = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ]

  const weekDays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven']

  // Filtrer les utilisateurs pour le dropdown
  const filteredUsers = users.filter(user => {
    const searchLower = animateurSearch.toLowerCase()
    const fullName = `${user.prenom} ${user.nom}`.toLowerCase()
    return fullName.includes(searchLower) || user.email.toLowerCase().includes(searchLower)
  })

  const selectAnimateur = (selectedUser: UserProfile) => {
    setFormData({ ...formData, animateur_id: selectedUser.id })
    setAnimateurSearch(`${selectedUser.prenom} ${selectedUser.nom}`)
    setShowAnimateurDropdown(false)
  }

  const getSelectedAnimateur = () => {
    if (!formData.animateur_id) return null
    return users.find(u => u.id === formData.animateur_id)
  }

  const getRoleLabel = (role: string, prenom?: string) => {
    if (prenom?.toUpperCase().includes('SARA')) {
      return 'Conseillère d\'orientation'
    }
    const roleLabels: Record<string, string> = {
      'conseiller_cop': 'Conseiller Cop',
      'conseillere_carriere': 'Conseillère de carrière',
      'business_developer': 'Business Developer',
      'manager_cop': 'Manager Cop',
      'directeur': 'Directeur'
    }
    return roleLabels[role] || role
  }

  const days = viewMode === 'month' ? getDaysInMonth() : getDaysInWeek()
  const selectedAnimateur = getSelectedAnimateur()
  const todayEvents = events
    .filter((event) => isToday(new Date(event.date_debut)))
    .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime())
  const todayLabel = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div>
      <div className="cop-banner mb-5 flex flex-wrap items-end justify-between gap-4 px-5 py-4">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white"
            style={{ border: `2px solid ${ENT_TEAL}`, color: ENT_TEAL }}
          >
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
              Planning COP · CMC Souss-Massa
            </p>
            <h2 className="mt-1 text-xl font-semibold sm:text-2xl" style={{ color: ENT_NAVY }}>
              Organisation des créneaux, des salles et des visites JPO
            </h2>
            <p className="mt-1 text-sm" style={{ color: ENT_MUTED }}>
              {events.length} créneau{events.length > 1 ? 'x' : ''} sur la période · {todayEvents.length} aujourd&apos;hui
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          <span className="rounded-full px-3 py-1 text-white" style={{ backgroundColor: ENT_TEAL }}>
            {todayEvents.length} aujourd&apos;hui
          </span>
          <span className="rounded-full px-3 py-1 text-white" style={{ backgroundColor: ENT_NAVY }}>
            Lun — Ven
          </span>
        </div>
      </div>

      <div className="cop-card mb-5 overflow-hidden">
        <div className="px-5 py-4" style={{ backgroundColor: ENT_BANNER }}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
            Programme du jour · {todayLabel}
          </p>
          {todayEvents.length === 0 ? (
            <p className="mt-2 text-sm" style={{ color: ENT_MUTED }}>
              Aucun créneau aujourd&apos;hui — cliquez un jour de la grille pour en poser un.
            </p>
          ) : (
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {todayEvents.map((event, i) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => openModal(undefined, event)}
                  className="relative min-w-[180px] shrink-0 rounded-2xl bg-white px-4 py-3 text-left"
                  style={{ boxShadow: '0 8px 24px rgba(27, 58, 95, 0.08)' }}
                >
                  <span
                    className="absolute left-0 top-3 bottom-3 w-1 rounded-full"
                    style={{ backgroundColor: isMyEvent(event) ? event.couleur : ENT_MUTED }}
                  />
                  <p className="pl-2 text-[11px] font-semibold uppercase tracking-wide" style={{ color: ENT_TEAL }}>
                    {formatTime(event.date_debut)} — {formatTime(event.date_fin)}
                    {i === 0 ? ' · prochain' : ''}
                  </p>
                  <p className="mt-1 pl-2 font-semibold" style={{ color: ENT_NAVY }}>
                    {event.titre}
                  </p>
                  <p className="mt-1 pl-2 text-xs" style={{ color: ENT_MUTED }}>
                    {event.salle || 'Salle à préciser'}
                    {event.animateur ? ` · ${event.animateur.prenom} ${event.animateur.nom}` : ''}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="cop-card mb-5 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-2">
          <button
            onClick={goToPrevious}
            className="rounded-full p-2"
            style={{ color: ENT_NAVY, backgroundColor: ENT_BANNER }}
            title={viewMode === 'month' ? 'Mois précédent' : 'Semaine précédente'}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="min-w-[200px] text-center text-lg font-semibold" style={{ color: ENT_NAVY }}>
            {viewMode === 'month'
              ? `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`
              : `Semaine du ${getStartOfWeek(currentDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`}
          </h2>
          <button
            onClick={goToNext}
            className="rounded-full p-2"
            style={{ color: ENT_NAVY, backgroundColor: ENT_BANNER }}
            title={viewMode === 'month' ? 'Mois suivant' : 'Semaine suivante'}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-full p-1" style={{ backgroundColor: ENT_BANNER }}>
            <button
              onClick={() => setViewMode('month')}
              className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium"
              style={{
                backgroundColor: viewMode === 'month' ? ENT_TEAL : 'transparent',
                color: viewMode === 'month' ? '#fff' : ENT_NAVY,
              }}
            >
              <CalendarDays className="w-4 h-4" />
              Mois
            </button>
            <button
              onClick={() => setViewMode('week')}
              className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium"
              style={{
                backgroundColor: viewMode === 'week' ? ENT_TEAL : 'transparent',
                color: viewMode === 'week' ? '#fff' : ENT_NAVY,
              }}
            >
              <Grid className="w-4 h-4" />
              Semaine
            </button>
          </div>
          <button
            onClick={goToToday}
            className="rounded-full px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: ENT_NAVY }}
          >
            Aujourd&apos;hui
          </button>
          <button
            onClick={() => openModal()}
            className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: ENT_TEAL }}
          >
            <Plus className="w-4 h-4" />
            Nouvel événement
          </button>
        </div>
      </div>

      {loading && events.length === 0 ? (
        <div className="cop-card mb-5 px-8 py-16 text-center">
          <p style={{ color: ENT_MUTED }}>Chargement du calendrier…</p>
        </div>
      ) : (
        <div className="cop-card mb-5 overflow-hidden">
          <div className="grid grid-cols-5" style={{ backgroundColor: ENT_NAVY }}>
            {weekDays.map((wd, i) => {
              const label = viewMode === 'week' && days[i] ? `${wd} ${days[i].date.getDate()}` : wd
              const headToday = viewMode === 'week' && days[i] && isToday(days[i].date)
              return (
                <div
                  key={wd}
                  className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-[0.12em] text-white"
                  style={{ backgroundColor: headToday ? ENT_TEAL : undefined }}
                >
                  {label}
                </div>
              )
            })}
          </div>

          <div className="grid grid-cols-5">
            {days.map((day, index) => {
              const dayEvents = getEventsForDay(day.date)
              const today = isToday(day.date)
              const maxShow = viewMode === 'week' ? 10 : 4

              return (
                <div
                  key={index}
                  className="cursor-pointer border-b p-2.5 transition-colors"
                  style={{
                    minHeight: viewMode === 'week' ? 220 : 132,
                    borderColor: `${ENT_NAVY}14`,
                    borderRight: index % 5 !== 4 ? `1px solid ${ENT_NAVY}14` : undefined,
                    backgroundColor: today ? ENT_BANNER : day.isCurrentMonth ? '#fff' : '#F7FBFC',
                  }}
                  onClick={() => openModal(day.date)}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold"
                      style={{
                        backgroundColor: today ? ENT_TEAL : 'transparent',
                        color: today ? '#fff' : day.isCurrentMonth ? ENT_NAVY : ENT_MUTED,
                      }}
                    >
                      {day.date.getDate()}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-semibold" style={{ color: ENT_TEAL }}>
                        {dayEvents.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {dayEvents.slice(0, maxShow).map((event) => {
                      const animateur = event.animateur
                      const mine = isMyEvent(event)
                      return (
                        <div
                          key={event.id}
                          className="cursor-pointer rounded-lg px-2 py-1.5 text-xs"
                          style={{
                            backgroundColor: mine ? `${event.couleur}18` : `${ENT_NAVY}08`,
                            borderLeft: `3px solid ${mine ? event.couleur : ENT_MUTED}`,
                            color: ENT_NAVY,
                          }}
                          onClick={(e) => {
                            e.stopPropagation()
                            openModal(undefined, event)
                          }}
                        >
                          <div className="flex items-center gap-1 font-semibold" style={{ color: ENT_TEAL }}>
                            <Clock className="h-3 w-3 shrink-0" />
                            {formatTime(event.date_debut)}
                          </div>
                          <div className="truncate font-medium">{event.titre}</div>
                          {animateur && (
                            <div className="flex items-center gap-1 truncate text-[10px]" style={{ color: ENT_MUTED }}>
                              <User className="h-2.5 w-2.5" />
                              {animateur.prenom} {animateur.nom}
                            </div>
                          )}
                          {event.salle && (
                            <div className="flex items-center gap-1 truncate text-[10px]" style={{ color: ENT_MUTED }}>
                              <MapPin className="h-2.5 w-2.5" />
                              {event.salle}
                            </div>
                          )}
                        </div>
                      )
                    })}
                    {dayEvents.length > maxShow && (
                      <div className="text-center text-[11px] font-medium" style={{ color: ENT_MUTED }}>
                        +{dayEvents.length - maxShow} autre{dayEvents.length - maxShow > 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-5 px-1 text-sm" style={{ color: ENT_BODY }}>
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 rounded" style={{ borderLeft: `4px solid ${ENT_TEAL}`, backgroundColor: `${ENT_TEAL}22` }} />
          Mes créneaux
        </span>
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 rounded" style={{ borderLeft: `4px solid ${ENT_MUTED}`, backgroundColor: `${ENT_NAVY}10` }} />
          Créneaux des autres
        </span>
        <span className="flex items-center gap-2" style={{ color: ENT_MUTED }}>
          <User className="h-4 w-4" />
          Animateur
        </span>
        <span className="flex items-center gap-2" style={{ color: ENT_ORANGE }}>
          Week-end hors grille
        </span>
      </div>

      <PlanningVisitesJpo />

      {/* Modal pour créer/modifier un événement */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="cop-card w-full max-w-md max-h-[90vh] overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
                  Planning COP
                </p>
                <h3 className="text-lg font-semibold" style={{ color: ENT_NAVY }}>
                  {editingEvent ? 'Modifier le créneau' : 'Nouveau créneau'}
                </h3>
              </div>
              <button
                onClick={closeModal}
                className="rounded-full p-1"
                style={{ backgroundColor: ENT_BANNER, color: ENT_NAVY }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Titre *
                </label>
                <input
                  type="text"
                  value={formData.titre}
                  onChange={(e) => setFormData({ ...formData, titre: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  rows={3}
                />
              </div>

              {/* Sélecteur d'animateur */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <User className="w-4 h-4 inline mr-1" />
                  Animateur
                </label>
                <div className="relative">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={animateurSearch}
                      onChange={(e) => {
                        setAnimateurSearch(e.target.value)
                        setShowAnimateurDropdown(true)
                      }}
                      onFocus={() => setShowAnimateurDropdown(true)}
                      placeholder="Rechercher un animateur..."
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    {selectedAnimateur && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormData({ ...formData, animateur_id: '' })
                          setAnimateurSearch('')
                        }}
                        className="p-1 hover:bg-gray-100 rounded"
                      >
                        <X className="w-4 h-4 text-gray-500" />
                      </button>
                    )}
                  </div>
                  
                  {showAnimateurDropdown && filteredUsers.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {filteredUsers.map(user => (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => selectAnimateur(user)}
                          className="w-full px-4 py-3 text-left hover:bg-blue-50 border-b border-gray-100 last:border-b-0 transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-blue-600" />
                              <div>
                                <p className="font-medium text-gray-900">
                                  {user.prenom} {user.nom}
                                </p>
                                <p className="text-sm text-gray-600">{user.email}</p>
                              </div>
                            </div>
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                              {getRoleLabel(user.role, user.prenom)}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {selectedAnimateur && (
                  <div className="mt-2 p-2 bg-blue-50 rounded-lg flex items-center gap-2">
                    <User className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-gray-900">
                      {selectedAnimateur.prenom} {selectedAnimateur.nom}
                    </span>
                    <span className="text-xs text-gray-600">
                      ({getRoleLabel(selectedAnimateur.role, selectedAnimateur.prenom)})
                    </span>
                  </div>
                )}
              </div>

              {/* Champ Salle */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <MapPin className="w-4 h-4 inline mr-1" />
                  Salle
                </label>
                <select
                  value={formData.salle}
                  onChange={(e) => setFormData({ ...formData, salle: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Sélectionner une salle</option>
                  <option value="Salle de formation COP">Salle de formation COP</option>
                  <option value="Salle séminaire COP">Salle séminaire COP</option>
                  <option value="salle de conférence">salle de conférence</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date début *
                  </label>
                  <input
                    type="date"
                    value={formData.date_debut}
                    onChange={(e) => setFormData({ ...formData, date_debut: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Heure début *
                  </label>
                  <input
                    type="time"
                    value={formData.heure_debut}
                    onChange={(e) => setFormData({ ...formData, heure_debut: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date fin *
                  </label>
                  <input
                    type="date"
                    value={formData.date_fin}
                    onChange={(e) => setFormData({ ...formData, date_fin: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Heure fin *
                  </label>
                  <input
                    type="time"
                    value={formData.heure_fin}
                    onChange={(e) => setFormData({ ...formData, heure_fin: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Couleur
                </label>
                <input
                  type="color"
                  value={formData.couleur}
                  onChange={(e) => setFormData({ ...formData, couleur: e.target.value })}
                  className="w-full h-10 border border-gray-300 rounded-lg cursor-pointer"
                />
              </div>

              {editingEvent && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleDelete(editingEvent.id)}
                    className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Supprimer
                  </button>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg px-4 py-2 font-medium text-white"
                  style={{ backgroundColor: ENT_TEAL }}
                >
                  {editingEvent ? 'Modifier' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default CalendrierCollaboratif
