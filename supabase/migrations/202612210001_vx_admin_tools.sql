-- Admin tools for VergentX: ban accounts and give coins.
-- Only the account called kryzixs at the time this runs can use them; the check is by account id, not by name.
-- A ban blocks sign-in on every site that shares these accounts. Safe to run twice.
begin;
create schema if not exists vx_private;
revoke all on schema vx_private from public, anon, authenticated;

create table if not exists vx_private.admins (player uuid primary key);
create table if not exists vx_private.bans (
  player uuid primary key references auth.users(id) on delete cascade,
  banned_by uuid not null,
  created_at timestamptz not null default now()
);
create table if not exists vx_private.coin_gifts (
  id bigint generated always as identity primary key,
  player uuid not null references auth.users(id) on delete cascade,
  coins integer not null check (coins between 1 and 1000000),
  given_by uuid not null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index if not exists coin_gifts_waiting on vx_private.coin_gifts (player) where claimed_at is null;
alter table vx_private.admins enable row level security;
alter table vx_private.bans enable row level security;
alter table vx_private.coin_gifts enable row level security;
revoke all on vx_private.admins, vx_private.bans, vx_private.coin_gifts from public, anon, authenticated;

do $$
declare n integer;
begin
  if not exists (select 1 from vx_private.admins) then
    insert into vx_private.admins (player)
      select id from public.profiles where lower(username) = 'kryzixs' and not coalesce(is_guest, false);
    get diagnostics n = row_count;
    if n <> 1 then raise exception 'Expected one kryzixs account, found %', n; end if;
  end if;
end $$;

create or replace function vx_private.require_admin() returns void
language plpgsql stable security definer set search_path = ''
as $$ begin
  if auth.uid() is null or not exists (select 1 from vx_private.admins where player = auth.uid()) then
    raise insufficient_privilege using message = 'permission denied';
  end if;
end $$;
revoke all on function vx_private.require_admin() from public, anon, authenticated;

-- The signed-in player's own state: banned or not, and coins waiting.
create or replace function public.vx_my_status() returns jsonb
language sql stable security definer set search_path = ''
as $$ select jsonb_build_object(
  'banned', exists (select 1 from vx_private.bans where player = auth.uid()),
  'coins', coalesce((select sum(coins) from vx_private.coin_gifts where player = auth.uid() and claimed_at is null), 0)) $$;

-- Hands over waiting coins once.
create or replace function public.vx_claim_coins() returns bigint
language sql volatile security definer set search_path = ''
as $$ with got as (
  update vx_private.coin_gifts set claimed_at = now()
  where player = auth.uid() and claimed_at is null returning coins)
select coalesce(sum(coins), 0)::bigint from got $$;

create or replace function public.vx_admin_give_coins(target uuid, amount integer) returns void
language plpgsql volatile security definer set search_path = ''
as $$ begin
  perform vx_private.require_admin();
  if amount is null or amount < 1 or amount > 1000000 then raise exception 'Give between 1 and 1,000,000 coins.'; end if;
  if not exists (select 1 from auth.users where id = target) then raise exception 'That account does not exist.'; end if;
  insert into vx_private.coin_gifts (player, coins, given_by) values (target, amount, auth.uid());
end $$;

create or replace function public.vx_admin_set_ban(target uuid, ban boolean) returns void
language plpgsql volatile security definer set search_path = ''
as $$ begin
  perform vx_private.require_admin();
  if ban is null then raise exception 'Say whether to ban or unban.'; end if;
  if exists (select 1 from vx_private.admins where player = target) then raise exception 'The admin account cannot be banned.'; end if;
  if not exists (select 1 from auth.users where id = target) then raise exception 'That account does not exist.'; end if;
  if ban then
    insert into vx_private.bans (player, banned_by) values (target, auth.uid()) on conflict (player) do nothing;
    update auth.users set banned_until = now() + interval '100 years' where id = target;
    delete from auth.sessions where user_id = target;
  else
    delete from vx_private.bans where player = target;
    update auth.users set banned_until = null where id = target;
  end if;
end $$;

create or replace function public.vx_admin_bans() returns table (player uuid, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$ begin
  perform vx_private.require_admin();
  return query select b.player, b.created_at from vx_private.bans b order by b.created_at desc limit 500;
end $$;

revoke all on function public.vx_my_status(), public.vx_claim_coins(), public.vx_admin_give_coins(uuid, integer), public.vx_admin_set_ban(uuid, boolean), public.vx_admin_bans() from public, anon, authenticated;
grant execute on function public.vx_my_status(), public.vx_claim_coins(), public.vx_admin_give_coins(uuid, integer), public.vx_admin_set_ban(uuid, boolean), public.vx_admin_bans() to authenticated;
notify pgrst, 'reload schema';
commit;