-- 052: totales de los rivales por día y posición (issue #450).
--
-- Mejor jugador compara con los rivales a quien juega solo en su posición. Para eso bajaba todas
-- las actuaciones de rivales, que crecen con los clubes y los partidos. Aquí quedan sumadas: unas
-- pocas filas por día, sin importar cuántos clubes haya.
--
--   * Solo jugadores de campo con al menos 45 minutos de juego (2700 s).
--   * has_events separa las actuaciones con y sin contadores experimentales: las sumas de unas y
--     otras no se mezclan, y sin contadores quedan en null (dato desconocido), no en 0.
--   * El día es el de Colombia, como en el historial del dashboard: un puntaje usa los rivales hasta
--     ese día, incluido.
--
-- Es una tabla derivada: se puede borrar y volver a llenar con refresh_rival_totals().
-- Para volver atrás: publicar el dashboard anterior y, en otra migración, quitar las dos tareas
-- de pg_cron, la función y la tabla.
begin;

create table public.rival_daily_totals (
  day            date        not null,  -- hora de Colombia
  position       text        not null,
  has_events     boolean     not null,
  appearances    integer     not null,
  seconds_played bigint      not null,
  rating         numeric,
  goals bigint,
  assists bigint,
  shots bigint,
  passes_made bigint,
  pass_attempts bigint,
  tackles_made bigint,
  tackle_attempts bigint,
  dribbles_exp bigint,
  beats_exp bigint,
  second_assists_exp bigint,
  shots_on_target_exp bigint,
  shots_off_target_exp bigint,
  carries_exp bigint,
  fouls_won_exp bigint,
  box_shots_on_exp bigint,
  box_shots_off_exp bigint,
  outside_shots_on_exp bigint,
  outside_shots_off_exp bigint,
  interceptions_exp bigint,
  possession_won_exp bigint,
  dispossessed_exp bigint,
  aerial_duels_won_exp bigint,
  through_passes_exp bigint,
  forward_passes_ok_exp bigint,
  forward_passes_failed_exp bigint,
  long_passes_ok_exp bigint,
  long_passes_failed_exp bigint,
  first_time_passes_exp bigint,
  best_option_exp bigint,
  should_have_passed_exp bigint,
  offside_passes_exp bigint,
  possession_lost_exp bigint,
  fb_use_the_ball_exp bigint,
  primary key (day, position, has_events)
);
comment on table public.rival_daily_totals is
  '052: sumas de las actuaciones de rivales de campo (45 min o más) por día y posición, de todos los clubes seguidos y sin identificar a nadie. Derivada de v_opponent_player_stats.';
alter table public.rival_daily_totals enable row level security;
create policy "lectura publica" on public.rival_daily_totals for select to anon, authenticated using (true);
revoke all on table public.rival_daily_totals from public, anon, authenticated;
grant select on table public.rival_daily_totals to anon, authenticated, service_role;

create function public.refresh_rival_totals(p_since date default '-infinity')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Dos actualizaciones a la vez chocarían con la clave primaria.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('refresh_rival_totals'));
  delete from public.rival_daily_totals t where t.day >= p_since;
  insert into public.rival_daily_totals (
    day, position, has_events, appearances, seconds_played, rating,
    goals, assists, shots, passes_made, pass_attempts, tackles_made, tackle_attempts,
    dribbles_exp, beats_exp, second_assists_exp, shots_on_target_exp, shots_off_target_exp,
    carries_exp, fouls_won_exp, box_shots_on_exp, box_shots_off_exp, outside_shots_on_exp,
    outside_shots_off_exp, interceptions_exp, possession_won_exp, dispossessed_exp,
    aerial_duels_won_exp, through_passes_exp, forward_passes_ok_exp, forward_passes_failed_exp,
    long_passes_ok_exp, long_passes_failed_exp, first_time_passes_exp, best_option_exp,
    should_have_passed_exp, offside_passes_exp, possession_lost_exp, fb_use_the_ball_exp
  )
  select
    (v.played_at at time zone 'America/Bogota')::date, v.position, v.carries_exp is not null, count(*), sum(v.seconds_played), sum(v.rating),
    sum(v.goals), sum(v.assists), sum(v.shots), sum(v.passes_made), sum(v.pass_attempts),
    sum(v.tackles_made), sum(v.tackle_attempts), sum(v.dribbles_exp), sum(v.beats_exp),
    sum(v.second_assists_exp), sum(v.shots_on_target_exp), sum(v.shots_off_target_exp),
    sum(v.carries_exp), sum(v.fouls_won_exp), sum(v.box_shots_on_exp), sum(v.box_shots_off_exp),
    sum(v.outside_shots_on_exp), sum(v.outside_shots_off_exp), sum(v.interceptions_exp),
    sum(v.possession_won_exp), sum(v.dispossessed_exp), sum(v.aerial_duels_won_exp),
    sum(v.through_passes_exp), sum(v.forward_passes_ok_exp), sum(v.forward_passes_failed_exp),
    sum(v.long_passes_ok_exp), sum(v.long_passes_failed_exp), sum(v.first_time_passes_exp),
    sum(v.best_option_exp), sum(v.should_have_passed_exp), sum(v.offside_passes_exp),
    sum(v.possession_lost_exp), sum(v.fb_use_the_ball_exp)
  from public.v_opponent_player_stats v
  where v.seconds_played >= 2700
    and v.position <> 'goalkeeper'
    and v.rating is not null
    and (p_since = '-infinity' or v.played_at >= p_since::timestamp at time zone 'America/Bogota')
  group by 1, 2, 3;
end;
$$;
comment on function public.refresh_rival_totals(date) is
  '052: vuelve a sumar los rivales desde un día (todos si no se indica). La ejecuta pg_cron.';
revoke execute on function public.refresh_rival_totals(date) from public, anon, authenticated, service_role;

select public.refresh_rival_totals();

-- Cada 30 min, los últimos días; una vez al día, todo, por si entró tarde un partido viejo.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('rival-totals-recent', '12,42 * * * *', 'select public.refresh_rival_totals((now() at time zone ''America/Bogota'')::date - 3)');
    perform cron.schedule('rival-totals-full', '27 9 * * *', 'select public.refresh_rival_totals()');
  else
    raise notice 'pg_cron no instalado: no se programan los totales de rivales';
  end if;
end $$;

commit;
