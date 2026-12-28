-- Rose Marketplace database.
--
-- Grants decide which columns signed-in users can touch. Policies decide which
-- rows. Signed-out visitors get nothing. Each table's rules sit right below it.

-- Block everything by default. Access is granted table by table.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- Helper functions. The API doesn't expose this schema.
create schema private;
grant usage on schema private to authenticated;

create type public.user_role as enum ('user', 'admin');
create type public.listing_status as enum ('active', 'sold', 'hidden', 'removed');
create type public.report_status as enum ('open', 'dismissed', 'upheld');
create type public.item_condition as enum ('new', 'like_new', 'good', 'fair', 'poor');
create type public.item_category as enum (
  'furniture', 'appliances', 'electronics', 'textbooks', 'kitchen',
  'decor', 'clothing', 'sports', 'transportation', 'other'
);

-- Profiles -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null unique,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  role public.user_role not null default 'user',
  created_on timestamptz not null default now()
);

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Listings -------------------------------------------------------------------

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  price_cents integer not null check (price_cents between 0 and 1000000), -- 0 means free
  category public.item_category not null,
  condition public.item_condition not null,
  status public.listing_status not null default 'active',
  created_on timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  removed_at timestamptz,
  removed_by uuid references public.profiles on delete set null,
  check ((status = 'removed') = (removed_at is not null))
);
create index on public.listings (seller_id);

-- Sellers can't change a listing once it is hidden or removed. Admins always can.
create function private.can_edit(seller_id uuid, status public.listing_status) returns boolean
language sql stable set search_path = '' as $$
  select (seller_id = auth.uid() and status in ('active', 'sold')) or private.is_admin();
$$;

alter table public.listings enable row level security;
grant select, delete,
  insert (title, description, price_cents, category, condition),
  update (title, description, price_cents, category, condition, status)
  on public.listings to authenticated;

create policy "read live listings, your own, or all as admin" on public.listings
  for select to authenticated using (
    (status in ('active', 'sold') and expires_at > now())
    or seller_id = (select auth.uid())
    or (select private.is_admin())
  );
create policy "create your own" on public.listings
  for insert to authenticated with check (seller_id = auth.uid());
create policy "edit" on public.listings
  for update to authenticated using (private.can_edit(seller_id, status));
create policy "delete" on public.listings
  for delete to authenticated using (private.can_edit(seller_id, status));

-- Records who removed a listing, and allows restoring it for 7 days.
create function private.track_removal() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.removed_at < now() - interval '7 days' then
    raise exception 'This listing was removed more than 7 days ago and can''t be restored';
  end if;
  new.removed_at := case when new.status = 'removed' then now() end;
  new.removed_by := case when new.status = 'removed' then auth.uid() end;
  return new;
end;
$$;
create trigger track_removal before update of status on public.listings
  for each row when (old.status is distinct from new.status)
  execute function private.track_removal();

-- Profile rules come after listings because they depend on them.
alter table public.profiles enable row level security;
grant select, update (name) on public.profiles to authenticated;

create policy "read yourself, sellers you can see, or all as admin" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or (select private.is_admin())
    or exists (select 1 from public.listings where seller_id = profiles.id)
  );
create policy "edit yourself" on public.profiles
  for update to authenticated using (id = auth.uid());

-- Photos ---------------------------------------------------------------------

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings on delete cascade,
  storage_path text not null unique check (starts_with(storage_path, listing_id || '/')),
  position smallint not null check (position between 0 and 4), -- at most five photos
  unique (listing_id, position)
);

alter table public.photos enable row level security;
grant select, insert (listing_id, storage_path, position), delete on public.photos to authenticated;

create policy "read if you can read the listing" on public.photos
  for select to authenticated using (
    exists (select 1 from public.listings where id = listing_id)
  );
create policy "change if you can edit the listing" on public.photos
  for all to authenticated using (
    exists (select 1 from public.listings l where l.id = listing_id and private.can_edit(l.seller_id, l.status))
  );

-- Tags -----------------------------------------------------------------------

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name ~ '^[a-z0-9][a-z0-9 -]{0,29}$')
);

alter table public.tags enable row level security;
grant select, insert (name) on public.tags to authenticated;

create policy "read all" on public.tags for select to authenticated using (true);
create policy "create" on public.tags for insert to authenticated with check (true);

create table public.listing_tags (
  listing_id uuid references public.listings on delete cascade,
  tag_id uuid references public.tags on delete cascade,
  primary key (listing_id, tag_id)
);

alter table public.listing_tags enable row level security;
grant select, insert, delete on public.listing_tags to authenticated;

create policy "read if you can read the listing" on public.listing_tags
  for select to authenticated using (
    exists (select 1 from public.listings where id = listing_id)
  );
create policy "change if you can edit the listing" on public.listing_tags
  for all to authenticated using (
    exists (select 1 from public.listings l where l.id = listing_id and private.can_edit(l.seller_id, l.status))
  );

-- Reports --------------------------------------------------------------------

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  status public.report_status not null default 'open',
  created_on timestamptz not null default now(),
  unique (listing_id, reporter_id)
);

alter table public.reports enable row level security;
grant select, insert (listing_id, reason), update (status) on public.reports to authenticated;

-- Sellers never see who reported them.
create policy "read your own, or all as admin" on public.reports
  for select to authenticated using (reporter_id = auth.uid() or private.is_admin());
create policy "report someone else's live listing" on public.reports
  for insert to authenticated with check (
    reporter_id = auth.uid()
    and exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id <> auth.uid()
        and l.status = 'active' and l.expires_at > now()
    )
  );
create policy "resolve as admin" on public.reports
  for update to authenticated using (private.is_admin());

-- Accounts -------------------------------------------------------------------

-- Every account needs a Rose email. Passwords are dropped: otherwise someone
-- could sign up with another student's address and keep a working password
-- once that student verified it.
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
create trigger guard_auth_user before insert or update of email, encrypted_password on auth.users
  for each row execute function private.guard_auth_user();

create function private.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, split_part(new.email, '@', 1))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
create trigger sync_profile after insert or update of email on auth.users
  for each row execute function private.sync_profile();

grant execute on function private.is_admin, private.can_edit to authenticated;
grant all on all tables in schema public to service_role;
