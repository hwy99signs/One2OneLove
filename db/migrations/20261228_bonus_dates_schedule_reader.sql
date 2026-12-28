-- Isolated campaign prelaunch only. NOLOGIN until the authenticated admin service is approved.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='bonus_dates_schedule_reader') THEN
    CREATE ROLE bonus_dates_schedule_reader NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
END $$;
GRANT CONNECT ON DATABASE one2onelove TO bonus_dates_schedule_reader;
GRANT USAGE ON SCHEMA public TO bonus_dates_schedule_reader;
GRANT SELECT ON public.bonus_dates_2027_admin_schedule TO bonus_dates_schedule_reader;
