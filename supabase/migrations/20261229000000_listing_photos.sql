-- Private photo storage, and a function that saves a whole listing at once.

-- Storage --------------------------------------------------------------------

-- Photos are compressed in the browser first, so 1 MB is plenty.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', false, 1048576, '{image/jpeg}');

-- Files live at <seller id>/<random>.jpg.
create function private.owns_folder(path text) returns boolean
language sql stable set search_path = '' as $$
  select starts_with(path, auth.uid() || '/') or private.is_admin();
$$;
grant execute on function private.owns_folder to authenticated;

create policy "view photos of listings you can read" on storage.objects
  for select to authenticated using (
    bucket_id = 'listing-photos'
    and (
      private.owns_folder(name)
      or exists (select 1 from public.photos where storage_path = objects.name)
    )
  );
create policy "upload to your own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'listing-photos' and private.owns_folder(name)
  );
-- A file still used by a listing stays, so sellers can't erase one under review.
create policy "delete your own unused files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'listing-photos'
    and private.owns_folder(name)
    and not exists (select 1 from public.photos where storage_path = objects.name)
  );

-- Photo rows -----------------------------------------------------------------

-- A photo must come from the seller's folder. Otherwise someone could attach
-- another student's hidden photo to their own listing to see it.
alter table public.photos drop constraint photos_check;
alter policy "change if you can edit the listing" on public.photos using (
  exists (
    select 1 from public.listings l
    where l.id = listing_id
      and private.can_edit(l.seller_id, l.status)
      and starts_with(storage_path, l.seller_id || '/')
  )
);

-- Lets one statement renumber a listing's photos.
grant update (position) on public.photos to authenticated;
alter table public.photos drop constraint photos_listing_id_position_key;
alter table public.photos add unique (listing_id, position) deferrable;

-- Saving ---------------------------------------------------------------------

-- Creates a listing, or updates the one in p_id. Everything is saved or nothing
-- is. It runs as the signed-in user, so all the policies above still apply.
create function public.save_listing(
  p_title text,
  p_description text,
  p_price_cents integer,
  p_category public.item_category,
  p_condition public.item_condition,
  p_tags text[],
  p_photos text[], -- storage paths in display order
  p_id uuid default null
) returns uuid
language plpgsql set search_path = '' as $$
declare
  saved_id uuid;
begin
  if coalesce(cardinality(p_photos), 0) not between 1 and 5 then
    raise exception 'A listing needs 1 to 5 photos';
  end if;
  if coalesce(cardinality(p_tags), 0) not between 1 and 5 then
    raise exception 'A listing needs 1 to 5 tags';
  end if;

  if p_id is null then
    insert into public.listings (title, description, price_cents, category, condition)
    values (p_title, p_description, p_price_cents, p_category, p_condition)
    returning id into saved_id;
  else
    update public.listings
    set title = p_title, description = p_description, price_cents = p_price_cents,
        category = p_category, condition = p_condition
    where id = p_id
    returning id into saved_id;
    if saved_id is null then
      raise exception 'You can''t edit this listing';
    end if;
  end if;

  delete from public.photos
  where listing_id = saved_id and storage_path <> all (p_photos);
  update public.photos set position = array_position(p_photos, storage_path) - 1
  where listing_id = saved_id;
  insert into public.photos (listing_id, storage_path, position)
  select saved_id, path, place - 1
  from unnest(p_photos) with ordinality as new_photos (path, place)
  where path not in (select storage_path from public.photos where listing_id = saved_id);

  insert into public.tags (name) select unnest(p_tags) on conflict do nothing;
  delete from public.listing_tags where listing_id = saved_id;
  insert into public.listing_tags (listing_id, tag_id)
  select saved_id, id from public.tags where name = any (p_tags);

  return saved_id;
end;
$$;
grant execute on function public.save_listing to authenticated;
