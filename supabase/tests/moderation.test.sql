-- Reports and admin review. Everything here is rolled back at the end.
begin;
select no_plan();

-- Start empty, whatever is in the local database. The rollback restores it.
delete from auth.users;
delete from public.tags;

create function pg_temp.sign_in(name text) returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', json_build_object(
    'sub', (select id from auth.users where email = name || '@rose-hulman.edu'), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;

create function pg_temp.report(title text) returns void language sql as $$
  insert into public.reports (listing_id, reason)
  select id, 'Spam' from public.listings where listings.title = report.title;
$$;

-- Each of these students reports the listing. The last one stays signed in.
create function pg_temp.students_report(title text, first int, last int) returns void language plpgsql as $$
begin
  for n in first..last loop
    perform pg_temp.sign_in('student' || n);
    perform pg_temp.report(title);
  end loop;
end; $$;

-- Reads a listing's status even when the signed-in user can't.
create function pg_temp.status_of(title text) returns text language sql security definer as $$
  select status::text from public.listings where listings.title = status_of.title;
$$;
create function pg_temp.id_of(title text) returns uuid language sql security definer as $$
  select id from public.listings where listings.title = id_of.title;
$$;
grant execute on function pg_temp.sign_in, pg_temp.report, pg_temp.students_report, pg_temp.status_of, pg_temp.id_of to authenticated;

insert into auth.users (id, email)
select gen_random_uuid(), name || '@rose-hulman.edu'
from unnest(array['alice', 'admin'] || array(select 'student' || n from generate_series(1, 10) n)) name;
update public.profiles set role = 'admin' where name = 'admin';
insert into public.listings (seller_id, title, description, price_cents, category, condition, status)
select profiles.id, item.title, 'Works', 0, 'other', 'good', item.status::public.listing_status
from public.profiles, (values ('Fridge', 'pending'), ('Lamp', 'active')) item (title, status)
where name = 'alice';

-- Hiding ---------------------------------------------------------------------
select pg_temp.students_report('Fridge', 1, 4);
select is(pg_temp.status_of('Fridge'), 'pending', 'four reports change nothing');
select throws_ok($$select pg_temp.report('Fridge')$$, '23505', null, 'the same person can''t report twice');
select is(pg_temp.status_of('Fridge'), 'pending', 'a repeat report doesn''t count');

select pg_temp.students_report('Fridge', 5, 5);
select is(pg_temp.status_of('Fridge'), 'hidden', 'a fifth person''s report hides the listing');
select is_empty($$select 1 from public.listings where title = 'Fridge'$$, 'buyers can''t see it any more');
select is(pg_temp.status_of('Lamp'), 'active', 'other listings are unaffected');

-- Only admins ----------------------------------------------------------------
select throws_ok(format('select public.%I(pg_temp.id_of(''Fridge''))', action), '42501', 'Only admins can do this', action || ' is refused for buyers')
from unnest(array['dismiss_reports', 'remove_listing', 'restore_listing']) action;
select pg_temp.sign_in('alice');
select throws_ok(format('select public.%I(pg_temp.id_of(''Fridge''))', action), '42501', 'Only admins can do this', action || ' is refused for the seller')
from unnest(array['dismiss_reports', 'remove_listing', 'restore_listing']) action;

-- Dismissing -----------------------------------------------------------------
select pg_temp.sign_in('admin');
select public.dismiss_reports(pg_temp.id_of('Fridge'));
select is(pg_temp.status_of('Fridge'), 'pending', 'dismissing puts the listing back as it was');
select is((select count(*) from public.reports where status = 'dismissed'), 5::bigint, 'the reports are marked as dismissed');

select pg_temp.students_report('Fridge', 6, 9);
select is(pg_temp.status_of('Fridge'), 'pending', 'dismissed reports no longer count');
select pg_temp.students_report('Fridge', 10, 10);
select is(pg_temp.status_of('Fridge'), 'hidden', 'five new people can hide it again');

-- Removing and restoring -----------------------------------------------------
select pg_temp.sign_in('admin');
select public.remove_listing(pg_temp.id_of('Fridge'));
select is(pg_temp.status_of('Fridge'), 'removed', 'admins can remove a hidden listing');
select is((select count(*) from public.reports where status = 'upheld'), 5::bigint, 'the open reports are marked as upheld');
select public.dismiss_reports(pg_temp.id_of('Fridge'));
select is(pg_temp.status_of('Fridge'), 'removed', 'dismissing reports doesn''t undo a removal');
select public.restore_listing(pg_temp.id_of('Fridge'));
select is(pg_temp.status_of('Fridge'), 'pending', 'restoring puts the listing back as it was');
select is((select removed_at from public.listings where title = 'Fridge'), null, 'restoring clears the removal');

select public.remove_listing(pg_temp.id_of('Lamp'));
reset role;
update public.listings set removed_at = now() - interval '8 days' where title = 'Lamp';
select pg_temp.sign_in('admin');
select throws_like($$select public.restore_listing(pg_temp.id_of('Lamp'))$$, '%more than 7 days ago%', 'restoring is refused after 7 days');

reset role;
select * from finish();
rollback;
