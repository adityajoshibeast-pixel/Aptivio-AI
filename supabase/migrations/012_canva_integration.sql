-- ============================================================================
-- Aptivio AI - Canva Connect API Integration Persistence
-- Migration: 012_canva_integration.sql
-- Status: CREATED ONLY — NOT APPLIED AUTOMATICALLY
-- ============================================================================

-- 1. Persistent encrypted Canva OAuth connections (one per Aptivio user)
CREATE TABLE IF NOT EXISTS public.user_canva_connections (
  firebase_uid TEXT PRIMARY KEY
    REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT NOT NULL DEFAULT '',
  token_expires_at TIMESTAMPTZ NOT NULL,
  scope TEXT,
  token_version INTEGER NOT NULL DEFAULT 1 CHECK (token_version >= 1),
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_canva_connections_expires_at
  ON public.user_canva_connections(token_expires_at);

DROP TRIGGER IF EXISTS trg_user_canva_connections_updated_at ON public.user_canva_connections;
CREATE TRIGGER trg_user_canva_connections_updated_at
  BEFORE UPDATE ON public.user_canva_connections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.user_canva_connections ENABLE ROW LEVEL SECURITY;

-- 2. Short-lived, single-use, user-bound OAuth PKCE states (CSRF protection)
CREATE TABLE IF NOT EXISTS public.canva_oauth_states (
  state_hash TEXT PRIMARY KEY,
  firebase_uid TEXT NOT NULL
    REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  encrypted_code_verifier TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_canva_oauth_states_firebase_uid
  ON public.canva_oauth_states(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_canva_oauth_states_expires_at
  ON public.canva_oauth_states(expires_at);

ALTER TABLE public.canva_oauth_states ENABLE ROW LEVEL SECURITY;

-- 3. Persistent mapping between Aptivio resumes and generated Canva designs/exports
CREATE TABLE IF NOT EXISTS public.resume_canva_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT NOT NULL
    REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  resume_id UUID NOT NULL
    REFERENCES public.resumes(id) ON DELETE CASCADE,
  brand_template_id TEXT NOT NULL CHECK (char_length(trim(brand_template_id)) BETWEEN 1 AND 120),
  brand_template_title TEXT,
  autofill_job_id TEXT NOT NULL CHECK (char_length(trim(autofill_job_id)) BETWEEN 1 AND 160),
  generation_status TEXT NOT NULL
    CHECK (generation_status IN ('in_progress', 'success', 'failed')),
  canva_design_id TEXT,
  edit_url TEXT,
  view_url TEXT,
  export_job_id TEXT,
  export_status TEXT
    CHECK (export_status IS NULL OR export_status IN ('in_progress', 'success', 'failed')),
  export_completed_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_resume_canva_designs_user_resume UNIQUE (firebase_uid, resume_id)
);

CREATE INDEX IF NOT EXISTS idx_resume_canva_designs_firebase_uid
  ON public.resume_canva_designs(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_resume_canva_designs_autofill_job_id
  ON public.resume_canva_designs(autofill_job_id);
CREATE INDEX IF NOT EXISTS idx_resume_canva_designs_export_job_id
  ON public.resume_canva_designs(export_job_id)
  WHERE export_job_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_resume_canva_designs_canva_design_id
  ON public.resume_canva_designs(canva_design_id)
  WHERE canva_design_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_resume_canva_designs_updated_at ON public.resume_canva_designs;
CREATE TRIGGER trg_resume_canva_designs_updated_at
  BEFORE UPDATE ON public.resume_canva_designs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.resume_canva_designs ENABLE ROW LEVEL SECURITY;

-- Note: Server-side API routes verify Firebase ID tokens and use the Supabase
-- service role key (getSupabaseAdmin()) to enforce strict firebase_uid scoping.
-- No anon/authenticated direct client policies are granted on these tables.
