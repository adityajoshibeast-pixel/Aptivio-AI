-- Phase 4 Milestone 5: in-app notifications and reminder processing

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id TEXT PRIMARY KEY REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  follow_up_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  follow_up_reminder_days SMALLINT[] NOT NULL DEFAULT ARRAY[1, 0]::SMALLINT[]
    CHECK (
      follow_up_reminder_days <@ ARRAY[0, 1, 3, 7, 14, 30]::SMALLINT[]
      AND cardinality(follow_up_reminder_days) <= 6
      AND (NOT follow_up_reminders_enabled OR cardinality(follow_up_reminder_days) > 0)
    ),
  deadline_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  deadline_reminder_days SMALLINT[] NOT NULL DEFAULT ARRAY[7, 1, 0]::SMALLINT[]
    CHECK (
      deadline_reminder_days <@ ARRAY[0, 1, 3, 7, 14, 30]::SMALLINT[]
      AND cardinality(deadline_reminder_days) <= 6
      AND (NOT deadline_reminders_enabled OR cardinality(deadline_reminder_days) > 0)
    ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('follow_up', 'deadline')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 600),
  source_date DATE NOT NULL,
  reminder_days_before SMALLINT NOT NULL CHECK (reminder_days_before BETWEEN -1 AND 30),
  read_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_notification_reminder_category CHECK (
    (category = 'follow_up' AND reminder_days_before BETWEEN -1 AND 30)
    OR (category = 'deadline' AND reminder_days_before BETWEEN 0 AND 30)
  ),
  CONSTRAINT uq_notification_reminder UNIQUE (
    user_id, application_id, category, source_date, reminder_days_before
  )
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, created_at DESC)
  WHERE read_at IS NULL AND resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_application
  ON public.notifications(application_id)
  WHERE application_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_notifications_updated_at ON public.notifications;
CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.resolve_unlinked_application_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.application_id IS NOT NULL AND NEW.application_id IS NULL THEN
    NEW.resolved_at := COALESCE(NEW.resolved_at, NOW());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_resolve_unlinked_application_notification ON public.notifications;
CREATE TRIGGER trg_resolve_unlinked_application_notification
  BEFORE UPDATE OF application_id ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.resolve_unlinked_application_notification();

CREATE OR REPLACE FUNCTION public.resolve_changed_application_notifications()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.notifications
  SET resolved_at = NOW()
  WHERE application_id = NEW.id
    AND user_id = NEW.user_id
    AND resolved_at IS NULL
    AND (
      (
        category = 'follow_up'
        AND (
          OLD.next_follow_up_at IS DISTINCT FROM NEW.next_follow_up_at
          OR NEW.application_status IN ('rejected', 'withdrawn')
        )
      )
      OR (
        category = 'deadline'
        AND (
          OLD.application_deadline IS DISTINCT FROM NEW.application_deadline
          OR NEW.application_status IN ('offer', 'rejected', 'withdrawn')
        )
      )
    );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_resolve_changed_application_notifications ON public.applications;
CREATE TRIGGER trg_resolve_changed_application_notifications
  AFTER UPDATE OF next_follow_up_at, application_deadline, application_status
  ON public.applications
  FOR EACH ROW
  WHEN (
    OLD.next_follow_up_at IS DISTINCT FROM NEW.next_follow_up_at
    OR OLD.application_deadline IS DISTINCT FROM NEW.application_deadline
    OR OLD.application_status IS DISTINCT FROM NEW.application_status
  )
  EXECUTE FUNCTION public.resolve_changed_application_notifications();

CREATE OR REPLACE FUNCTION public.resolve_disabled_notification_preferences()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.notifications
  SET resolved_at = NOW()
  WHERE user_id = NEW.user_id
    AND resolved_at IS NULL
    AND (
      (
        category = 'follow_up'
        AND (
          NOT NEW.follow_up_reminders_enabled
          OR (
            reminder_days_before >= 0
            AND NOT (reminder_days_before = ANY(NEW.follow_up_reminder_days))
          )
        )
      )
      OR (
        category = 'deadline'
        AND (
          NOT NEW.deadline_reminders_enabled
          OR NOT (reminder_days_before = ANY(NEW.deadline_reminder_days))
        )
      )
    );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_resolve_disabled_notification_preferences ON public.notification_preferences;
CREATE TRIGGER trg_resolve_disabled_notification_preferences
  AFTER INSERT OR UPDATE ON public.notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.resolve_disabled_notification_preferences();

