-- Tables and permission rules for Rose Marketplace.
--
-- Row level security decides which rows a user can touch. Column grants decide
-- which fields. A signed-out visitor (anon) is granted nothing.

-- Nothing is reachable through the API unless it is granted below.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Helper functions live here because the API doesn't expose this schema.
create schema private;
grant usage on schema private to authenticated;

------------------------------------------------------------------------------
-- Tables
------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  role text not null default 'user' check (role in ('user', 'admin')),
  created_on timestamptz not null default now()
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  -- Whole cents avoid rounding errors. 0 means free.
  price_cents integer not null check (price_cents between 0 and 1000000),
  category text not null check (category in (
    'furniture', 'appliances', 'electronics', 'textbooks', 'kitchen',
    'decor', 'clothing', 'sports', 'transportation', 'other'
  )),
  condition text not null check (condition in ('new', 'like_new', 'good', 'fair', 'poor')),
  status text not null default 'active' check (status in ('active', 'sold', 'hidden', 'removed')),
  created_on timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  removed_at timestamptz,
  removed_by uuid references public.profiles (id) on delete set null,
  check ((status = 'removed') = (removed_at is not null))
);
create index listings_seller_id_idx on public.listings (seller_id);
create index listings_feed_idx on public.listings (created_on desc) where status = 'active';

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  storage_path text not null unique,
  -- Five positions means at most five photos.
  position smallint not null check (position between 0 and 4),
  unique (listing_id, position),
  check (starts_with(storage_path, listing_id::text || '/'))
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name ~ '^[a-z0-9][a-z0-9 -]{0,29}$')
);

create table public.listing_tags (
  listing_id uuid not null references public.listings (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (listing_id, tag_id)
);
create index listing_tags_tag_id_idx on public.listing_tags (tag_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'upheld')),
  created_on timestamptz not null default now(),
  unique (listing_id, reporter_id)
);
create index reports_reporter_id_idx on public.reports (reporter_id);

------------------------------------------------------------------------------
-- Accounts
------------------------------------------------------------------------------

-- Every account must have a Rose email, however it is created or changed.
-- Passwords are dropped: otherwise someone could sign up with another
-- student's address and keep a working password once that student verified it.
create function private.guard_auth_user() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.email is null or new.email !~* '^[^@[:space:]]+@rose-hulman\.edu$' then
    raise exception 'Only @rose-hulman.edu emails can use Rose Marketplace';
  end if;
  new.encrypted_password := null;
  return new;
end;
$$;

create trigger guard_auth_user
  before insert or update of email, encrypted_password on auth.users
  for each row execute function private.guard_auth_user();

create function private.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, lower(new.email), left(split_part(new.email, '@', 1), 80))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger sync_profile
  after insert or update of email on auth.users
  for each row execute function private.sync_profile();

-- Security definer so policies can check the role without reading profiles as the user.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

------------------------------------------------------------------------------
-- Admin removal, with a 7-day restore window
------------------------------------------------------------------------------

create function private.track_removal() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'removed' then
    new.removed_at := now();
    new.removed_by := auth.uid();
  else
    if old.removed_at < now() - interval '7 days' then
      raise exception 'This listing was removed more than 7 days ago and can''t be restored';
    end if;
    new.removed_at := null;
    new.removed_by := null;
  end if;
  return new;
end;
$$;

create trigger track_removal
  before update of status on public.listings
  for each row when (old.status is distinct from new.status)
  execute function private.track_removal();

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin() to authenticated;

------------------------------------------------------------------------------
-- Column grants
------------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

grant select on public.profiles, public.listings, public.photos, public.tags,
  public.listing_tags, public.reports to authenticated;

grant update (name) on public.profiles to authenticated;

grant insert (title, description, price_cents, category, condition),
  update (title, description, price_cents, category, condition, status),
  delete on public.listings to authenticated;

grant insert (listing_id, storage_path, position), delete on public.photos to authenticated;
grant insert (name) on public.tags to authenticated;
grant insert (listing_id, tag_id), delete on public.listing_tags to authenticated;
grant insert (listing_id, reason), update (status) on public.reports to authenticated;

------------------------------------------------------------------------------
-- Row level security
------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.photos enable row level security;
alter table public.tags enable row level security;
alter table public.listing_tags enable row level security;
alter table public.reports enable row level security;

-- Listings: everyone signed in sees live ones. Sellers also see their own.
create policy "read live, own, or as admin" on public.listings
  for select to authenticated using (
    (status in ('active', 'sold') and expires_at > now())
    or seller_id = (select auth.uid())
    or (select private.is_admin())
  );

create policy "create own" on public.listings
  for insert to authenticated with check (seller_id = (select auth.uid()));

-- Sellers can't edit, delete or revive a listing that is hidden or removed.
create policy "update own or as admin" on public.listings
  for update to authenticated
  using (
    (seller_id = (select auth.uid()) and status in ('active', 'sold'))
    or (select private.is_admin())
  )
  with check (
    (seller_id = (select auth.uid()) and status in ('active', 'sold'))
    or (select private.is_admin())
  );

create policy "delete own or as admin" on public.listings
  for delete to authenticated using (
    (seller_id = (select auth.uid()) and status in ('active', 'sold'))
    or (select private.is_admin())
  );

-- Profiles: yourself, plus sellers of listings you can see (so you can contact them).
create policy "read self, visible sellers, or as admin" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or (select private.is_admin())
    or exists (select 1 from public.listings l where l.seller_id = profiles.id)
  );

create policy "update self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Photos and tags on a listing follow that listing's rules.
create policy "read with listing" on public.photos
  for select to authenticated using (
    exists (select 1 from public.listings l where l.id = listing_id)
  );
create policy "add to own listing" on public.photos
  for insert to authenticated with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid()) and l.status in ('active', 'sold')
    )
  );
create policy "delete from own listing or as admin" on public.photos
  for delete to authenticated using (
    (select private.is_admin())
    or exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid()) and l.status in ('active', 'sold')
    )
  );

create policy "read with listing" on public.listing_tags
  for select to authenticated using (
    exists (select 1 from public.listings l where l.id = listing_id)
  );
create policy "add to own listing or as admin" on public.listing_tags
  for insert to authenticated with check (
    (select private.is_admin())
    or exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid()) and l.status in ('active', 'sold')
    )
  );
create policy "delete from own listing or as admin" on public.listing_tags
  for delete to authenticated using (
    (select private.is_admin())
    or exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid()) and l.status in ('active', 'sold')
    )
  );

create policy "read all" on public.tags for select to authenticated using (true);
create policy "create" on public.tags for insert to authenticated with check (true);

-- Reports: only the reporter and admins can see one, never the seller.
create policy "read own or as admin" on public.reports
  for select to authenticated using (
    reporter_id = (select auth.uid()) or (select private.is_admin())
  );
create policy "report someone else's live listing" on public.reports
  for insert to authenticated with check (
    reporter_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id and l.status = 'active'
        and l.expires_at > now() and l.seller_id <> (select auth.uid())
    )
  );
create policy "resolve as admin" on public.reports
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
