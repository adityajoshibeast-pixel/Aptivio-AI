-- ============================================================================
-- Aptivio AI - Phase 5 Opportunity Radar
-- Migration: 010_phase5_opportunity_radar.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.opportunity_sources (
  id TEXT PRIMARY KEY CHECK (id IN ('jobicy', 'himalayas', 'jobsforce_india')),
  display_name TEXT NOT NULL,
  home_url TEXT NOT NULL,
  attribution_text TEXT NOT NULL,
  access_method TEXT NOT NULL CHECK (access_method IN ('public_api', 'live_api')),
  permission_status TEXT NOT NULL CHECK (permission_status IN ('approved', 'pending')),
  ingestion_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.opportunity_sources
  (id, display_name, home_url, attribution_text, access_method, permission_status, ingestion_enabled)
VALUES
  ('jobicy', 'Jobicy', 'https://jobicy.com/', 'Source: Jobicy - original listing', 'public_api', 'approved', TRUE),
  ('himalayas', 'Himalayas', 'https://himalayas.app/', 'Source: Himalayas', 'public_api', 'approved', TRUE),
  ('jobsforce_india', 'JobsForce India', 'https://jobsforceindia.com/', 'Source: JobsForce India', 'live_api', 'pending', FALSE)
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  home_url = EXCLUDED.home_url,
  attribution_text = EXCLUDED.attribution_text,
  access_method = EXCLUDED.access_method,
  updated_at = NOW();

CREATE TABLE IF NOT EXISTS public.opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id TEXT NOT NULL REFERENCES public.opportunity_sources(id) ON DELETE RESTRICT,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 300),
  company_name TEXT,
  company_display_type TEXT NOT NULL DEFAULT 'unknown'
    CHECK (company_display_type IN ('employer', 'agency_confidential', 'unknown')),
  description TEXT,
  summary TEXT,
  location TEXT,
  country TEXT,
  remote_eligibility TEXT,
  employment_type TEXT,
  experience_level TEXT,
  salary_min NUMERIC,
  salary_max NUMERIC,
  salary_currency TEXT,
  salary_period TEXT,
  skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  category TEXT,
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  source_url TEXT NOT NULL,
  application_url TEXT NOT NULL,
  attribution_text TEXT NOT NULL,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source_status TEXT NOT NULL DEFAULT 'active'
    CHECK (source_status IN ('active', 'closed', 'expired', 'unknown')),
  raw_provider_fields JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_opportunity_source_external UNIQUE (source_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_opportunities_provider_status
  ON public.opportunities(source_id, source_status);
CREATE INDEX IF NOT EXISTS idx_opportunities_category
  ON public.opportunities(category);
CREATE INDEX IF NOT EXISTS idx_opportunities_published
  ON public.opportunities(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_opportunities_expires
  ON public.opportunities(expires_at);
CREATE INDEX IF NOT EXISTS idx_opportunities_location
  ON public.opportunities(location);
CREATE INDEX IF NOT EXISTS idx_opportunities_country
  ON public.opportunities(country);
CREATE INDEX IF NOT EXISTS idx_opportunities_search
  ON public.opportunities USING GIN (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(description, ''))
  );

CREATE TABLE IF NOT EXISTS public.saved_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  opportunity_id UUID NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'saved'
    CHECK (status IN ('saved', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_saved_opportunity_owner UNIQUE (user_id, opportunity_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_opportunities_user
  ON public.saved_opportunities(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_opportunities_opportunity
  ON public.saved_opportunities(opportunity_id);

CREATE TABLE IF NOT EXISTS public.opportunity_ingestion_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id TEXT NOT NULL REFERENCES public.opportunity_sources(id) ON DELETE RESTRICT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  status TEXT NOT NULL CHECK (status IN ('running', 'succeeded', 'partial', 'failed')),
  fetched_count INTEGER NOT NULL DEFAULT 0,
  upserted_count INTEGER NOT NULL DEFAULT 0,
  closed_count INTEGER NOT NULL DEFAULT 0,
  error_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_opportunity_ingestion_runs_source
  ON public.opportunity_ingestion_runs(source_id, started_at DESC);

DROP TRIGGER IF EXISTS trg_opportunity_sources_updated_at ON public.opportunity_sources;
CREATE TRIGGER trg_opportunity_sources_updated_at
  BEFORE UPDATE ON public.opportunity_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_opportunities_updated_at ON public.opportunities;
CREATE TRIGGER trg_opportunities_updated_at
  BEFORE UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_saved_opportunities_updated_at ON public.saved_opportunities;
CREATE TRIGGER trg_saved_opportunities_updated_at
  BEFORE UPDATE ON public.saved_opportunities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.opportunity_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_ingestion_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS opportunity_sources_deny_client_access ON public.opportunity_sources;
CREATE POLICY opportunity_sources_deny_client_access
  ON public.opportunity_sources FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS opportunities_deny_client_access ON public.opportunities;
CREATE POLICY opportunities_deny_client_access
  ON public.opportunities FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS saved_opportunities_deny_client_access ON public.saved_opportunities;
CREATE POLICY saved_opportunities_deny_client_access
  ON public.saved_opportunities FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS opportunity_ingestion_runs_deny_client_access ON public.opportunity_ingestion_runs;
CREATE POLICY opportunity_ingestion_runs_deny_client_access
  ON public.opportunity_ingestion_runs FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);