CREATE OR REPLACE FUNCTION public.process_application_reminders(p_as_of DATE DEFAULT CURRENT_DATE)
RETURNS TABLE (upserted_count INTEGER, resolved_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_upserted_count INTEGER := 0;
  v_resolved_count INTEGER := 0;
BEGIN
  UPDATE public.notifications AS n
  SET resolved_at = NOW()
  WHERE n.resolved_at IS NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.applications AS a
      LEFT JOIN public.notification_preferences AS p ON p.user_id = a.user_id
      WHERE a.id = n.application_id
        AND a.user_id = n.user_id
        AND (
          (
            n.category = 'follow_up'
            AND a.next_follow_up_at = n.source_date
            AND a.application_status NOT IN ('rejected', 'withdrawn')
            AND COALESCE(p.follow_up_reminders_enabled, TRUE)
            AND (
              (
                n.reminder_days_before = -1
                AND n.source_date < p_as_of
              )
              OR (
                n.reminder_days_before >= 0
                AND n.source_date >= p_as_of
                AND n.source_date - p_as_of = n.reminder_days_before
                AND n.reminder_days_before = ANY(
                  COALESCE(p.follow_up_reminder_days, ARRAY[1, 0]::SMALLINT[])
                )
              )
            )
          )
          OR (
            n.category = 'deadline'
            AND a.application_deadline = n.source_date
            AND a.application_deadline >= p_as_of
            AND a.application_status NOT IN ('offer', 'rejected', 'withdrawn')
            AND COALESCE(p.deadline_reminders_enabled, TRUE)
            AND n.reminder_days_before >= 0
            AND n.source_date - p_as_of = n.reminder_days_before
            AND n.reminder_days_before = ANY(
              COALESCE(p.deadline_reminder_days, ARRAY[7, 1, 0]::SMALLINT[])
            )
          )
        )
    );
  GET DIAGNOSTICS v_resolved_count = ROW_COUNT;

  WITH candidates AS (
    SELECT
      a.user_id,
      a.id AS application_id,
      'follow_up'::TEXT AS category,
      CASE
        WHEN reminder.days_before = -1 THEN 'Follow-up overdue'
        WHEN reminder.days_before = 0 THEN 'Follow-up due today'
        ELSE 'Follow-up in ' || reminder.days_before || ' days'
      END AS title,
      'Open this application to review and complete the scheduled follow-up.'::TEXT AS body,
      a.next_follow_up_at AS source_date,
      reminder.days_before AS reminder_days_before
    FROM public.applications AS a
    LEFT JOIN public.notification_preferences AS p ON p.user_id = a.user_id
    CROSS JOIN LATERAL unnest(
      COALESCE(p.follow_up_reminder_days, ARRAY[1, 0]::SMALLINT[])
    ) AS reminder(days_before)
    WHERE COALESCE(p.follow_up_reminders_enabled, TRUE)
      AND a.next_follow_up_at >= p_as_of
      AND a.next_follow_up_at - p_as_of = reminder.days_before
      AND a.application_status NOT IN ('rejected', 'withdrawn')

    UNION ALL

    SELECT
      a.user_id,
      a.id AS application_id,
      'follow_up'::TEXT AS category,
      'Follow-up overdue'::TEXT AS title,
      'Open this application to review and complete the overdue follow-up.'::TEXT AS body,
      a.next_follow_up_at AS source_date,
      -1::SMALLINT AS reminder_days_before
    FROM public.applications AS a
    LEFT JOIN public.notification_preferences AS p ON p.user_id = a.user_id
    WHERE COALESCE(p.follow_up_reminders_enabled, TRUE)
      AND a.next_follow_up_at < p_as_of
      AND a.application_status NOT IN ('rejected', 'withdrawn')

    UNION ALL

    SELECT
      a.user_id,
      a.id AS application_id,
      'deadline'::TEXT AS category,
      CASE
        WHEN reminder.days_before = 0 THEN 'Application deadline is today'
        ELSE 'Application deadline in ' || reminder.days_before || ' days'
      END AS title,
      'Open this application to review its upcoming deadline.'::TEXT AS body,
      a.application_deadline AS source_date,
      reminder.days_before AS reminder_days_before
    FROM public.applications AS a
    LEFT JOIN public.notification_preferences AS p ON p.user_id = a.user_id
    CROSS JOIN LATERAL unnest(
      COALESCE(p.deadline_reminder_days, ARRAY[7, 1, 0]::SMALLINT[])
    ) AS reminder(days_before)
    WHERE COALESCE(p.deadline_reminders_enabled, TRUE)
      AND a.application_deadline >= p_as_of
      AND a.application_deadline - p_as_of = reminder.days_before
      AND a.application_status NOT IN ('offer', 'rejected', 'withdrawn')
  )
  INSERT INTO public.notifications (
    user_id,
    application_id,
    category,
    title,
    body,
    source_date,
    reminder_days_before
  )
  SELECT
    user_id,
    application_id,
    category,
    title,
    body,
    source_date,
    reminder_days_before
  FROM candidates
  ON CONFLICT (user_id, application_id, category, source_date, reminder_days_before)
  DO UPDATE SET
    title = EXCLUDED.title,
    body = EXCLUDED.body,
    resolved_at = NULL,
    updated_at = NOW();

  GET DIAGNOSTICS v_upserted_count = ROW_COUNT;
  RETURN QUERY SELECT v_upserted_count, v_resolved_count;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_changed_application_notifications() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resolve_disabled_notification_preferences() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resolve_unlinked_application_notification() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.process_application_reminders(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_application_reminders(DATE) TO service_role;

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notification_preferences_deny_client_access ON public.notification_preferences;
CREATE POLICY notification_preferences_deny_client_access
  ON public.notification_preferences
  FOR ALL TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

DROP POLICY IF EXISTS notifications_deny_client_access ON public.notifications;
CREATE POLICY notifications_deny_client_access
  ON public.notifications
  FOR ALL TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'aptivio-application-reminders';

SELECT cron.schedule(
  'aptivio-application-reminders',
  '0 8 * * *',
  'SELECT public.process_application_reminders(CURRENT_DATE);'
);
