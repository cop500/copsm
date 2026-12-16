'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, RefreshCw, Search, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { getRoleLabel } from '@/utils/constants'
import { resumeUserAgent } from '@/lib/presence'

type UtilisateurPresence = {
  id: string
  email: string
  nom: string
  prenom: string
  role: string
  telephone?: string | null
  poste?: string | null
  actif: boolean
  created_at?: string | null
  last_seen_at?: string | null
  last_login_at?: string | null
  last_logout_at?: string | null
  last_sign_in_at?: string | null
  derniere_connexion?: string | null
  user_agent?: string | null
  statut: 'en_ligne' | 'hors_ligne'
}

type SessionEvent = {
  id: string
  event_type: string
  user_agent: string | null
  created_at: string
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function UtilisateursConnexionsModule() {
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState<string | null>(null)
  const [utilisateurs, setUtilisateurs] = useState<UtilisateurPresence[]>([])
  const [counts, setCounts] = useState({ total: 0, en_ligne: 0, hors_ligne: 0, actifs: 0 })
  const [q, setQ] = useState('')
  const [filtre, setFiltre] = useState<'tous' | 'en_ligne' | 'hors_ligne'>('tous')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [evenements, setEvenements] = useState<SessionEvent[]>([])
  const [loadingEvents, setLoadingEvents] = useState(false)

  const token = async () => {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token || ''
  }

  const charger = useCallback(async () => {
    setErreur(null)
    setLoading(true)
    try {
      const res = await fetch('/api/admin/utilisateurs/', {
        headers: { Authorization: `Bearer ${await token()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur')
      setUtilisateurs(data.utilisateurs || [])
      setCounts(data.counts || { total: 0, en_ligne: 0, hors_ligne: 0, actifs: 0 })
    } catch (e) {
      setErreur((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  const chargerEvenements = useCallback(async (id: string) => {
    setLoadingEvents(true)
    try {
      const res = await fetch(`/api/admin/utilisateurs/?id=${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${await token()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur')
      setEvenements(data.evenements || [])
    } catch {
      setEvenements([])
    } finally {
      setLoadingEvents(false)
    }
  }, [])

  useEffect(() => {
    void charger()
    const t = window.setInterval(() => void charger(), 30000)
    return () => window.clearInterval(t)
  }, [charger])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return utilisateurs.filter((u) => {
      if (filtre !== 'tous' && u.statut !== filtre) return false
      if (!needle) return true
      const blob = `${u.prenom} ${u.nom} ${u.email} ${u.role} ${u.poste || ''}`.toLowerCase()
      return blob.includes(needle)
    })
  }, [utilisateurs, q, filtre])

  const selected = utilisateurs.find((u) => u.id === selectedId) || null

  const ouvrir = (id: string) => {
    setSelectedId(id)
    void chargerEvenements(id)
  }

  return (
    <div>
      <p className="text-gray-600 mb-4">
        Comptes COP : présence en temps réel, dernières connexions et déconnexions.
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard label="En ligne" value={counts.en_ligne} color="text-emerald-700 bg-emerald-50" />
        <StatCard label="Hors ligne" value={counts.hors_ligne} color="text-slate-700 bg-slate-50" />
        <StatCard label="Comptes" value={counts.total} color="text-blue-700 bg-blue-50" />
        <StatCard label="Actifs" value={counts.actifs} color="text-teal-700 bg-teal-50" />
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher nom, e-mail, rôle…"
            className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm"
          />
        </div>
        <div className="flex gap-2">
          {(['tous', 'en_ligne', 'hors_ligne'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFiltre(f)}
              className={`px-3 py-2 rounded-lg text-sm border ${
                filtre === f ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600'
              }`}
            >
              {f === 'tous' ? 'Tous' : f === 'en_ligne' ? 'En ligne' : 'Hors ligne'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void charger()}
            className="px-3 py-2 rounded-lg text-sm border border-gray-200 text-gray-600 hover:bg-gray-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {erreur && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {erreur}
        </div>
      )}

      {loading && utilisateurs.length === 0 ? (
        <div className="flex justify-center py-16 text-gray-500">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Utilisateur</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 font-medium hidden md:table-cell">Connexion</th>
                  <th className="px-4 py-3 font-medium hidden md:table-cell">Déconnexion</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => ouvrir(u.id)}
                    className={`border-t border-gray-100 cursor-pointer hover:bg-blue-50/60 ${
                      selectedId === u.id ? 'bg-blue-50' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">
                        {u.prenom} {u.nom}
                      </div>
                      <div className="text-xs text-gray-500">{getRoleLabel(u.role, u.prenom)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          u.statut === 'en_ligne' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            u.statut === 'en_ligne' ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {u.statut === 'en_ligne' ? 'En ligne' : 'Hors ligne'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 hidden md:table-cell">{formatDate(u.derniere_connexion)}</td>
                    <td className="px-4 py-3 text-gray-600 hidden md:table-cell">{formatDate(u.last_logout_at)}</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-gray-500">
                      Aucun utilisateur
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5 min-h-[280px]">
            {!selected ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 py-10">
                <Users className="w-10 h-10 text-gray-300 mb-3" />
                Cliquez une ligne pour voir la fiche et l’historique.
              </div>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {selected.prenom} {selected.nom}
                    </h3>
                    <p className="text-sm text-gray-500">{getRoleLabel(selected.role, selected.prenom)}</p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded-full ${
                      selected.statut === 'en_ligne' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {selected.statut === 'en_ligne' ? 'En ligne' : 'Hors ligne'}
                  </span>
                </div>
                <dl className="grid grid-cols-1 gap-2 text-sm mb-5">
                  <Row label="E-mail" value={selected.email || '—'} />
                  <Row label="Téléphone" value={selected.telephone || '—'} />
                  <Row label="Poste" value={selected.poste || '—'} />
                  <Row label="Compte" value={selected.actif ? 'Actif' : 'Inactif'} />
                  <Row label="Dernière activité" value={formatDate(selected.last_seen_at)} />
                  <Row label="Dernière connexion (compte)" value={formatDate(selected.last_sign_in_at || selected.derniere_connexion)} />
                  <Row label="Session app" value={formatDate(selected.last_login_at)} />
                  <Row label="Dernière déconnexion" value={formatDate(selected.last_logout_at)} />
                  <Row label="Appareil" value={resumeUserAgent(selected.user_agent)} />
                  <Row label="Créé le" value={formatDate(selected.created_at)} />
                </dl>
                <h4 className="text-sm font-semibold text-gray-800 mb-2">Historique</h4>
                {loadingEvents ? (
                  <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                ) : evenements.length === 0 ? (
                  <p className="text-sm text-gray-500">Aucun événement pour l’instant.</p>
                ) : (
                  <ul className="space-y-2 max-h-64 overflow-auto">
                    {evenements.map((ev) => (
                      <li key={ev.id} className="text-sm border border-gray-100 rounded-lg px-3 py-2">
                        <span className={ev.event_type === 'login' ? 'text-emerald-700 font-medium' : 'text-slate-700 font-medium'}>
                          {ev.event_type === 'login' ? 'Connexion' : 'Déconnexion'}
                        </span>
                        <span className="text-gray-500"> · {formatDate(ev.created_at)}</span>
                        <div className="text-xs text-gray-400">{resumeUserAgent(ev.user_agent)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className={`rounded-xl px-4 py-3 ${color}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs font-medium opacity-80">{label}</div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-gray-50 py-1">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-gray-900 text-right break-all">{value}</dd>
    </div>
  )
}
