-- Proves that one person cannot see or touch another person's records. Run it in the Supabase SQL editor on a test
-- project after schema.sql, before anyone real signs in. It creates two throwaway users, acts as each in turn the way
-- the site would (role authenticated, with their id in the JWT), and rolls everything back at the end.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'isolation-a@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b2', 'isolation-b@example.invalid');

-- as user A: create an account and a record
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
insert into public.accounts (id, name, type, opening) values ('00000000-0000-0000-0000-00000000acc1', 'A everyday', 'checking', 100);
insert into public.transactions (type, date, amount, account_id, category) values ('expense', current_date, 10, '00000000-0000-0000-0000-00000000acc1', 'food');

-- as user B: sees nothing of A's, cannot change it, cannot write into A's account
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.accounts) <> 0 then raise exception 'FAIL: B can read A''s accounts'; end if;
  if (select count(*) from public.transactions) <> 0 then raise exception 'FAIL: B can read A''s records'; end if;
  update public.accounts set opening = 0 where id = '00000000-0000-0000-0000-00000000acc1';
  if found then raise exception 'FAIL: B changed A''s account'; end if;
  delete from public.transactions;
  if found then raise exception 'FAIL: B deleted A''s records'; end if;
  begin
    insert into public.transactions (type, date, amount, account_id) values ('expense', current_date, 5, '00000000-0000-0000-0000-00000000acc1');
    raise exception 'FAIL: B wrote a record into A''s account';
  exception when insufficient_privilege or check_violation then null; -- refused, as it must be
  end;
  begin
    insert into public.accounts (user_id, name, type) values ('00000000-0000-0000-0000-0000000000a1', 'planted', 'cash');
    raise exception 'FAIL: B created an account in A''s name';
  exception when insufficient_privilege or check_violation then null;
  end;
end $$;

-- as an anonymous visitor: nothing at all
reset role; set local role anon;
do $$ begin
  perform 1 from public.transactions limit 1;
  raise exception 'FAIL: an anonymous visitor can query records';
exception when insufficient_privilege then null;
end $$;

-- A still sees exactly their own rows
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$ begin
  if (select count(*) from public.transactions) <> 1 then raise exception 'FAIL: A lost a record'; end if;
  raise notice 'PASS: records are private to each user';
end $$;

rollback;
