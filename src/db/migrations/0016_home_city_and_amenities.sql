-- Home City per coach team (auto-fills the posting form) and on the listing itself, so a
-- coach's city still shows when they post as the away side with no field. Plus two more
-- amenity chips for the optional posting step. Per Javi, Dec 2026. Hand-authored, same
-- reason as 0007 onward.
alter table public.coach_teams add column if not exists home_city text;
--> statement-breakpoint
alter table public.listings add column if not exists home_city text;
--> statement-breakpoint
alter table public.listings add column if not exists lights_available boolean not null default false;
--> statement-breakpoint
alter table public.listings add column if not exists athletic_trainer boolean not null default false;
