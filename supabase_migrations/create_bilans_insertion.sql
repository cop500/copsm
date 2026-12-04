-- Bilan d'insertion officiel saisi par l'admin (taux déterminé, pas seulement calculé).
CREATE TABLE IF NOT EXISTS bilans_insertion (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  period_key TEXT NOT NULL UNIQUE,
  period_label TEXT,
  effectif INTEGER NOT NULL DEFAULT 0,
  inseres INTEGER NOT NULL DEFAULT 0,
  taux NUMERIC(6,2) NOT NULL DEFAULT 0,
  notes TEXT,
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE bilans_insertion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage bilans insertion" ON bilans_insertion;
CREATE POLICY "Admins manage bilans insertion" ON bilans_insertion
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'business_developer'
    )
  );

COMMENT ON TABLE bilans_insertion IS 'Taux d insertion officiel COP saisi et ajustable par l admin';
