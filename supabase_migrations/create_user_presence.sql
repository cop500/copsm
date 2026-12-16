-- Présence équipe COP : qui est en ligne, dernières connexions / déconnexions.

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS derniere_connexion TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS derniere_deconnexion TIMESTAMPTZ;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS actif BOOLEAN DEFAULT true;

CREATE TABLE IF NOT EXISTS user_presence (
  user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  last_logout_at TIMESTAMPTZ,
  user_agent TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_session_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('login', 'logout')),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_session_events_user_created
  ON user_session_events (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_presence_last_seen
  ON user_presence (last_seen_at DESC);

ALTER TABLE user_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_session_events ENABLE ROW LEVEL SECURITY;

-- Accès via API service role uniquement (pas d’accès client direct).
DROP POLICY IF EXISTS "Admin lit presence" ON user_presence;
DROP POLICY IF EXISTS "Admin lit sessions" ON user_session_events;

COMMENT ON TABLE user_presence IS
  'Dernière activité, connexion et déconnexion des comptes COP.';
COMMENT ON TABLE user_session_events IS
  'Historique des connexions et déconnexions (sans les battements de présence).';
