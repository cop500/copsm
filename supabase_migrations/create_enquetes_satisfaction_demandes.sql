-- Enquête de satisfaction liée à une demande entreprise (accès public via code COP-XXXX + e-mail)

CREATE TABLE IF NOT EXISTS enquetes_satisfaction_demandes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  demande_id UUID NOT NULL UNIQUE REFERENCES demandes_entreprises(id) ON DELETE CASCADE,
  reference TEXT NOT NULL,
  note_globale INTEGER NOT NULL CHECK (note_globale BETWEEN 1 AND 5),
  note_delai INTEGER CHECK (note_delai BETWEEN 1 AND 5),
  note_profils INTEGER CHECK (note_profils BETWEEN 1 AND 5),
  note_communication INTEGER CHECK (note_communication BETWEEN 1 AND 5),
  recommandation TEXT CHECK (recommandation IN ('oui', 'non', 'peut_etre')),
  commentaire TEXT
);

CREATE INDEX IF NOT EXISTS idx_enquetes_satisfaction_demandes_created
  ON enquetes_satisfaction_demandes(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_enquetes_satisfaction_demandes_reference
  ON enquetes_satisfaction_demandes(reference);

ALTER TABLE enquetes_satisfaction_demandes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff peut lire les enquetes demandes" ON enquetes_satisfaction_demandes;
CREATE POLICY "Staff peut lire les enquetes demandes"
  ON enquetes_satisfaction_demandes
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('business_developer', 'manager_cop', 'conseillere_carriere')
    )
  );

DROP POLICY IF EXISTS "Staff peut inserer enquetes demandes" ON enquetes_satisfaction_demandes;
CREATE POLICY "Staff peut inserer enquetes demandes"
  ON enquetes_satisfaction_demandes
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('business_developer', 'manager_cop', 'conseillere_carriere')
    )
  );

COMMENT ON TABLE enquetes_satisfaction_demandes IS
  'Satisfaction entreprise après traitement d’une demande COP. Insertion publique via API service role.';
