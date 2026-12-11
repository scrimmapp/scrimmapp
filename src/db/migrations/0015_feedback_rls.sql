-- feedback was created without RLS, so the public anon key could read, edit and delete
-- submissions (including visitors' contact emails) through Supabase's REST API. The app
-- itself writes through the server's direct DB connection, which bypasses RLS, so no
-- policies are needed: enabling RLS with none simply closes the REST API off entirely.
alter table public.feedback enable row level security;
