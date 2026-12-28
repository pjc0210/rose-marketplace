-- Saving listings and storing photos. Everything here is rolled back at the end.
begin;
select no_plan();

-- Start empty, whatever is in the local database. The rollback restores it.
delete from auth.users;
delete from public.tags;

create function pg_temp.sign_in(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;

-- Saves with sensible defaults, so each test shows only what matters to it.
create function pg_temp.save(photos text[], tags text[] default '{dorm}', id uuid default null, title text default 'Fridge')
returns uuid language sql as $$
  select public.save_listing(title, 'Works', 4000, 'appliances', 'good', tags, photos, id);
$$;
grant execute on function pg_temp.sign_in, pg_temp.save to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@rose-hulman.edu'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@rose-hulman.edu'),
  ('00000000-0000-0000-0000-00000000000d', 'admin@rose-hulman.edu');
update public.profiles set role = 'admin' where email = 'admin@rose-hulman.edu';

select is(has_function_privilege('anon', 'public.save_listing(text,text,integer,public.item_category,public.item_condition,text[],text[],uuid)', 'execute'), false, 'signed-out visitors can''t save listings');
select is((select public from storage.buckets where id = 'listing-photos'), false, 'photos are private');

-- Alice, the seller ----------------------------------------------------------
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');

select lives_ok($$insert into storage.objects (bucket_id, name) select 'listing-photos', '00000000-0000-0000-0000-00000000000a/' || n || '.jpg' from generate_series(1, 4) n$$, 'can upload to your own folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('listing-photos', '00000000-0000-0000-0000-00000000000b/1.jpg')$$, '42501', null, 'can''t upload to someone else''s folder');

select pg_temp.save('{00000000-0000-0000-0000-00000000000a/1.jpg,00000000-0000-0000-0000-00000000000a/2.jpg,00000000-0000-0000-0000-00000000000a/3.jpg}', '{dorm,mini fridge}');
select results_eq('select seller_id, price_cents, status from public.listings', $$values ('00000000-0000-0000-0000-00000000000a'::uuid, 4000, 'active'::public.listing_status)$$, 'creates an active listing owned by you');
select results_eq($$select name from public.tags join public.listing_tags on tag_id = id order by name$$, array['dorm', 'mini fridge'], 'saves tags');
select is((select expires_at - created_on from public.listings), interval '90 days', 'listings last 90 days');

select pg_temp.save('{00000000-0000-0000-0000-00000000000a/3.jpg,00000000-0000-0000-0000-00000000000a/4.jpg,00000000-0000-0000-0000-00000000000a/1.jpg}', '{cold}', (select id from public.listings), 'Mini fridge');
select results_eq('select title from public.listings', array['Mini fridge'], 'updates instead of adding a second listing');
select results_eq('select right(storage_path, 5), position from public.photos order by position', $$values ('3.jpg', 0::smallint), ('4.jpg', 1::smallint), ('1.jpg', 2::smallint)$$, 'removes, adds and reorders photos');
select results_eq($$select name from public.tags join public.listing_tags on tag_id = id$$, array['cold'], 'replaces tags');

select throws_like($$select pg_temp.save('{}')$$, '%1 to 5 photos%', 'needs a photo');
select throws_like($$select pg_temp.save(null)$$, '%1 to 5 photos%', 'can''t skip photos by sending nothing');
select throws_like($$select pg_temp.save('{1,2,3,4,5,6}')$$, '%1 to 5 photos%', 'allows at most five photos');
select throws_like($$select pg_temp.save('{1}', '{}')$$, '%1 to 5 tags%', 'needs a tag');
select throws_ok($$select pg_temp.save('{00000000-0000-0000-0000-00000000000b/1.jpg}')$$, '42501', null, 'can''t use a photo from someone else''s folder');
select is((select count(*) from public.listings), 1::bigint, 'a failed save leaves nothing behind');

-- Bob, a buyer ---------------------------------------------------------------
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');

select throws_like($$select pg_temp.save('{00000000-0000-0000-0000-00000000000b/1.jpg}', '{dorm}', (select id from public.listings))$$, '%can''t edit this listing%', 'can''t save over someone else''s listing');
select results_eq($$select right(name, 5) from storage.objects where bucket_id = 'listing-photos' order by name$$, array['1.jpg', '3.jpg', '4.jpg'], 'can view photos in use, but not leftover files');

select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');
select lives_ok($$update public.listings set status = 'pending'$$, 'sellers can mark an item as pending');
select lives_ok($$update public.listings set title = 'Still editable'$$, 'sellers can edit a pending item');
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');
select results_eq('select title from public.listings', array['Still editable'], 'others can see a pending item');
select lives_ok($$insert into public.reports (listing_id, reason) select id, 'Spam' from public.listings$$, 'others can report a pending item');

-- Admin ----------------------------------------------------------------------
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000d');

select lives_ok($$select pg_temp.save('{00000000-0000-0000-0000-00000000000a/1.jpg}', '{dorm}', (select id from public.listings), 'Fixed title')$$, 'admins can edit any listing');
update public.listings set status = 'hidden';

select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');
select is((select count(*) from storage.objects where bucket_id = 'listing-photos'), 0::bigint, 'photos of a hidden listing can''t be viewed');

select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');
select throws_like($$select pg_temp.save('{00000000-0000-0000-0000-00000000000a/1.jpg}', '{dorm}', (select id from public.listings))$$, '%can''t edit this listing%', 'sellers can''t edit a hidden listing');

reset role;
select * from finish();
rollback;
