-- 043: lecturas del dashboard sin contadores que no usan (issue #324).
--
-- Con un SET, Postgres no puede expandir (inlining) una función SQL: la ejecuta aparte y calcula
-- todas las columnas de v_player_match_stats, unas 90 sumas de event_counts por fila, aunque quien
-- llama use tres. Sin el SET la expande y solo calcula lo que se pide. Es seguro: el cuerpo nombra
-- cada objeto con su esquema y la función usa los permisos de quien la llama.
--
-- person_stats y relative_stats_detail leen su CTE `base` más de una vez. Postgres la guarda
-- completa, así que ahí también hay que nombrar las columnas. El resto de su cuerpo no cambia.
begin;

alter function public.filtered_player_matches(text[], timestamptz, timestamptz, text, bigint, boolean) reset search_path;

create or replace function public.person_stats(
  p_match_types        text[]      default null,
  p_from               timestamptz default null,
  p_to                 timestamptz default null,
  p_season             text        default null,
  p_club_id            bigint      default null,
  p_exclude_incomplete boolean     default false
)
returns table (
  person_id bigint, person_name text, main_position text, matches bigint, wins bigint, draws bigint,
  losses bigint, goals bigint, assists bigint, goal_contributions bigint, shots bigint, passes_made bigint,
  pass_attempts bigint, pass_accuracy_pct numeric, tackles_made bigint, tackle_attempts bigint,
  tackle_success_pct numeric, saves bigint, goals_conceded bigint, clean_sheets_def bigint,
  clean_sheets_gk bigint, mom_count bigint, mom_pct numeric, red_cards bigint, avg_rating numeric,
  seconds_played bigint, goals_per_match numeric, assists_per_match numeric, ga_per_match numeric,
  dribbles_exp bigint, interceptions_exp bigint, possession_won_exp bigint, possession_lost_exp bigint,
  aerial_duels_won_exp bigint, fouls_exp bigint, yellow_cards_exp bigint,
  minutes_played numeric, goals_per90 numeric, assists_per90 numeric, ga_per90 numeric,
  shot_conversion_pct numeric, save_pct numeric, clean_sheets bigint, team_goals bigint,
  goal_participation_pct numeric, goal_diff bigint, club_matches bigint, attendance_pct numeric,
  form_rating numeric, rating_stddev numeric, avg_opponent_skill numeric,
  shots_on_target_exp bigint, shot_accuracy_exp_pct numeric, second_assists_exp bigint,
  -- 007
  platforms text,
  incomplete_matches bigint,
  avg_team_size numeric,
  forward_pass_pct_exp numeric,
  through_passes_exp bigint,
  in_position_pct_exp numeric,
  best_option_pct_exp numeric,
  fouls_won_exp bigint,
  offsides_exp bigint,
  penalties_conceded_exp bigint,
  cross_pct_exp numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select f.match_id, f.played_at, f.outcome, f.goals_for, f.goals_against, f.person_id, f.person_name, f.position, f.platform,
           f.rating, f.goals, f.assists, f.shots, f.pass_attempts, f.passes_made, f.tackle_attempts, f.tackles_made, f.is_mom,
           f.red_cards, f.saves, f.goals_conceded, f.clean_sheets_def, f.clean_sheets_gk, f.seconds_played,
           f.opponent_skill_rating, f.team_size, f.incomplete,
           f.dribbles_exp, f.interceptions_exp, f.possession_won_exp, f.possession_lost_exp, f.aerial_duels_won_exp,
           f.fouls_exp, f.yellow_cards_exp, f.shots_on_target_exp, f.shots_off_target_exp, f.second_assists_exp,
           f.forward_passes_ok_exp, f.forward_passes_failed_exp, f.through_passes_exp, f.in_position_exp, f.out_of_position_exp,
           f.best_option_exp, f.should_have_passed_exp, f.fouls_won_exp, f.offsides_exp, f.penalties_conceded_exp,
           f.crosses_ok_exp, f.crosses_failed_exp
    from public.filtered_player_matches(p_match_types, p_from, p_to, p_season, p_club_id, p_exclude_incomplete) f
  ),
  agg as (
    select
      v.person_id, v.person_name,
      mode() within group (order by v.position) as main_position,
      count(distinct v.match_id) as matches,
      count(distinct v.match_id) filter (where v.outcome = 'win')  as wins,
      count(distinct v.match_id) filter (where v.outcome = 'draw') as draws,
      count(distinct v.match_id) filter (where v.outcome = 'loss') as losses,
      sum(v.goals) as goals, sum(v.assists) as assists, sum(v.shots) as shots,
      sum(v.passes_made) as passes_made, sum(v.pass_attempts) as pass_attempts,
      sum(v.tackles_made) as tackles_made, sum(v.tackle_attempts) as tackle_attempts,
      sum(v.saves) as saves, sum(v.goals_conceded) as goals_conceded,
      sum(v.clean_sheets_def) as clean_sheets_def, sum(v.clean_sheets_gk) as clean_sheets_gk,
      count(*) filter (where v.is_mom) as mom_count, sum(v.red_cards) as red_cards,
      round(avg(v.rating), 2) as avg_rating, sum(v.seconds_played) as seconds_played,
      sum(v.dribbles_exp) as dribbles_exp, sum(v.interceptions_exp) as interceptions_exp,
      sum(v.possession_won_exp) as possession_won_exp, sum(v.possession_lost_exp) as possession_lost_exp,
      sum(v.aerial_duels_won_exp) as aerial_duels_won_exp, sum(v.fouls_exp) as fouls_exp,
      sum(v.yellow_cards_exp) as yellow_cards_exp,
      sum(v.saves) filter (where v.position = 'goalkeeper') as gk_saves,
      sum(v.goals_conceded) filter (where v.position = 'goalkeeper') as gk_conceded,
      sum(v.shots_on_target_exp) as shots_on_target_exp, sum(v.shots_off_target_exp) as shots_off_target_exp,
      sum(v.second_assists_exp) as second_assists_exp,
      string_agg(distinct v.platform, ', ') as platforms,
      count(distinct v.match_id) filter (where v.incomplete) as incomplete_matches,
      round(avg(v.team_size), 1) as avg_team_size,
      sum(v.forward_passes_ok_exp) as fwd_ok, sum(v.forward_passes_failed_exp) as fwd_ko,
      sum(v.through_passes_exp) as through_passes_exp,
      sum(v.in_position_exp) as in_pos, sum(v.out_of_position_exp) as out_pos,
      sum(v.best_option_exp) as best_opt, sum(v.should_have_passed_exp) as bad_opt,
      sum(v.fouls_won_exp) as fouls_won_exp, sum(v.offsides_exp) as offsides_exp,
      sum(v.penalties_conceded_exp) as penalties_conceded_exp,
      sum(v.crosses_ok_exp) as cross_ok, sum(v.crosses_failed_exp) as cross_ko
    from base v
    group by v.person_id, v.person_name
  ),
  person_match as (
    select b.person_id, b.match_id, max(b.played_at) as played_at, max(b.goals_for) as gf,
           max(b.goals_against) as ga, max(b.opponent_skill_rating) as opp_skill, avg(b.rating) as rating
    from base b group by b.person_id, b.match_id
  ),
  ranked as (
    select pm.*, row_number() over (partition by pm.person_id order by pm.played_at desc) as rn
    from person_match pm
  ),
  per_person as (
    select r.person_id, sum(r.gf) as team_goals, sum(r.gf - r.ga) as goal_diff,
           avg(r.opp_skill) as avg_opp_skill, avg(r.rating) filter (where r.rn <= 5) as form_rating,
           stddev_samp(r.rating) as rating_stddev
    from ranked r group by r.person_id
  ),
  club as (select count(distinct b.match_id) as n from base b)
  select
    a.person_id, a.person_name, a.main_position, a.matches, a.wins, a.draws, a.losses,
    a.goals, a.assists, a.goals + a.assists, a.shots, a.passes_made, a.pass_attempts,
    round(100.0 * a.passes_made / nullif(a.pass_attempts, 0), 1),
    a.tackles_made, a.tackle_attempts,
    round(100.0 * a.tackles_made / nullif(a.tackle_attempts, 0), 1),
    a.saves, a.goals_conceded, a.clean_sheets_def, a.clean_sheets_gk, a.mom_count,
    round(100.0 * a.mom_count / a.matches, 1),
    a.red_cards, a.avg_rating, a.seconds_played,
    round(a.goals::numeric / a.matches, 2), round(a.assists::numeric / a.matches, 2),
    round((a.goals + a.assists)::numeric / a.matches, 2),
    a.dribbles_exp, a.interceptions_exp, a.possession_won_exp, a.possession_lost_exp,
    a.aerial_duels_won_exp, a.fouls_exp, a.yellow_cards_exp,
    round(a.seconds_played / 60.0, 0),
    round(a.goals * 5400.0 / nullif(a.seconds_played, 0), 2),
    round(a.assists * 5400.0 / nullif(a.seconds_played, 0), 2),
    round((a.goals + a.assists) * 5400.0 / nullif(a.seconds_played, 0), 2),
    round(100.0 * a.goals / nullif(a.shots, 0), 1),
    round(100.0 * a.gk_saves / nullif(a.gk_saves + a.gk_conceded, 0), 1),
    a.clean_sheets_def + a.clean_sheets_gk,
    p.team_goals,
    round(100.0 * (a.goals + a.assists) / nullif(p.team_goals, 0), 1),
    p.goal_diff, c.n,
    round(100.0 * a.matches / nullif(c.n, 0), 1),
    round(p.form_rating, 2), round(p.rating_stddev, 2), round(p.avg_opp_skill, 0),
    a.shots_on_target_exp,
    round(100.0 * a.shots_on_target_exp / nullif(a.shots_on_target_exp + a.shots_off_target_exp, 0), 1),
    a.second_assists_exp,
    a.platforms, a.incomplete_matches, a.avg_team_size,
    round(100.0 * a.fwd_ok / nullif(a.fwd_ok + a.fwd_ko, 0), 1),
    a.through_passes_exp,
    round(100.0 * a.in_pos / nullif(a.in_pos + a.out_pos, 0), 1),
    round(100.0 * a.best_opt / nullif(a.best_opt + a.bad_opt, 0), 1),
    a.fouls_won_exp, a.offsides_exp, a.penalties_conceded_exp,
    round(100.0 * a.cross_ok / nullif(a.cross_ok + a.cross_ko, 0), 1)
  from agg a
  join per_person p on p.person_id = a.person_id
  cross join club c
$$;

create or replace function public.relative_stats_detail(
  p_group              text        default 'position',   -- 'position' | 'archetype'
  p_match_types        text[]      default null,
  p_from               timestamptz default null,
  p_to                 timestamptz default null,
  p_season             text        default null,
  p_club_id            bigint      default null,
  p_exclude_incomplete boolean     default false
)
returns table (
  person_id bigint, person_name text, group_key text, matches bigint, seconds bigint,
  group_rows bigint,
  rating numeric, group_rating numeric, rating_idx numeric,
  ga90 numeric, group_ga90 numeric, ga90_idx numeric,
  pass_pct numeric, group_pass_pct numeric, pass_idx numeric,
  tackles90 numeric, group_tackles90 numeric, tackles90_idx numeric,
  save_pct numeric, group_save_pct numeric, save_idx numeric,
  interceptions90_exp numeric, group_interceptions90_exp numeric, interceptions90_idx_exp numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select f.person_id, f.person_name, f.match_id, f.position, f.rating, f.goals, f.assists, f.seconds_played,
           f.passes_made, f.pass_attempts, f.tackles_made, f.saves, f.goals_conceded, f.interceptions_exp,
           case when p_group = 'archetype' then coalesce(f.archetype_id::text, '?') else f.position end as gkey
    from public.filtered_player_matches(p_match_types, p_from, p_to, p_season, p_club_id, p_exclude_incomplete) f
  ),
  -- Mismas cuentas para el rol completo (g) y para cada persona dentro del rol (pg).
  g as (
    select b.gkey, count(*) as n,
           avg(b.rating) as rating,
           sum(b.goals + b.assists) * 5400.0 / nullif(sum(b.seconds_played), 0) as ga90,
           100.0 * sum(b.passes_made) / nullif(sum(b.pass_attempts), 0) as pass_pct,
           sum(b.tackles_made) * 5400.0 / nullif(sum(b.seconds_played), 0) as tackles90,
           100.0 * sum(b.saves) filter (where b.position = 'goalkeeper')
             / nullif(sum(b.saves + b.goals_conceded) filter (where b.position = 'goalkeeper'), 0) as save_pct,
           sum(b.interceptions_exp) * 5400.0
             / nullif(sum(b.seconds_played) filter (where b.interceptions_exp is not null), 0) as int90
    from base b group by b.gkey
  ),
  pg as (
    select b.person_id, max(b.person_name) as person_name, b.gkey,
           count(distinct b.match_id) as matches, sum(b.seconds_played) as seconds,
           avg(b.rating) as rating,
           sum(b.goals + b.assists) * 5400.0 / nullif(sum(b.seconds_played), 0) as ga90,
           100.0 * sum(b.passes_made) / nullif(sum(b.pass_attempts), 0) as pass_pct,
           sum(b.tackles_made) * 5400.0 / nullif(sum(b.seconds_played), 0) as tackles90,
           100.0 * sum(b.saves) filter (where b.position = 'goalkeeper')
             / nullif(sum(b.saves + b.goals_conceded) filter (where b.position = 'goalkeeper'), 0) as save_pct,
           sum(b.interceptions_exp) * 5400.0
             / nullif(sum(b.seconds_played) filter (where b.interceptions_exp is not null), 0) as int90
    from base b group by b.person_id, b.gkey
  )
  select pg.person_id, pg.person_name, pg.gkey, pg.matches, pg.seconds, g.n,
         round(pg.rating, 2), round(g.rating, 2), round(100 * pg.rating / nullif(g.rating, 0), 1),
         round(pg.ga90, 2), round(g.ga90, 2), round(100 * pg.ga90 / nullif(g.ga90, 0), 1),
         round(pg.pass_pct, 1), round(g.pass_pct, 1), round(100 * pg.pass_pct / nullif(g.pass_pct, 0), 1),
         round(pg.tackles90, 2), round(g.tackles90, 2), round(100 * pg.tackles90 / nullif(g.tackles90, 0), 1),
         round(pg.save_pct, 1), round(g.save_pct, 1), round(100 * pg.save_pct / nullif(g.save_pct, 0), 1),
         round(pg.int90, 2), round(g.int90, 2), round(100 * pg.int90 / nullif(g.int90, 0), 1)
  from pg join g on g.gkey = pg.gkey
$$;

commit;
