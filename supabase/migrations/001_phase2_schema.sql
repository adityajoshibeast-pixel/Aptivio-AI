-- ============================================================================
-- Aptivio AI — Phase 2 Database Schema
-- Migration: 001_phase2_schema.sql
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- A. user_profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_profiles (
  firebase_uid TEXT PRIMARY KEY,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL CHECK (char_length(trim(email)) >= 3),
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  phone TEXT,
  age_range TEXT CHECK (
    age_range IS NULL OR age_range IN ('13-17', '18-24', '25-34', '35-44', '45-54', '55+')
  ),
  headline TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON public.user_profiles (email);

DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- B. skill_categories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.skill_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_skill_categories_slug ON public.skill_categories (slug);

-- ----------------------------------------------------------------------------
-- C. skills (curated catalogue)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL UNIQUE,
  category_id UUID NOT NULL REFERENCES public.skill_categories(id) ON DELETE RESTRICT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_skills_category_id ON public.skills (category_id);
CREATE INDEX IF NOT EXISTS idx_skills_normalized_name ON public.skills (normalized_name);

-- ----------------------------------------------------------------------------
-- D. user_skills
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  skill_id UUID REFERENCES public.skills(id) ON DELETE SET NULL,
  custom_skill_name TEXT,
  normalized_skill_name TEXT NOT NULL,
  proficiency_level TEXT NOT NULL CHECK (
    proficiency_level IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')
  ),
  skill_type TEXT NOT NULL CHECK (
    skill_type IN ('Strength', 'Interested')
  ),
  years_of_experience NUMERIC(4, 1) CHECK (
    years_of_experience IS NULL OR (years_of_experience >= 0 AND years_of_experience <= 60)
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Must reference either a catalogue skill OR a custom skill name, never neither or both
  CONSTRAINT chk_user_skills_source CHECK (
    (skill_id IS NOT NULL AND (custom_skill_name IS NULL OR char_length(trim(custom_skill_name)) = 0))
    OR
    (skill_id IS NULL AND custom_skill_name IS NOT NULL AND char_length(trim(custom_skill_name)) > 0)
  ),

  -- Prevent duplicate skills per user regardless of capitalization/whitespace
  CONSTRAINT uq_user_skills_uid_normalized UNIQUE (firebase_uid, normalized_skill_name)
);

CREATE INDEX IF NOT EXISTS idx_user_skills_firebase_uid ON public.user_skills (firebase_uid);
CREATE INDEX IF NOT EXISTS idx_user_skills_skill_id ON public.user_skills (skill_id);
CREATE INDEX IF NOT EXISTS idx_user_skills_type ON public.user_skills (firebase_uid, skill_type);

DROP TRIGGER IF EXISTS trg_user_skills_updated_at ON public.user_skills;
CREATE TRIGGER trg_user_skills_updated_at
  BEFORE UPDATE ON public.user_skills
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- Enabled on all tables with NO permissive public access policies.
-- All reads/writes occur exclusively through verified server-side API routes.
-- ----------------------------------------------------------------------------
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_skills ENABLE ROW LEVEL SECURITY;
