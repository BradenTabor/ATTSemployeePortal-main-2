-- =============================================================================
-- Payroll hours reminder SMS: Mon–Thu 6:00 PM America/Chicago
--
-- Replaces the Thu–Sat 8:00 AM CT schedule from 20260521120000. The pg_cron job
-- names (…-utc14 / …-utc13) are kept because the cron-monitoring views and
-- functions reference them; only their schedules change. Jobs are altered in
-- place so their existing Bearer service-role Authorization header is kept.
--
--   …-utc14  00:00 UTC Tue–Fri = 6:00 PM CST (Mon–Thu local time)
--   …-utc13  23:00 UTC Mon–Thu = 6:00 PM CDT (Mon–Thu local time)
--
-- The Edge Function wall-clock guard (isSixPmChicago) selects the slot that
-- lands on true 6:00 PM Central; the other slot skips with HTTP 200.
-- =============================================================================

DO $$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'payroll-hours-reminder-sms-utc14'
  LIMIT 1;

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.alter_job(v_job_id, schedule := '0 0 * * 2,3,4,5');
  ELSE
    RAISE NOTICE 'payroll-hours-reminder-sms-utc14 not found - run deploy-cron-auth.sh';
  END IF;

  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'payroll-hours-reminder-sms-utc13'
  LIMIT 1;

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.alter_job(v_job_id, schedule := '0 23 * * 1,2,3,4');
  ELSE
    RAISE NOTICE 'payroll-hours-reminder-sms-utc13 not found - run deploy-cron-auth.sh';
  END IF;
END
$$;

COMMENT ON TABLE public.payroll_reminder_sms_log IS
  'Audit log for payroll hours reminder SMS (Mon/Tue=1, Wed=2, Thu=3).';
