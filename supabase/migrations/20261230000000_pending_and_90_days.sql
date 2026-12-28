-- Listings last 90 days, including the ones already posted.
alter table public.listings alter column expires_at set default now() + interval '90 days';
update public.listings set expires_at = created_on + interval '90 days';

-- Sellers can mark an item as pending: a buyer is lined up, but it isn't sold yet.
alter type public.listing_status add value 'pending' after 'active';

-- Pending listings follow the same rules as active ones. These rules now name
-- the statuses that are blocked, so they don't change if a status is added.
create or replace function private.can_edit(seller_id uuid, status public.listing_status) returns boolean
language sql stable set search_path = '' as $$
  select (seller_id = auth.uid() and status not in ('hidden', 'removed')) or private.is_admin();
$$;

alter policy "read live listings, your own, or all as admin" on public.listings using (
  (status not in ('hidden', 'removed') and expires_at > now())
  or seller_id = (select auth.uid())
  or (select private.is_admin())
);

alter policy "report someone else's live listing" on public.reports with check (
  reporter_id = auth.uid()
  and exists (
    select 1 from public.listings l
    where l.id = listing_id and l.seller_id <> auth.uid()
      and l.status not in ('sold', 'hidden', 'removed') and l.expires_at > now()
  )
);
