-- ============================================================================
-- Aptivio AI — Phase 3 Floating Assistant
-- Migration: 003_phase3_assistant.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  title TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  firebase_uid TEXT NOT NULL REFERENCES public.user_profiles(firebase_uid) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 20000),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'streaming', 'failed')),
  model_name TEXT,
  token_usage JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.ai_messages
  ADD COLUMN IF NOT EXISTS status TEXT;
UPDATE public.ai_messages SET status = 'completed' WHERE status IS NULL;
ALTER TABLE public.ai_messages
  ALTER COLUMN status SET DEFAULT 'completed',
  ALTER COLUMN status SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ai_messages_status_check'
  ) THEN
    ALTER TABLE public.ai_messages
      ADD CONSTRAINT ai_messages_status_check
      CHECK (status IN ('completed', 'streaming', 'failed'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ai_conversations_firebase_uid
  ON public.ai_conversations(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_updated_at
  ON public.ai_conversations(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation_id
  ON public.ai_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_firebase_uid
  ON public.ai_messages(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_ai_messages_created_at
  ON public.ai_messages(created_at);

DROP TRIGGER IF EXISTS trg_ai_conversations_updated_at ON public.ai_conversations;
CREATE TRIGGER trg_ai_conversations_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
