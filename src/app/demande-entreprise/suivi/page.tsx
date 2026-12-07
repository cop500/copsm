'use client'

import { FormEvent, Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { CopSpacePublicMark } from '@/components/CopSpacePublicMark'
import { DemandeEntrepriseEspaceNav } from '@/components/DemandeEntrepriseEspaceNav'
import {
  normalizeReference,
  type DemandeSuiviPublic,
} from '@/lib/demandeEntrepriseSuivi'

const NOTES = [1, 2, 3, 4, 5] as const

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return '—'
  }
}

function NoteButtons({
  value,
  onChange,
  disabled,
}: {
  value: number | null
  onChange: (n: number) => void
  disabled?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {NOTES.map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          onClick={() => onChange(n)}
          className={`w-10 h-10 rounded-lg text-sm font-semibold border transition-colors ${
            value === n
              ? 'bg-[#1AA7A3] text-white border-[#1AA7A3]'
              : 'bg-white text-slate-700 border-slate-200 hover:border-[#1AA7A3]'
          } disabled:opacity-60`}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

function SuiviInner() {
  const searchParams = useSearchParams()
  const refInit = searchParams.get('ref') || ''

  const [reference, setReference] = useState(refInit)
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [demande, setDemande] = useState<DemandeSuiviPublic | null>(null)

  const [noteGlobale, setNoteGlobale] = useState<number | null>(null)
  const [noteDelai, setNoteDelai] = useState<number | null>(null)
  const [noteProfils, setNoteProfils] = useState<number | null>(null)
  const [noteCom, setNoteCom] = useState<number | null>(null)
  const [recommandation, setRecommandation] = useState<'oui' | 'non' | 'peut_etre' | ''>('')
  const [commentaire, setCommentaire] = useState('')
  const [envoiEnquete, setEnvoiEnquete] = useState(false)
  const [okEnquete, setOkEnquete] = useState(false)

  const etapes = useMemo(() => {
    if (!demande) return []
    const current = demande.statut
    return [
      { id: 'recue', label: 'En attente', done: true },
      {
        id: 'en_traitement',
        label: 'En cours',
        done: current !== 'recue',
      },
      {
        id: 'cloturee',
        label:
          current === 'refusee'
            ? 'Refusée'
            : current === 'annulee'
              ? 'Annulée'
              : 'Terminée',
        done: current === 'cloturee' || current === 'refusee' || current === 'annulee',
      },
    ]
  }, [demande])

  async function lookup(e?: FormEvent) {
    e?.preventDefault()
    setError('')
    setOkEnquete(false)
    setLoading(true)
    try {
      const res = await fetch('/api/demande-entreprise/suivi/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'lookup',
          reference: normalizeReference(reference),
          email,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setDemande(null)
        setError(json.error || 'Impossible de trouver la demande.')
        return
      }
      setDemande(json.demande)
      if (json.demande?.enquete) {
        setNoteGlobale(json.demande.enquete.note_globale)
        setNoteDelai(json.demande.enquete.note_delai)
        setNoteProfils(json.demande.enquete.note_profils)
        setNoteCom(json.demande.enquete.note_communication)
        setRecommandation(json.demande.enquete.recommandation || '')
        setCommentaire(json.demande.enquete.commentaire || '')
      }
    } catch {
      setError('Connexion impossible. Réessayez.')
    } finally {
      setLoading(false)
    }
  }

  async function envoyerEnquete(e: FormEvent) {
    e.preventDefault()
    if (!noteGlobale) {
      setError('Indiquez une note globale.')
      return
    }
    setError('')
    setEnvoiEnquete(true)
    try {
      const res = await fetch('/api/demande-entreprise/suivi/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enquete',
          reference: normalizeReference(reference),
          email,
          note_globale: noteGlobale,
          note_delai: noteDelai,
          note_profils: noteProfils,
          note_communication: noteCom,
          recommandation: recommandation || null,
          commentaire,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error || 'Enregistrement impossible.')
        if (json.demande) setDemande(json.demande)
        return
      }
      setDemande(json.demande)
      setOkEnquete(true)
    } catch {
      setError('Connexion impossible. Réessayez.')
    } finally {
      setEnvoiEnquete(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7FBFC]">
      <div className="max-w-3xl mx-auto py-6 sm:py-8 px-4 sm:px-6">
        <div className="mb-4 text-center">
          <div className="flex justify-center">
            <a href="/entreprises/" aria-label="Retour à l’espace entreprises">
              <CopSpacePublicMark size="sm" />
            </a>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1AA7A3] mt-4">
            Suivi de votre demande
          </h1>
          <p className="text-slate-600 mt-2">
            Saisissez le code reçu à la confirmation (ex. COP-0124) et l’e-mail du contact.
          </p>
        </div>

        <DemandeEntrepriseEspaceNav actif="suivi" />

        <form
          onSubmit={lookup}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 mb-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Code de suivi
              </label>
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="COP-0124"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl uppercase tracking-wide font-mono"
                required
                autoComplete="off"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                E-mail du contact
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="celui indiqué dans la demande"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl"
                required
                autoComplete="email"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[#1AA7A3] text-white font-semibold rounded-xl disabled:opacity-50"
          >
            {loading ? 'Recherche…' : 'Consulter ma demande'}
          </button>
        </form>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {demande && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Référence</p>
                  <p className="text-2xl font-mono font-bold text-[#1AA7A3]">{demande.reference}</p>
                  <p className="text-slate-800 font-semibold mt-1">{demande.entreprise_nom}</p>
                </div>
                <span className="rounded-full border border-[#1AA7A3]/20 bg-[#1AA7A3]/10 text-[#1AA7A3] px-3 py-1 text-sm font-semibold">
                  {demande.statut_label}
                </span>
              </div>

              <div className="mt-5 flex gap-2">
                {etapes.map((etape, i) => (
                  <div key={etape.id} className="flex-1">
                    <div
                      className={`h-1.5 rounded-full ${
                        etape.done ? 'bg-[#1AA7A3]' : 'bg-slate-200'
                      }`}
                    />
                    <p
                      className={`mt-2 text-xs font-medium ${
                        etape.done ? 'text-[#1AA7A3]' : 'text-slate-400'
                      }`}
                    >
                      {i + 1}. {etape.label}
                    </p>
                  </div>
                ))}
              </div>

              <p className="mt-4 text-sm text-slate-600">{demande.message}</p>

              <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-50 px-3 py-2">
                  <dt className="text-slate-500">Statut</dt>
                  <dd className="font-medium text-slate-800">{demande.statut_label}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2">
                  <dt className="text-slate-500">Prise en charge</dt>
                  <dd className="font-medium text-slate-800">
                    {demande.prise_en_charge ? (
                      <>
                        {demande.prise_en_charge}
                        {demande.prise_en_charge_fonction ? (
                          <span className="block text-sm font-normal text-slate-600">
                            {demande.prise_en_charge_fonction}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      'En attente d’affectation'
                    )}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2">
                  <dt className="text-slate-500">Type</dt>
                  <dd className="font-medium text-slate-800">{demande.type_demande_label}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2">
                  <dt className="text-slate-500">Date de dépôt</dt>
                  <dd className="font-medium text-slate-800">{formatDate(demande.created_at)}</dd>
                </div>
                {demande.date_cloture && (
                  <div className="rounded-xl bg-slate-50 px-3 py-2">
                    <dt className="text-slate-500">Date de clôture</dt>
                    <dd className="font-medium text-slate-800">{formatDate(demande.date_cloture)}</dd>
                  </div>
                )}
              </dl>

              {demande.profils.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-slate-800 mb-2">Profils demandés</h3>
                  <ul className="space-y-2">
                    {demande.profils.map((p, idx) => (
                      <li
                        key={`${p.poste}-${idx}`}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
                      >
                        <span className="font-medium">{p.poste}</span>
                        <span className="text-slate-500">
                          {' '}
                          · {p.nb_profils} profil{p.nb_profils > 1 ? 's' : ''}
                          {p.type_contrat ? ` · ${p.type_contrat}` : ''}
                          {p.duree ? ` · ${p.duree}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {(demande.enquete_ouverte || demande.enquete) && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
                <h2 className="text-lg font-bold text-[#1AA7A3]">Enquête de satisfaction</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Votre avis nous aide à améliorer le service du Centre d’Orientation Professionnelle.
                </p>

                {okEnquete || demande.enquete ? (
                  <p className="mt-4 rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-800">
                    Merci. Votre avis a bien été enregistré.
                  </p>
                ) : null}

                <form onSubmit={envoyerEnquete} className="mt-5 space-y-5">
                  <fieldset>
                    <legend className="text-sm font-semibold text-slate-800 mb-2">
                      Satisfaction globale <span className="text-red-500">*</span>
                    </legend>
                    <NoteButtons
                      value={noteGlobale}
                      onChange={setNoteGlobale}
                      disabled={!demande.enquete_ouverte}
                    />
                    <p className="text-xs text-slate-500 mt-1">1 = pas du tout satisfait · 5 = très satisfait</p>
                  </fieldset>
                  <fieldset>
                    <legend className="text-sm font-semibold text-slate-800 mb-2">Délai de traitement</legend>
                    <NoteButtons
                      value={noteDelai}
                      onChange={setNoteDelai}
                      disabled={!demande.enquete_ouverte}
                    />
                  </fieldset>
                  <fieldset>
                    <legend className="text-sm font-semibold text-slate-800 mb-2">
                      Qualité des profils / de l’accompagnement
                    </legend>
                    <NoteButtons
                      value={noteProfils}
                      onChange={setNoteProfils}
                      disabled={!demande.enquete_ouverte}
                    />
                  </fieldset>
                  <fieldset>
                    <legend className="text-sm font-semibold text-slate-800 mb-2">Communication du COP</legend>
                    <NoteButtons
                      value={noteCom}
                      onChange={setNoteCom}
                      disabled={!demande.enquete_ouverte}
                    />
                  </fieldset>
                  <fieldset>
                    <legend className="text-sm font-semibold text-slate-800 mb-2">
                      Recommanderiez-vous le COP à une autre entreprise ?
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ['oui', 'Oui'],
                          ['peut_etre', 'Peut-être'],
                          ['non', 'Non'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          disabled={!demande.enquete_ouverte}
                          onClick={() => setRecommandation(id)}
                          className={`px-4 py-2 rounded-xl text-sm font-medium border ${
                            recommandation === id
                              ? 'bg-[#1AA7A3] text-white border-[#1AA7A3]'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      Commentaire (facultatif)
                    </label>
                    <textarea
                      value={commentaire}
                      onChange={(e) => setCommentaire(e.target.value)}
                      disabled={!demande.enquete_ouverte}
                      rows={3}
                      className="w-full px-4 py-3 border border-slate-300 rounded-xl resize-none disabled:bg-slate-50"
                      placeholder="Ce qui a bien fonctionné, ou ce que nous pourrions améliorer…"
                    />
                  </div>
                  {demande.enquete_ouverte && (
                    <button
                      type="submit"
                      disabled={envoiEnquete}
                      className="px-6 py-3 bg-[#1AA7A3] hover:opacity-90 text-white font-semibold rounded-xl disabled:opacity-50"
                    >
                      {envoiEnquete ? 'Envoi…' : 'Envoyer mon avis'}
                    </button>
                  )}
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function DemandeEntrepriseSuiviPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7FBFC] flex items-center justify-center text-slate-500">
          Chargement…
        </div>
      }
    >
      <SuiviInner />
    </Suspense>
  )
}
