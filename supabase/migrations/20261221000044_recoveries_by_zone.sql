-- 044: recuperaciones por zona del campo, propias y de los rivales.
--
-- possession_won_exp suma los códigos 108, 109 y 110. Según la comunidad, cada uno es un tercio del
-- campo: defensivo, medio y de ataque. EA no lo confirma. En los partidos guardados, el reparto por
-- posición es coherente: los defensores suman casi todo en el 108 y los delanteros recuperan más
-- arriba (docs/datos-ea.md). Los contadores ya estaban guardados, así que vale para todo el historial.
--
-- Las dos vistas son las de la 024 y la 034 con tres columnas AL FINAL. Lo demás no cambia.
begin;

create or replace view public.v_player_match_stats
with (security_invoker = true)
as
select
  s.match_id, m.club_id, c.season, m.match_type, m.played_at, m.outcome, m.goals_for, m.goals_against,
  m.opponent_name, a.person_id, p.display_name as person_name, s.player_id, s.playername, s.position,
  s.archetype_id, s.rating, s.goals, s.assists, s.shots, s.pass_attempts, s.passes_made, s.tackle_attempts,
  s.tackles_made, s.is_mom, s.red_cards, s.saves, s.goals_conceded, s.clean_sheets_def, s.clean_sheets_gk,
  s.seconds_played,
  public.event_sum(s.event_counts, array['174'])               as dribbles_exp,
  public.event_sum(s.event_counts, array['6'])                 as interceptions_exp,
  public.event_sum(s.event_counts, array['108', '109', '110']) as possession_won_exp,
  public.event_sum(s.event_counts, array['105', '106', '107']) as possession_lost_exp,
  public.event_sum(s.event_counts, array['265', '266'])        as aerial_duels_won_exp,
  public.event_sum(s.event_counts, array['2', '3'])            as fouls_exp,
  public.event_sum(s.event_counts, array['95', '213'])         as yellow_cards_exp,
  m.opponent_skill_rating,
  public.event_sum(s.event_counts, array['217'])               as shots_on_target_exp,
  public.event_sum(s.event_counts, array['218'])               as shots_off_target_exp,
  public.event_sum(s.event_counts, array['115'])               as second_assists_exp,
  count(*) over (partition by s.match_id)                      as team_size,
  (m.winner_by_dnf or max(s.seconds_played) over (partition by s.match_id) < 4860) as incomplete,
  s.platform,
  public.event_sum(s.event_counts, array['30'])                as forward_passes_ok_exp,
  public.event_sum(s.event_counts, array['31'])                as forward_passes_failed_exp,
  public.event_sum(s.event_counts, array['152'])               as through_passes_exp,
  public.event_sum(s.event_counts, array['111'])               as in_position_exp,
  public.event_sum(s.event_counts, array['219'])               as out_of_position_exp,
  public.event_sum(s.event_counts, array['177'])               as best_option_exp,
  public.event_sum(s.event_counts, array['182'])               as should_have_passed_exp,
  public.event_sum(s.event_counts, array['4'])                 as fouls_won_exp,
  public.event_sum(s.event_counts, array['104'])               as offsides_exp,
  public.event_sum(s.event_counts, array['94'])                as penalties_conceded_exp,
  public.event_sum(s.event_counts, array['36'])                as crosses_ok_exp,
  public.event_sum(s.event_counts, array['37'])                as crosses_failed_exp,
  coalesce(m.club_division, (select cs.current_division
     from public.club_snapshots cs
    where cs.club_id = m.club_id
      and cs.snapshot_date <= (m.played_at at time zone 'UTC')::date
      and cs.current_division is not null
    order by cs.snapshot_date desc
    limit 1))                                                  as club_division,
  -- 020: pases por distancia y tipo
  public.event_sum(s.event_counts, array['24'])                as short_passes_ok_exp,
  public.event_sum(s.event_counts, array['25'])                as short_passes_failed_exp,
  public.event_sum(s.event_counts, array['26'])                as medium_passes_ok_exp,
  public.event_sum(s.event_counts, array['27'])                as medium_passes_failed_exp,
  public.event_sum(s.event_counts, array['28'])                as long_passes_ok_exp,
  public.event_sum(s.event_counts, array['29'])                as long_passes_failed_exp,
  public.event_sum(s.event_counts, array['143'])               as first_time_passes_exp,
  public.event_sum(s.event_counts, array['144'])               as switches_exp,
  public.event_sum(s.event_counts, array['147'])               as flair_passes_exp,
  public.event_sum(s.event_counts, array['153'])               as offside_passes_exp,
  public.event_sum(s.event_counts, array['118'])               as through_ball_assists_exp,
  -- tiro y gol
  public.event_sum(s.event_counts, array['13'])                as box_shots_on_exp,
  public.event_sum(s.event_counts, array['14'])                as box_shots_off_exp,
  public.event_sum(s.event_counts, array['18'])                as outside_shots_on_exp,
  public.event_sum(s.event_counts, array['19'])                as outside_shots_off_exp,
  public.event_sum(s.event_counts, array['131'])               as weak_foot_goals_exp,
  public.event_sum(s.event_counts, array['136'])               as post_goals_exp,
  -- regate
  public.event_sum(s.event_counts, array['97'])                as carries_exp,
  public.event_sum(s.event_counts, array['112'])               as beats_exp,
  public.event_sum(s.event_counts, array['38'])                as skill_beats_exp,
  -- defensa
  public.event_sum(s.event_counts, array['229'])               as standing_tackles_exp,
  public.event_sum(s.event_counts, array['230'])               as sliding_tackles_exp,
  public.event_sum(s.event_counts, array['163'])               as dangerous_tackles_exp,
  public.event_sum(s.event_counts, array['164'])               as clean_tackles_exp,
  public.event_sum(s.event_counts, array['158'])               as dispossessed_exp,
  public.event_sum(s.event_counts, array['156'])               as crosses_blocked_exp,
  public.event_sum(s.event_counts, array['10'])                as corners_conceded_exp,
  public.event_sum(s.event_counts, array['145'])               as corners_taken_exp,
  public.event_sum(s.event_counts, array['102', '103'])        as out_of_position_severe_exp,
  -- atajadas por tipo (oficiales)
  s.parry_saves, s.punch_saves, s.reflex_saves, s.cross_saves, s.ball_dive_saves, s.good_direction_saves,
  -- 022: media del Pro observada justo después del partido (por arquetipo)
  s.pro_overall,
  -- 023: humanos del rival (el MVP se elige entre los humanos de los dos equipos)
  m.opponent_humans,
  -- 024 · Útiles, verificados con nuestros datos (se muestran en el dashboard)
  public.event_sum(s.event_counts, array['238', '239', '48']) as outside_goals_exp,
  public.event_sum(s.event_counts, array['128']) as first_time_goals_exp,
  public.event_sum(s.event_counts, array['117']) as corner_assists_exp,
  public.event_sum(s.event_counts, array['265']) as aerial_won_att_exp,
  public.event_sum(s.event_counts, array['266']) as aerial_won_def_exp,
  public.event_sum(s.event_counts, array['32']) as backward_passes_ok_exp,
  public.event_sum(s.event_counts, array['33']) as backward_passes_failed_exp,
  public.event_sum(s.event_counts, array['34']) as sideways_passes_ok_exp,
  public.event_sum(s.event_counts, array['35']) as sideways_passes_failed_exp,
  -- 024 · Solo guardados (sin verificar o poco útiles; no se muestran)
  public.event_sum(s.event_counts, array['1']) as tackles_lost_exp,
  public.event_sum(s.event_counts, array['123']) as chipped_goals_exp,
  public.event_sum(s.event_counts, array['125']) as headed_goals_exp,
  public.event_sum(s.event_counts, array['203']) as penalties_taken_exp,
  public.event_sum(s.event_counts, array['46']) as penalty_goals_exp,
  public.event_sum(s.event_counts, array['157']) as crosses_attempted_exp,
  public.event_sum(s.event_counts, array['151']) as bad_passes_exp,
  public.event_sum(s.event_counts, array['96']) as red_card_trigger_exp,
  public.event_sum(s.event_counts, array['99']) as out_of_position_sev1_exp,
  public.event_sum(s.event_counts, array['100']) as out_of_position_sev2_exp,
  public.event_sum(s.event_counts, array['101']) as out_of_position_sev3_exp,
  public.event_sum(s.event_counts, array['175']) as fb_no_good_option_exp,
  public.event_sum(s.event_counts, array['176']) as fb_good_option_exp,
  public.event_sum(s.event_counts, array['179']) as fb_should_have_shot_exp,
  public.event_sum(s.event_counts, array['183']) as fb_chose_to_pass_exp,
  public.event_sum(s.event_counts, array['207']) as fb_pick_your_pass_exp,
  public.event_sum(s.event_counts, array['212']) as fb_use_the_ball_exp,
  -- 044: recuperaciones por zona (suman possession_won_exp)
  public.event_sum(s.event_counts, array['108']) as possession_won_def_exp,
  public.event_sum(s.event_counts, array['109']) as possession_won_mid_exp,
  public.event_sum(s.event_counts, array['110']) as possession_won_att_exp
