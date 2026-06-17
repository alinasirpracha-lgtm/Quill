-- =============================================================
-- 005_cron.sql — Schedule recurring task generation via pg_cron
-- Requires: pg_cron extension (enabled by default on Supabase)
-- =============================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'generate-recurring-tasks',
      '0 1 * * *',
      $cron$
        SELECT net.http_post(
          url    := current_setting('app.supabase_url') || '/functions/v1/generate-recurring-tasks',
          headers := jsonb_build_object(
            'Content-Type',  'application/json',
            'Authorization', 'Bearer ' || current_setting('app.service_role_key')
          ),
          body   := '{}'::jsonb
        );
      $cron$
    );
  END IF;
END;
$$;
