-- Proves the permission rules. Everything here is rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Start empty, whatever is in the local database. The rollback restores it.
delete from auth.users;
delete from public.tags;

-- Acts as a signed-in user for the statements that follow.
create function pg_temp.sign_in(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;

-- Runs a statement and returns how many rows it changed.
create function pg_temp.changed(statement text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute statement;
  get diagnostics n = row_count;
  return n;
end; $$;

grant execute on function pg_temp.sign_in, pg_temp.changed to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@rose-hulman.edu'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@rose-hulman.edu'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@rose-hulman.edu'),
  ('00000000-0000-0000-0000-00000000000d', 'admin@rose-hulman.edu');
update public.profiles set role = 'admin' where email = 'admin@rose-hulman.edu';

insert into public.listings (id, seller_id, title, description, price_cents, category, condition, status, expires_at, removed_at) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Fridge', 'Works', 4000, 'appliances', 'good', 'active', now() + interval '1 day', null),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Lamp', 'Works', 0, 'decor', 'good', 'hidden', now() + interval '1 day', null),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Desk', 'Works', 0, 'furniture', 'good', 'removed', now() + interval '1 day', now() - interval '6 days'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', 'Sofa', 'Works', 0, 'furniture', 'good', 'removed', now() + interval '1 day', now() - interval '8 days'),
  ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000a', 'Rug', 'Works', 0, 'decor', 'good', 'active', now() - interval '1 day', null);
insert into public.photos (listing_id, storage_path, position) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a/1a.jpg', 0),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a/2a.jpg', 0);
insert into public.tags (id, name) values ('20000000-0000-0000-0000-000000000001', 'dorm');
insert into public.listing_tags values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001');

-- Every table is locked down -------------------------------------------------
select is_empty(
  $$select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity$$,
  'every public table has row level security');
select is_empty(
  $$select c.relname, p.priv from pg_class c, unnest(array['select','insert','update','delete','truncate']) p(priv)
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm')
      and has_table_privilege('anon', c.oid, p.priv)$$,
  'signed-out visitors have no access to any table');
select is_empty(
  $$select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and has_any_column_privilege('anon', c.oid, 'select,insert,update')$$,
  'signed-out visitors have no access to any column');

create function public.probe() returns int language sql as 'select 1';
select is(has_function_privilege('anon', 'public.probe()', 'execute'), false, 'new functions are private by default');

-- Accounts -------------------------------------------------------------------
select throws_like($$insert into auth.users (id, email) values (gen_random_uuid(), 'x@gmail.com')$$, 'Only @rose-hulman.edu%', 'other domains are rejected');
select throws_like($$insert into auth.users (id, email) values (gen_random_uuid(), 'x@rose-hulman.edu.evil.com')$$, 'Only @rose-hulman.edu%', 'lookalike suffix is rejected');
select throws_like($$insert into auth.users (id, email) values (gen_random_uuid(), 'x@notrose-hulman.edu')$$, 'Only @rose-hulman.edu%', 'lookalike prefix is rejected');
select throws_like($$insert into auth.users (id, email) values (gen_random_uuid(), 'x@evil.com@rose-hulman.edu')$$, 'Only @rose-hulman.edu%', 'two @ signs are rejected');
select throws_like($$insert into auth.users (id) values (gen_random_uuid())$$, 'Only @rose-hulman.edu%', 'an account without an email is rejected');
select throws_like($$update auth.users set email = 'x@gmail.com' where email = 'bob@rose-hulman.edu'$$, 'Only @rose-hulman.edu%', 'an account can''t switch to another domain');
update auth.users set encrypted_password = 'hash' where email = 'bob@rose-hulman.edu';
select is((select encrypted_password from auth.users where email = 'bob@rose-hulman.edu'), null, 'passwords are never stored');

-- Bob, a buyer ---------------------------------------------------------------
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');

select results_eq('select title from public.listings', array['Fridge'], 'others see only live listings');
select is((select count(*) from public.photos), 1::bigint, 'photos of hidden listings are not visible');
select results_eq('select email from public.profiles order by email', array['alice@rose-hulman.edu', 'bob@rose-hulman.edu'], 'can see yourself and visible sellers only');

