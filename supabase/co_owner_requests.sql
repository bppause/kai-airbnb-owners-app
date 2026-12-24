-- Co-owner requests — run in the Supabase SQL Editor (safe to re-run).
-- Also part of supabase/schema.sql.
--
-- Someone asking to be a co-owner of a unit that already has an owner
-- (they typed its number in the registration or add-unit form and said
-- they co-own it). Only the unit's main owner approves — which adds them
-- to listings.co_owners — or declines. status: pending | approved |
-- declined | cancelled (withdrawn by them, or settled by another answer).
create table if not exists public.co_owner_requests (
  id text primary key,
  community_id text not null default 'kai',
  listing_id text not null references public.listings(id) on delete cascade,
  requester_uid text not null,
  requester_email text not null default '',
  first_name text not null default '',
  middle_name text not null default '',
  last_name text not null default '',
  whatsapp text not null default '',
  status text not null default 'pending',
  reason text not null default '',
  decided_by_uid text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_co_owner_requests_listing
  on public.co_owner_requests(listing_id, status);
create index if not exists idx_co_owner_requests_requester
  on public.co_owner_requests(requester_uid, created_at);
alter table public.co_owner_requests disable row level security;
