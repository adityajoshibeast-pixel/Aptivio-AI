-- ============================================================================
-- Aptivio AI - Resume template registry IDs
-- Migration: 005_resume_template_registry.sql
-- ============================================================================

ALTER TABLE public.resumes
  DROP CONSTRAINT IF EXISTS resumes_template_id_check;

ALTER TABLE public.resumes
  ADD CONSTRAINT resumes_template_id_check
  CHECK (
    template_id IN (
      'executive-edge',
      'modern-horizon',
      'prestige',
      'blue-matrix',
      'elevate',
      'pure-ats',
      'clearline',
      'classic-standard',
      'mono-focus',
      'essential',
      'the-executive',
      'corporate-authority',
      'strategic-consultant',
      'legacy',
      'leadership-profile',
      'creative-canvas',
      'editorial',
      'creative-pulse',
      'portfolio-first',
      'soft-modern',
      'fresh-start',
      'graduate-launch',
      'tech-stack',
      'datacraft',
      'engineer-pro',
      'modern-professional',
      'minimal-ats',
      'classic-professional',
      'student-fresher',
      'technical-resume'
    )
  );