select is(pg_temp.changed($$update public.listings set title = 'Hacked'$$), 0::bigint, 'can''t edit another user''s listing');
select is(pg_temp.changed($$update public.listings set status = 'sold'$$), 0::bigint, 'can''t mark another user''s listing sold');
select is(pg_temp.changed('delete from public.listings'), 0::bigint, 'can''t delete another user''s listing');
select is(pg_temp.changed('delete from public.photos'), 0::bigint, 'can''t delete another user''s photos');
select is(pg_temp.changed('delete from public.listing_tags'), 0::bigint, 'can''t remove another user''s tags');
select throws_ok($$insert into public.photos (listing_id, storage_path, position) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a/1b.jpg', 1)$$, '42501', null, 'can''t add photos to another user''s listing');
insert into public.tags (name) values ('mini fridge');
select throws_ok($$insert into public.listing_tags select '10000000-0000-0000-0000-000000000001', id from public.tags where name = 'mini fridge'$$, '42501', null, 'can''t tag another user''s listing');
select throws_ok($$insert into public.listings (seller_id, title, description, price_cents, category, condition) values ('00000000-0000-0000-0000-00000000000a', 'x', 'x', 0, 'other', 'good')$$, '42501', null, 'can''t post as someone else');
select throws_ok($$update public.profiles set role = 'admin'$$, '42501', null, 'can''t make yourself an admin');
select is(pg_temp.changed($$update public.profiles set name = 'Bob'$$), 1::bigint, 'can rename only yourself');

select lives_ok($$insert into public.reports (listing_id, reason) values ('10000000-0000-0000-0000-000000000001', 'Spam')$$, 'can report a listing');
select throws_ok($$insert into public.reports (listing_id, reason) values ('10000000-0000-0000-0000-000000000001', 'Again')$$, '23505', null, 'can''t report the same listing twice');
select is(pg_temp.changed($$update public.reports set status = 'dismissed'$$), 0::bigint, 'can''t resolve reports');

-- Alice, the seller ----------------------------------------------------------
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');

select is((select count(*) from public.listings), 5::bigint, 'sellers see all their own listings');
select is_empty('select 1 from public.reports', 'sellers can''t see who reported them');
select throws_ok($$insert into public.reports (listing_id, reason) values ('10000000-0000-0000-0000-000000000001', 'x')$$, '42501', null, 'can''t report your own listing');
select lives_ok($$insert into public.listings (title, description, price_cents, category, condition) values ('Bike', 'Fast', 0, 'transportation', 'fair')$$, 'can post a free item');
select is((select seller_id from public.listings where title = 'Bike'), '00000000-0000-0000-0000-00000000000a'::uuid, 'a new listing belongs to its creator');
select is(pg_temp.changed($$update public.listings set title = 'Mini fridge', status = 'sold' where title = 'Fridge'$$), 1::bigint, 'can edit and sell your own listing');
select is(pg_temp.changed($$update public.listings set status = 'active' where title in ('Lamp', 'Desk')$$), 0::bigint, 'can''t revive a hidden or removed listing');
select is(pg_temp.changed($$delete from public.listings where title in ('Lamp', 'Desk')$$), 0::bigint, 'can''t delete a listing under review');
select throws_ok($$update public.listings set status = 'removed' where title = 'Bike'$$, '42501', null, 'sellers can''t use the removed status');
select throws_ok($$update public.listings set expires_at = now() + interval '10 years'$$, '42501', null, 'can''t extend expiry directly');
select throws_ok($$update public.listings set seller_id = '00000000-0000-0000-0000-00000000000b'$$, '42501', null, 'can''t hand a listing to someone else');
select throws_ok($$insert into public.photos (listing_id, storage_path, position) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a/1f.jpg', 5)$$, '23514', null, 'a sixth photo is rejected');
select throws_ok($$insert into public.photos (listing_id, storage_path, position) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b/b.jpg', 1)$$, '42501', null, 'can''t attach a photo from someone else''s folder');
select is(pg_temp.changed($$delete from public.listings where title = 'Bike'$$), 1::bigint, 'can delete your own listing');

-- Admin ----------------------------------------------------------------------
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000d');

select is((select count(*) from public.listings), 5::bigint, 'admins see every listing');
select lives_ok($$insert into public.photos (listing_id, storage_path, position) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a/1admin.jpg', 1)$$, 'admins can change photos on any listing');
select is(pg_temp.changed($$update public.reports set status = 'dismissed'$$), 1::bigint, 'admins can resolve reports');
select is(pg_temp.changed($$update public.listings set status = 'removed' where title = 'Rug'$$), 1::bigint, 'admins can remove a listing');
select results_eq($$select removed_by, removed_at is not null from public.listings where title = 'Rug'$$, $$values ('00000000-0000-0000-0000-00000000000d'::uuid, true)$$, 'removal records who and when');
select is(pg_temp.changed($$update public.listings set status = 'active' where title = 'Desk'$$), 1::bigint, 'admins can restore within 7 days');
select throws_like($$update public.listings set status = 'active' where title = 'Sofa'$$, '%more than 7 days ago%', 'admins can''t restore after 7 days');
select throws_ok($$update public.profiles set role = 'admin'$$, '42501', null, 'admins can''t grant roles through the API');

reset role;
select * from finish();
rollback;
