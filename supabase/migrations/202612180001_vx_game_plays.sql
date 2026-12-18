begin;
create schema if not exists vx_private;
create table if not exists vx_private.game_plays (
  game text primary key check (game in ('race', 'shooter', 'gtk')),
  plays bigint not null default 0 check (plays >= 0)
);
insert into vx_private.game_plays (game) values ('race'), ('shooter'), ('gtk')
on conflict (game) do nothing;
create table if not exists vx_private.play_throttle (
  player uuid not null,
  game text not null references vx_private.game_plays(game),
  last_play timestamptz not null,
  primary key (player, game)
);
revoke all on vx_private.play_throttle from public, anon, authenticated;
revoke all on schema vx_private from public, anon, authenticated;
revoke all on vx_private.game_plays from public, anon, authenticated;

create or replace function public.vx_play_counts()
returns table (game text, plays bigint)
language sql stable security definer set search_path = ''
as $$ select p.game, p.plays from vx_private.game_plays as p order by p.game $$;

create or replace function public.vx_record_play(game_key text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise insufficient_privilege;
  end if;
  if game_key is null or game_key not in ('race', 'shooter', 'gtk') then
    raise invalid_parameter_value;
  end if;
  insert into vx_private.play_throttle as limits (player, game, last_play)
  values (auth.uid(), game_key, statement_timestamp())
  on conflict (player, game) do update set last_play = excluded.last_play
  where limits.last_play <= excluded.last_play - interval '5 seconds';
  if found then
    update vx_private.game_plays set plays = plays + 1 where game = game_key;
  end if;
end;
$$;

revoke all on function public.vx_play_counts() from public, anon, authenticated;
revoke all on function public.vx_record_play(text) from public, anon, authenticated;
grant execute on function public.vx_play_counts() to anon, authenticated;
grant execute on function public.vx_record_play(text) to authenticated;
commit;