from public.player_match_stats s
join public.matches  m on m.match_id  = s.match_id
join public.clubs    c on c.club_id   = m.club_id
join public.accounts a on a.player_id = s.player_id
join public.persons  p on p.person_id = a.person_id;

create or replace view public.v_opponent_player_stats as
select
  m.club_id,
  m.played_at,
  m.match_type,
  pl.value ->> 'pos'                                          as position,
  nullif(pl.value ->> 'secondsPlayed', '')::integer           as seconds_played,
  nullif(pl.value ->> 'goals', '')::integer                   as goals,
  nullif(pl.value ->> 'assists', '')::integer                 as assists,
  nullif(pl.value ->> 'shots', '')::integer                   as shots,
  nullif(pl.value ->> 'passesmade', '')::integer              as passes_made,
  nullif(pl.value ->> 'passattempts', '')::integer            as pass_attempts,
  ev.carries_exp,
  ev.possession_lost_exp,
  ev.should_have_passed_exp,
  ev.through_passes_exp,
  ev.beats_exp,
  ev.second_assists_exp,
  -- 027: oficiales
  nullif(pl.value ->> 'rating', '')::numeric                  as rating,
  nullif(pl.value ->> 'tacklesmade', '')::integer             as tackles_made,
  nullif(pl.value ->> 'tackleattempts', '')::integer          as tackle_attempts,
  nullif(pl.value ->> 'saves', '')::integer                   as saves,
  nullif(pl.value ->> 'goalsconceded', '')::integer           as goals_conceded,
  nullif(pl.value ->> 'cleansheetsgk', '')::integer           as clean_sheets_gk,
  nullif(pl.value ->> 'redcards', '')::integer                as red_cards,
  nullif(pl.value ->> 'mom', '')::integer = 1                 as is_mom,
  -- 027: experimentales (mismos códigos que la 024)
  ev.dribbles_exp, ev.interceptions_exp, ev.possession_won_exp, ev.aerial_duels_won_exp,
  ev.fouls_exp, ev.yellow_cards_exp, ev.shots_on_target_exp, ev.shots_off_target_exp,
  ev.forward_passes_ok_exp, ev.forward_passes_failed_exp, ev.best_option_exp, ev.fouls_won_exp,
  ev.penalties_conceded_exp, ev.long_passes_ok_exp, ev.long_passes_failed_exp, ev.first_time_passes_exp,
  ev.offside_passes_exp, ev.box_shots_on_exp, ev.box_shots_off_exp, ev.outside_shots_on_exp,
  ev.outside_shots_off_exp, ev.dispossessed_exp, ev.aerial_won_att_exp, ev.aerial_won_def_exp,
  -- 033: código 212 ("Use the ball" según la comunidad, SIN CONFIRMAR)
  ev.fb_use_the_ball_exp,
  -- 034: arquetipo (número del juego)
  nullif(pl.value ->> 'archetypeid', '')::integer             as archetype_id,
  -- 044: recuperaciones por zona (suman possession_won_exp)
  ev.possession_won_def_exp, ev.possession_won_mid_exp, ev.possession_won_att_exp
