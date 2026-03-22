-- Log blocked NSFW / policy prompts (written by Edge Function with service role)
CREATE TABLE public.nsfw_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  prompt TEXT,
  reason TEXT,
  confidence NUMERIC,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_nsfw_attempts_user_id ON public.nsfw_attempts(user_id);
CREATE INDEX idx_nsfw_attempts_created_at ON public.nsfw_attempts(created_at DESC);

ALTER TABLE public.nsfw_attempts ENABLE ROW LEVEL SECURITY;
