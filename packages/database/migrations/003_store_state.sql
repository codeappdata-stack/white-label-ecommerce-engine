-- ==============================================================================
-- Schema Migration 003: Server-Side Persistent Store State for Admin & Mobile APIs
-- Strictly accessible via backend service_role key (no public/anon RLS policies)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.app_store_state (
    tenant_id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.app_store_state ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION update_timestamp_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_app_store_state_updated_at
BEFORE UPDATE ON public.app_store_state
FOR EACH ROW EXECUTE FUNCTION update_timestamp_column();
