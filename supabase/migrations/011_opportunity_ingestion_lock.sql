CREATE TABLE IF NOT EXISTS public.opportunity_ingestion_locks (
  lock_name TEXT PRIMARY KEY CHECK (lock_name = 'opportunity_ingestion'),
  owner_token UUID NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.opportunity_ingestion_locks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS opportunity_ingestion_locks_deny_client_access
  ON public.opportunity_ingestion_locks;
CREATE POLICY opportunity_ingestion_locks_deny_client_access
  ON public.opportunity_ingestion_locks
  FOR ALL TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

REVOKE ALL ON TABLE public.opportunity_ingestion_locks FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.try_acquire_opportunity_ingestion_lock(p_owner_token UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  did_acquire BOOLEAN := FALSE;
  lock_now TIMESTAMPTZ := clock_timestamp();
BEGIN
  IF p_owner_token IS NULL THEN
    RAISE EXCEPTION 'A lock owner token is required.';
  END IF;

  INSERT INTO public.opportunity_ingestion_locks AS current_lock
    (lock_name, owner_token, expires_at)
  VALUES
    ('opportunity_ingestion', p_owner_token, lock_now + INTERVAL '30 minutes')
  ON CONFLICT (lock_name) DO UPDATE
    SET owner_token = EXCLUDED.owner_token,
        expires_at = EXCLUDED.expires_at
    WHERE current_lock.expires_at <= lock_now
       OR current_lock.owner_token = EXCLUDED.owner_token
  RETURNING TRUE INTO did_acquire;

  RETURN COALESCE(did_acquire, FALSE);
END;
$$;

CREATE OR REPLACE FUNCTION public.release_opportunity_ingestion_lock(p_owner_token UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  rows_deleted INTEGER;
BEGIN
  IF p_owner_token IS NULL THEN
    RETURN FALSE;
  END IF;

  DELETE FROM public.opportunity_ingestion_locks
  WHERE lock_name = 'opportunity_ingestion'
    AND owner_token = p_owner_token;
  GET DIAGNOSTICS rows_deleted = ROW_COUNT;
  RETURN rows_deleted = 1;
END;
$$;

REVOKE ALL ON FUNCTION public.try_acquire_opportunity_ingestion_lock(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_opportunity_ingestion_lock(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.try_acquire_opportunity_ingestion_lock(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_opportunity_ingestion_lock(UUID) TO service_role;