from public.matches m
join public.match_raw r on r.match_id = m.match_id
cross join lateral jsonb_each(
  case when jsonb_typeof(r.payload -> 'players' -> m.opponent_club_id::text) = 'object'
       then r.payload -> 'players' -> m.opponent_club_id::text else '{}'::jsonb end
) pl
cross join lateral (
  -- Sin pares válidos, todos en null (dato desconocido), no 0.
  select
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '97'), 0) end::integer                         as carries_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k in ('105', '106', '107')), 0) end::integer        as possession_lost_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '182'), 0) end::integer                        as should_have_passed_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '152'), 0) end::integer                        as through_passes_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '112'), 0) end::integer                        as beats_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '115'), 0) end::integer                        as second_assists_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '174'), 0) end::integer                        as dribbles_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '6'), 0) end::integer                          as interceptions_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k in ('108', '109', '110')), 0) end::integer        as possession_won_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k in ('265', '266')), 0) end::integer               as aerial_duels_won_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k in ('2', '3')), 0) end::integer                   as fouls_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k in ('95', '213')), 0) end::integer                as yellow_cards_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '217'), 0) end::integer                        as shots_on_target_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '218'), 0) end::integer                        as shots_off_target_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '30'), 0) end::integer                         as forward_passes_ok_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '31'), 0) end::integer                         as forward_passes_failed_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '177'), 0) end::integer                        as best_option_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '4'), 0) end::integer                          as fouls_won_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '94'), 0) end::integer                         as penalties_conceded_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '28'), 0) end::integer                         as long_passes_ok_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '29'), 0) end::integer                         as long_passes_failed_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '143'), 0) end::integer                        as first_time_passes_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '153'), 0) end::integer                        as offside_passes_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '13'), 0) end::integer                         as box_shots_on_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '14'), 0) end::integer                         as box_shots_off_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '18'), 0) end::integer                         as outside_shots_on_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '19'), 0) end::integer                         as outside_shots_off_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '158'), 0) end::integer                        as dispossessed_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '265'), 0) end::integer                        as aerial_won_att_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '266'), 0) end::integer                        as aerial_won_def_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '212'), 0) end::integer                        as fb_use_the_ball_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '108'), 0) end::integer                        as possession_won_def_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '109'), 0) end::integer                        as possession_won_mid_exp,
    case when count(*) > 0 then coalesce(sum(c.v) filter (where c.k = '110'), 0) end::integer                        as possession_won_att_exp
  from (
    select split_part(kv, ':', 1) as k, split_part(kv, ':', 2)::bigint as v
    from unnest(string_to_array(concat_ws(',',
      pl.value ->> 'match_event_aggregate_0', pl.value ->> 'match_event_aggregate_1',
      pl.value ->> 'match_event_aggregate_2', pl.value ->> 'match_event_aggregate_3'), ',')) as kv
    where kv ~ '^\d+:\d+$'
  ) c
) ev
where m.opponent_club_id is not null;

commit;
