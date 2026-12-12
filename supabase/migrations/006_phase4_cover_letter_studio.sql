-- ============================================================================
-- Aptivio AI - Phase 4 Milestone 2: Cover Letter Studio
-- Migration: 006_phase4_cover_letter_studio.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.cover_letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  company_name TEXT,
  job_title TEXT,
  job_description TEXT,
  resume_id UUID REFERENCES public.resumes(id) ON DELETE SET NULL,
  tone TEXT NOT NULL DEFAULT 'Professional'
    CHECK (tone IN ('Professional', 'Formal', 'Confident', 'Concise', 'Enthusiastic')),
  content JSONB NOT NULL
    CHECK (jsonb_typeof(content) = 'object'),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'ready', 'submitted', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cover_letters_firebase_uid
  ON public.cover_letters(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_cover_letters_uid_updated
  ON public.cover_letters(firebase_uid, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_cover_letters_uid_created
  ON public.cover_letters(firebase_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cover_letters_uid_status_created
  ON public.cover_letters(firebase_uid, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_cover_letters_updated_at ON public.cover_letters;
CREATE TRIGGER trg_cover_letters_updated_at
  BEFORE UPDATE ON public.cover_letters
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.cover_letters ENABLE ROW LEVEL SECURITY;
