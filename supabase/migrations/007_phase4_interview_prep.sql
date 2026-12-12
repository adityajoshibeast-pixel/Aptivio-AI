-- ============================================================================
-- Aptivio AI - Phase 4 Milestone 3: AI Interview Preparation
-- Migration: 007_phase4_interview_prep.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.interview_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  job_title TEXT NOT NULL CHECK (char_length(trim(job_title)) BETWEEN 1 AND 160),
  company_name TEXT,
  job_description TEXT,
  additional_instructions TEXT CHECK (char_length(additional_instructions) <= 1500),
  interview_type TEXT NOT NULL DEFAULT 'general'
    CHECK (interview_type IN ('general', 'hr', 'technical', 'behavioral', 'situational', 'role-specific')),
  difficulty TEXT NOT NULL DEFAULT 'intermediate'
    CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  question_count SMALLINT NOT NULL CHECK (question_count IN (5, 10, 15)),
  resume_id UUID REFERENCES public.resumes(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_progress', 'completed')),
  overall_score NUMERIC(3, 1)
    CHECK (overall_score IS NULL OR (overall_score >= 0 AND overall_score <= 10)),
  final_report JSONB
    CHECK (final_report IS NULL OR jsonb_typeof(final_report) = 'object'),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.interview_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL CHECK (char_length(trim(question_text)) BETWEEN 8 AND 1200),
  question_type TEXT NOT NULL
    CHECK (question_type IN ('general', 'hr', 'technical', 'behavioral', 'situational', 'role-specific')),
  question_order SMALLINT NOT NULL CHECK (question_order BETWEEN 1 AND 15),
  evaluation_criteria JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(evaluation_criteria) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_interview_questions_session_order UNIQUE (session_id, question_order),
  CONSTRAINT uq_interview_questions_id_session UNIQUE (id, session_id)
);

CREATE TABLE IF NOT EXISTS public.interview_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL,
  session_id UUID NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
  answer_text TEXT NOT NULL DEFAULT '' CHECK (char_length(answer_text) <= 4000),
  evaluation JSONB
    CHECK (evaluation IS NULL OR jsonb_typeof(evaluation) = 'object'),
  score NUMERIC(3, 1)
    CHECK (score IS NULL OR (score >= 0 AND score <= 10)),
  answered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_interview_answers_question UNIQUE (question_id),
  CONSTRAINT fk_interview_answers_question_session
    FOREIGN KEY (question_id, session_id)
    REFERENCES public.interview_questions(id, session_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_interview_sessions_firebase_uid
  ON public.interview_sessions(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_interview_sessions_uid_status
  ON public.interview_sessions(firebase_uid, status);
CREATE INDEX IF NOT EXISTS idx_interview_sessions_uid_created
  ON public.interview_sessions(firebase_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_interview_sessions_resume_id
  ON public.interview_sessions(resume_id);
CREATE INDEX IF NOT EXISTS idx_interview_questions_session_order
  ON public.interview_questions(session_id, question_order);
CREATE INDEX IF NOT EXISTS idx_interview_answers_session
  ON public.interview_answers(session_id);

DROP TRIGGER IF EXISTS trg_interview_sessions_updated_at ON public.interview_sessions;
CREATE TRIGGER trg_interview_sessions_updated_at
  BEFORE UPDATE ON public.interview_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_interview_answers_updated_at ON public.interview_answers;
CREATE TRIGGER trg_interview_answers_updated_at
  BEFORE UPDATE ON public.interview_answers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.interview_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_answers ENABLE ROW LEVEL SECURITY;
