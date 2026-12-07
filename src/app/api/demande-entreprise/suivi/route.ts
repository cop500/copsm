import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import {
  emailsCorrespondent,
  enqueteEstOuverte,
  labelFonctionCop,
  labelStatutExact,
  labelTypeDemande,
  mapStatutPublic,
  messageStatutPublic,
  normalizeEmail,
  normalizeReference,
  sanitiserProfils,
  type DemandeSuiviPublic,
  type EnqueteSuivi,
} from '@/lib/demandeEntrepriseSuivi'

const MSG_INTROUVABLE = 'Code de suivi ou e-mail incorrect.'

type DemandeRow = {
  id: string
  reference: string | null
  entreprise_nom: string | null
  entreprise_email: string | null
  contact_email: string | null
  type_demande: string | null
  evenement_type: string | null
  statut: string | null
  created_at: string
  date_cloture: string | null
  profils: unknown
  traite_par: string | null
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

type ConseillerPublic = { nom: string; fonction: string | null }

function toPublic(
  row: DemandeRow,
  enquete: EnqueteSuivi | null,
  conseiller: ConseillerPublic | null
): DemandeSuiviPublic {
  const statut = mapStatutPublic(row.statut)
  return {
    reference: row.reference || '',
    entreprise_nom: row.entreprise_nom || '',
    type_demande: row.type_demande || row.evenement_type || 'cv',
    type_demande_label: labelTypeDemande(row.type_demande, row.evenement_type),
    created_at: row.created_at,
    date_cloture: row.date_cloture,
    statut,
    statut_exact: row.statut || 'en_attente',
    statut_label: labelStatutExact(row.statut),
    message: messageStatutPublic(statut),
    prise_en_charge: conseiller?.nom || null,
    prise_en_charge_fonction: conseiller?.fonction || null,
    profils: sanitiserProfils(row.profils),
    enquete_ouverte: enqueteEstOuverte(statut, Boolean(enquete)),
    enquete,
  }
}

async function chargerConseiller(userId: string | null | undefined): Promise<ConseillerPublic | null> {
  if (!userId || !supabaseAdmin) return null
  const { data } = await supabaseAdmin
    .from('profiles')
    .select('prenom, nom, role, poste')
    .eq('id', userId)
    .maybeSingle()
  const nom = `${data?.prenom || ''} ${data?.nom || ''}`.trim()
  if (!nom) return null
  return {
    nom,
    fonction: labelFonctionCop(data?.role, data?.poste),
  }
}

function mapEnquete(row: {
  note_globale: number
  note_delai: number | null
  note_profils: number | null
  note_communication: number | null
  recommandation: string | null
  commentaire: string | null
  created_at: string
} | null): EnqueteSuivi | null {
  if (!row) return null
  const reco = row.recommandation
  return {
    note_globale: row.note_globale,
    note_delai: row.note_delai,
    note_profils: row.note_profils,
    note_communication: row.note_communication,
    recommandation:
      reco === 'oui' || reco === 'non' || reco === 'peut_etre' ? reco : null,
    commentaire: row.commentaire,
    created_at: row.created_at,
  }
}

async function chargerEnquete(demandeId: string): Promise<EnqueteSuivi | null> {
  if (!supabaseAdmin) return null
  const { data, error } = await supabaseAdmin
    .from('enquetes_satisfaction_demandes')
    .select(
      'note_globale, note_delai, note_profils, note_communication, recommandation, commentaire, created_at'
    )
    .eq('demande_id', demandeId)
    .maybeSingle()

  if (error) {
    if (error.code === '42P01' || error.message?.includes('does not exist')) {
      return null
    }
    console.error('enquete lookup', error)
    return null
  }
  return mapEnquete(data)
}

function emailCorrespond(row: DemandeRow, email: string): boolean {
  return (
    emailsCorrespondent(row.contact_email, email) ||
    emailsCorrespondent(row.entreprise_email, email)
  )
}

async function trouverDemande(reference: string, email: string): Promise<DemandeRow | null> {
  if (!supabaseAdmin) return null
  const { data, error } = await supabaseAdmin
    .from('demandes_entreprises')
    .select(
      'id, reference, entreprise_nom, entreprise_email, contact_email, type_demande, evenement_type, statut, created_at, date_cloture, profils, traite_par'
    )
    .eq('reference', reference)
    .maybeSingle()

  if (error) {
    console.error('demande suivi lookup', error)
    return null
  }
  if (!data) return null
  const row = data as DemandeRow
  return emailCorrespond(row, email) ? row : null
}

async function trouverDemandeParId(id: string, email: string): Promise<DemandeRow | null> {
  if (!supabaseAdmin) return null
  const { data, error } = await supabaseAdmin
    .from('demandes_entreprises')
    .select(
      'id, reference, entreprise_nom, entreprise_email, contact_email, type_demande, evenement_type, statut, created_at, date_cloture, profils, traite_par'
    )
    .eq('id', id)
    .maybeSingle()

  if (error || !data) return null
  const row = data as DemandeRow
  return emailCorrespond(row, email) ? row : null
}

function noteValide(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5
}

export async function POST(request: NextRequest) {
  try {
    if (!supabaseAdmin) {
      return jsonError('Configuration serveur incomplète.', 500)
    }

    const body = await request.json()
    const action =
      body?.action === 'enquete' ? 'enquete' : body?.action === 'byId' ? 'byId' : 'lookup'
    const email = normalizeEmail(String(body?.email || ''))
    if (!email.includes('@')) {
      return jsonError(MSG_INTROUVABLE, 400)
    }

    let demande: DemandeRow | null = null
    if (action === 'byId') {
      const id = String(body?.id || '').trim()
      if (!id) return jsonError(MSG_INTROUVABLE, 400)
      demande = await trouverDemandeParId(id, email)
    } else {
      const reference = normalizeReference(String(body?.reference || ''))
      if (!/^COP-\d{4,6}$/.test(reference)) {
        return jsonError(MSG_INTROUVABLE, 400)
      }
      demande = await trouverDemande(reference, email)
    }

    if (!demande) {
      return jsonError(MSG_INTROUVABLE, 404)
    }

    const conseillerNom = await chargerConseiller(demande.traite_par)

    if (action === 'lookup' || action === 'byId') {
      const enquete = await chargerEnquete(demande.id)
      return NextResponse.json({ demande: toPublic(demande, enquete, conseillerNom) })
    }

    const statut = mapStatutPublic(demande.statut)
    const deja = await chargerEnquete(demande.id)
    if (deja) {
      return NextResponse.json({
        demande: toPublic(demande, deja, conseillerNom),
        error: 'Vous avez déjà répondu à cette enquête.',
      }, { status: 409 })
    }
    if (!enqueteEstOuverte(statut, false)) {
      return jsonError(
        'L’enquête s’ouvre une fois la demande clôturée par le COP.',
        403
      )
    }

    const noteGlobale = body?.note_globale
    const noteDelai = body?.note_delai ?? null
    const noteProfils = body?.note_profils ?? null
    const noteCom = body?.note_communication ?? null
    const reco = body?.recommandation
    const commentaire =
      typeof body?.commentaire === 'string' ? body.commentaire.trim().slice(0, 2000) : ''

    if (!noteValide(noteGlobale)) {
      return jsonError('Indiquez une note globale de 1 à 5.', 400)
    }
    if (noteDelai != null && !noteValide(noteDelai)) {
      return jsonError('La note délai doit être entre 1 et 5.', 400)
    }
    if (noteProfils != null && !noteValide(noteProfils)) {
      return jsonError('La note profils doit être entre 1 et 5.', 400)
    }
    if (noteCom != null && !noteValide(noteCom)) {
      return jsonError('La note communication doit être entre 1 et 5.', 400)
    }
    if (reco != null && reco !== 'oui' && reco !== 'non' && reco !== 'peut_etre') {
      return jsonError('Recommandation invalide.', 400)
    }

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('enquetes_satisfaction_demandes')
      .insert({
        demande_id: demande.id,
        reference: demande.reference,
        note_globale: noteGlobale,
        note_delai: noteDelai,
        note_profils: noteProfils,
        note_communication: noteCom,
        recommandation: reco || null,
        commentaire: commentaire || null,
      })
      .select(
        'note_globale, note_delai, note_profils, note_communication, recommandation, commentaire, created_at'
      )
      .single()

    if (insertError || !inserted) {
      const code = String(insertError?.code || '')
      const message = String(insertError?.message || '')
      if (
        !inserted ||
        !code && !message ||
        code === '42P01' ||
        code === 'PGRST205' ||
        message.includes('does not exist') ||
        message.includes('schema cache')
      ) {
        return jsonError(
          'La table d’enquête n’est pas encore créée. Exécutez create_enquetes_satisfaction_demandes.sql sur Supabase.',
          503
        )
      }
      if (insertError?.code === '23505') {
        const existante = await chargerEnquete(demande.id)
        return NextResponse.json({
          demande: toPublic(demande, existante, conseillerNom),
          error: 'Vous avez déjà répondu à cette enquête.',
        }, { status: 409 })
      }
      console.error('enquete insert', insertError)
      return jsonError('Impossible d’enregistrer l’enquête.', 500)
    }

    return NextResponse.json({
      demande: toPublic(demande, mapEnquete(inserted), conseillerNom),
      ok: true,
    })
  } catch (err) {
    console.error('demande-entreprise suivi', err)
    return jsonError('Une erreur inattendue est survenue.', 500)
  }
}
