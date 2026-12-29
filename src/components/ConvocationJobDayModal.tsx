'use client'

import React, { useMemo, useState } from 'react'
import { Mail, X } from 'lucide-react'
import { isCvAcceptedForDownload } from '@/lib/cvTriStatut'
import {
  corpsMailTropLong,
  ouvrirBrouillonMail,
  type CompteMailAtelier,
} from '@/lib/atelierCertificatMail'
import {
  corpsConvocationJobDay,
  fmtDateJobDay,
  LIEU_JOB_DAY_DEFAUT,
  objetConvocationJobDay,
} from '@/lib/jobDayDemande'
import { ENT_NAVY, ENT_TEAL } from '@/lib/espaceEntreprisesTheme'

type Candidat = {
  nom?: string
  prenom?: string
  email?: string
  poste?: string
  cv_tri_statut?: string
}

export function ConvocationJobDayModal({
  demande,
  candidatures,
  onClose,
}: {
  demande: { id: string; entreprise_nom: string; evenement_date?: string | null }
  candidatures: Candidat[]
  onClose: () => void
}) {
  const acceptes = useMemo(
    () => candidatures.filter((c) => isCvAcceptedForDownload(c.cv_tri_statut)),
    [candidatures]
  )
  const avecEmail = acceptes.filter((c) => String(c.email || '').includes('@'))
  const sansEmail = acceptes.length - avecEmail.length

  const [date, setDate] = useState(
    (demande.evenement_date || '').slice(0, 10) || new Date().toISOString().slice(0, 10)
  )
  const [heure, setHeure] = useState('09h00')
  const [lieu, setLieu] = useState(LIEU_JOB_DAY_DEFAUT)
  const [result, setResult] = useState<string | null>(null)

  const unSeul = avecEmail.length === 1
  const apercu = corpsConvocationJobDay({
    prenom: unSeul ? avecEmail[0]?.prenom || '' : '',
    nom: unSeul ? avecEmail[0]?.nom || '' : '',
    entreprise: demande.entreprise_nom,
    poste: unSeul ? avecEmail[0]?.poste || '' : '',
    dateLabel: fmtDateJobDay(date),
    heure,
    lieu,
  })

  const ouvrirBrouillon = (compte: CompteMailAtelier) => {
    if (avecEmail.length === 0) {
      setResult('Aucun CV accepté avec e-mail.')
      return
    }
    const emails = [...new Set(avecEmail.map((c) => String(c.email).trim().toLowerCase()))]
    const nomCompte = compte === 'gmail' ? 'Gmail' : 'Outlook'
    if (corpsMailTropLong(apercu)) {
      setResult(
        `Le texte est un peu long pour le lien ${nomCompte}. Raccourcissez-le si la fenêtre s’ouvre vide, puis collez le message.`
      )
    } else {
      setResult(
        `${nomCompte} s’ouvre avec votre compte. Relisez la convocation, puis cliquez sur Envoyer.`
      )
    }
    ouvrirBrouillonMail(compte, {
      to: emails[0],
      bcc: emails.slice(1),
      subject: objetConvocationJobDay(demande.entreprise_nom),
      body: apercu,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4" style={{ borderColor: '#C5D4DA' }}>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: ENT_TEAL }}>
              Job Day
            </p>
            <h2 className="text-lg font-semibold" style={{ color: ENT_NAVY }}>
              Convoquer les CV acceptés
            </h2>
            <p className="text-sm text-gray-600">{demande.entreprise_nom}</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 text-gray-400 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <p className="text-sm text-gray-700">
            Choisissez <strong>Gmail</strong> ou <strong>Outlook</strong> (compte déjà connecté dans le navigateur).
            {avecEmail.length > 1
              ? ` Un destinataire en « À », les ${avecEmail.length - 1} autres en copie cachée.`
              : ''}
            {sansEmail > 0 ? ` · ${sansEmail} sans e-mail (non inclus).` : ''}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-gray-700">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-gray-700">Heure</span>
              <input
                type="text"
                value={heure}
                onChange={(e) => setHeure(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
                placeholder="09h00"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">Lieu</span>
            <input
              type="text"
              value={lieu}
              onChange={(e) => setLieu(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>

          <div>
            <p className="mb-1 text-sm font-medium text-gray-700">Texte de la convocation</p>
            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border bg-slate-50 p-3 text-xs text-gray-800">
              {apercu}
            </pre>
          </div>

          {result && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-gray-800">{result}</p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t px-5 py-4" style={{ borderColor: '#C5D4DA' }}>
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-gray-600 hover:bg-gray-50">
            Fermer
          </button>
          <button
            type="button"
            onClick={() => ouvrirBrouillon('gmail')}
            disabled={avecEmail.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-red-500 px-4 py-2 font-semibold text-white hover:bg-red-600 disabled:opacity-50"
            title="Ouvre Gmail avec le compte connecté dans le navigateur"
          >
            <Mail className="w-4 h-4" />
            Gmail ({avecEmail.length})
          </button>
          <button
            type="button"
            onClick={() => ouvrirBrouillon('professionnel')}
            disabled={avecEmail.length === 0}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold text-white disabled:opacity-50"
            style={{ backgroundColor: ENT_TEAL }}
            title="Ouvre Outlook 365 avec le compte professionnel connecté"
          >
            <Mail className="w-4 h-4" />
            Outlook ({avecEmail.length})
          </button>
        </div>
      </div>
    </div>
  )
}
