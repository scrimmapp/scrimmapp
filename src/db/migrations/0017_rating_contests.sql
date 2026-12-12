-- "Contest / Report Rating" per Javi, Dec 2026: the coach who received a rating can flag it
-- once (accidental rating, match didn't happen, inaccurate). The flag is emailed to
-- info@scrimmapp.com for review; these columns record it so the UI can show "Under review"
-- and block repeat reports. Hand-authored, same reason as 0007 onward.
alter table public.ratings add column if not exists contested_at timestamp with time zone;
--> statement-breakpoint
alter table public.ratings add column if not exists contest_reason text;
--> statement-breakpoint
alter table public.ratings add column if not exists contest_note text;
