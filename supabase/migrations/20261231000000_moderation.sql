-- Hides listings after two reports, and gives admins ways to review them.

-- Hiding ---------------------------------------------------------------------

-- Remembers whether an item was for sale, pending or sold, so that restoring
-- the listing puts it back as it was.
alter table public.listings add column status_before_hidden public.listing_status;

create or replace function private.track_removal() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.removed_at < now() - interval '7 days' then
    raise exception 'This listing was removed more than 7 days ago and can''t be restored';
  end if;
  if old.status not in ('hidden', 'removed') then
    new.status_before_hidden := old.status;
  end if;
  new.removed_at := case when new.status = 'removed' then now() end;
  new.removed_by := case when new.status = 'removed' then auth.uid() end;
  return new;
end;
$$;

-- Each person can report a listing once, so two open reports mean two people.
-- Security definer because the reporter isn't allowed to change the listing.
create function private.hide_reported_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Two reports sent at the same moment take turns here, so neither is missed.
  -- A plain "for update" would make them block each other, and one would fail.
  perform 1 from public.listings where id = new.listing_id for no key update;

  if (select count(*) from public.reports where listing_id = new.listing_id and status = 'open') >= 2 then
    update public.listings set status = 'hidden'
    where id = new.listing_id and status not in ('hidden', 'removed');
  end if;
  return new;
end;
$$;
create trigger hide_reported_listing after insert on public.reports
  for each row execute function private.hide_reported_listing();

-- Admin actions --------------------------------------------------------------

create function private.require_admin() returns void
language plpgsql set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can do this' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- The listing was fine. Dismissed reports no longer count toward hiding it.
create function public.dismiss_reports(p_listing_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform private.require_admin();
  update public.reports set status = 'dismissed'
  where listing_id = p_listing_id and status = 'open';
  update public.listings set status = coalesce(status_before_hidden, 'active')
  where id = p_listing_id and status = 'hidden';
end;
$$;

-- The reports were right.
create function public.remove_listing(p_listing_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform private.require_admin();
  update public.reports set status = 'upheld'
  where listing_id = p_listing_id and status = 'open';
  update public.listings set status = 'removed'
  where id = p_listing_id and status <> 'removed';
end;
$$;

-- Undoes a removal. track_removal refuses after 7 days.
create function public.restore_listing(p_listing_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform private.require_admin();
  update public.listings set status = coalesce(status_before_hidden, 'active')
  where id = p_listing_id and status = 'removed';
end;
$$;

grant execute on function private.require_admin, public.dismiss_reports,
  public.remove_listing, public.restore_listing to authenticated;
