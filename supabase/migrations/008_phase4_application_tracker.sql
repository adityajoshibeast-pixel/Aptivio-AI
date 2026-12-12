-- Phase 4 Milestone 4: Application Tracker

CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  company_name TEXT NOT NULL CHECK (char_length(trim(company_name)) BETWEEN 1 AND 160),
  role_title TEXT NOT NULL CHECK (char_length(trim(role_title)) BETWEEN 1 AND 160),
  company_website TEXT CHECK (company_website IS NULL OR char_length(company_website) <= 2048),
  opportunity_url TEXT CHECK (opportunity_url IS NULL OR char_length(opportunity_url) <= 2048),
  job_description TEXT CHECK (job_description IS NULL OR char_length(job_description) <= 12000),
  location TEXT CHECK (location IS NULL OR char_length(location) <= 200),
  work_arrangement TEXT CHECK (
    work_arrangement IS NULL OR work_arrangement IN ('Remote', 'Hybrid', 'On-site', 'Not specified')
  ),
  employment_type TEXT CHECK (
    employment_type IS NULL OR employment_type IN ('Full-time', 'Part-time', 'Internship', 'Apprenticeship', 'Other')
  ),
  salary_range TEXT CHECK (salary_range IS NULL OR char_length(salary_range) <= 160),
  application_status TEXT NOT NULL DEFAULT 'saved'
    CHECK (application_status IN (
      'saved', 'preparing', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'
    )),
  application_deadline DATE,
  applied_at DATE,
  next_follow_up_at DATE,
  linked_resume_id UUID REFERENCES public.resumes(id) ON DELETE SET NULL,
  linked_cover_letter_id UUID REFERENCES public.cover_letters(id) ON DELETE SET NULL,
  personal_notes TEXT CHECK (personal_notes IS NULL OR char_length(personal_notes) <= 8000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_applications_id_user UNIQUE (id, user_id)
);

CREATE TABLE IF NOT EXISTS public.application_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL,
  user_id TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'application_created',
    'status_changed',
    'interview_scheduled',
    'assessment_received',
    'follow_up_completed',
    'note_added',
    'offer_received',
    'application_withdrawn'
  )),
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 1 AND 2000),
  previous_status TEXT CHECK (
    previous_status IS NULL OR previous_status IN (
      'saved', 'preparing', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'
    )
  ),
  new_status TEXT CHECK (
    new_status IS NULL OR new_status IN (
      'saved', 'preparing', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_application_events_owner
    FOREIGN KEY (application_id, user_id)
    REFERENCES public.applications(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_applications_user_created
  ON public.applications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_user_status
  ON public.applications(user_id, application_status);
CREATE INDEX IF NOT EXISTS idx_applications_user_applied
  ON public.applications(user_id, applied_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_user_follow_up
  ON public.applications(user_id, next_follow_up_at)
  WHERE next_follow_up_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_applications_user_deadline
  ON public.applications(user_id, application_deadline)
  WHERE application_deadline IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_applications_linked_resume
  ON public.applications(linked_resume_id)
  WHERE linked_resume_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_applications_linked_cover_letter
  ON public.applications(linked_cover_letter_id)
  WHERE linked_cover_letter_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_application_events_user_created
  ON public.application_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_application_events_application_created
  ON public.application_events(application_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_applications_updated_at ON public.applications;
CREATE TRIGGER trg_applications_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.record_application_created_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.application_events (application_id, user_id, event_type, description, new_status)
  VALUES (
    NEW.id,
    NEW.user_id,
    'application_created',
    'Application created with status ' || NEW.application_status || '.',
    NEW.application_status
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_application_status_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_event_type TEXT := 'status_changed';
BEGIN
  IF NEW.application_status = 'offer' THEN
    v_event_type := 'offer_received';
  ELSIF NEW.application_status = 'withdrawn' THEN
    v_event_type := 'application_withdrawn';
  END IF;

  INSERT INTO public.application_events (
    application_id, user_id, event_type, description, previous_status, new_status
  )
  VALUES (
    NEW.id,
    NEW.user_id,
    v_event_type,
    'Status changed from ' || OLD.application_status || ' to ' || NEW.application_status || '.',
    OLD.application_status,
    NEW.application_status
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_completed_follow_up()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_updated_rows INTEGER;
BEGIN
  UPDATE public.applications
  SET next_follow_up_at = NULL
  WHERE id = NEW.application_id
    AND user_id = NEW.user_id
    AND next_follow_up_at IS NOT NULL;
  GET DIAGNOSTICS v_updated_rows = ROW_COUNT;
  IF v_updated_rows = 0 THEN
    RAISE EXCEPTION 'No scheduled follow-up exists for this application.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_applications_created_event ON public.applications;
CREATE TRIGGER trg_applications_created_event
  AFTER INSERT ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.record_application_created_event();

DROP TRIGGER IF EXISTS trg_applications_status_event ON public.applications;
CREATE TRIGGER trg_applications_status_event
  AFTER UPDATE OF application_status ON public.applications
  FOR EACH ROW
  WHEN (OLD.application_status IS DISTINCT FROM NEW.application_status)
  EXECUTE FUNCTION public.record_application_status_event();

DROP TRIGGER IF EXISTS trg_application_events_complete_follow_up ON public.application_events;
CREATE TRIGGER trg_application_events_complete_follow_up
  AFTER INSERT ON public.application_events
  FOR EACH ROW
  WHEN (NEW.event_type = 'follow_up_completed')
  EXECUTE FUNCTION public.clear_completed_follow_up();

REVOKE ALL ON FUNCTION public.record_application_created_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_application_status_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.clear_completed_follow_up() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_events ENABLE ROW LEVEL SECURITY;
