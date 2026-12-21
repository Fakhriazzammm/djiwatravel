-- Runtime grants for the tables created in 095_firsty_package_usage_reconcile.sql. 095 shipped
-- without them, so the app role got "permission denied" instead of the guarded "undefined table".
-- DELETE is not granted: no application path deletes these rows.
-- Rollback: REVOKE the same privileges.
GRANT SELECT, INSERT, UPDATE ON public.firsty_packages TO djiwatravel_app;
GRANT SELECT, INSERT, UPDATE ON public.firsty_package_usage TO djiwatravel_app;
GRANT SELECT, INSERT, UPDATE ON public.firsty_reconcile_runs TO djiwatravel_app;
