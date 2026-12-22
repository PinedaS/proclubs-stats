-- 045: lectura más rápida de los humanos rivales (issue #338).
--
-- La vista separaba los contadores de cada rival y los recorría una vez por columna. Ahora los
-- convierte una sola vez a jsonb y cada columna lee su código con event_sum, como v_player_match_stats.
-- Columnas, nombres, tipos y valores son los de la 044.
--
-- "offset 0" impide que Postgres copie la conversión dentro de cada columna, que la repetiría.
begin;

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
  public.event_sum(ev.counts, array['97']) as carries_exp,
  public.event_sum(ev.counts, array['105', '106', '107']) as possession_lost_exp,
  public.event_sum(ev.counts, array['182']) as should_have_passed_exp,
  public.event_sum(ev.counts, array['152']) as through_passes_exp,
  public.event_sum(ev.counts, array['112']) as beats_exp,
  public.event_sum(ev.counts, array['115']) as second_assists_exp,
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
  public.event_sum(ev.counts, array['174']) as dribbles_exp,
  public.event_sum(ev.counts, array['6']) as interceptions_exp,
  public.event_sum(ev.counts, array['108', '109', '110']) as possession_won_exp,
  public.event_sum(ev.counts, array['265', '266']) as aerial_duels_won_exp,
  public.event_sum(ev.counts, array['2', '3']) as fouls_exp,
  public.event_sum(ev.counts, array['95', '213']) as yellow_cards_exp,
  public.event_sum(ev.counts, array['217']) as shots_on_target_exp,
  public.event_sum(ev.counts, array['218']) as shots_off_target_exp,
  public.event_sum(ev.counts, array['30']) as forward_passes_ok_exp,
  public.event_sum(ev.counts, array['31']) as forward_passes_failed_exp,
  public.event_sum(ev.counts, array['177']) as best_option_exp,
  public.event_sum(ev.counts, array['4']) as fouls_won_exp,
  public.event_sum(ev.counts, array['94']) as penalties_conceded_exp,
  public.event_sum(ev.counts, array['28']) as long_passes_ok_exp,
  public.event_sum(ev.counts, array['29']) as long_passes_failed_exp,
  public.event_sum(ev.counts, array['143']) as first_time_passes_exp,
  public.event_sum(ev.counts, array['153']) as offside_passes_exp,
  public.event_sum(ev.counts, array['13']) as box_shots_on_exp,
  public.event_sum(ev.counts, array['14']) as box_shots_off_exp,
  public.event_sum(ev.counts, array['18']) as outside_shots_on_exp,
  public.event_sum(ev.counts, array['19']) as outside_shots_off_exp,
  public.event_sum(ev.counts, array['158']) as dispossessed_exp,
  public.event_sum(ev.counts, array['265']) as aerial_won_att_exp,
  public.event_sum(ev.counts, array['266']) as aerial_won_def_exp,
  -- 033: código 212 ("Use the ball" según la comunidad, SIN CONFIRMAR)
  public.event_sum(ev.counts, array['212']) as fb_use_the_ball_exp,
  -- 034: arquetipo (número del juego)
  nullif(pl.value ->> 'archetypeid', '')::integer             as archetype_id,
  -- 044: recuperaciones por zona (suman possession_won_exp)
  public.event_sum(ev.counts, array['108']) as possession_won_def_exp,
  public.event_sum(ev.counts, array['109']) as possession_won_mid_exp,
  public.event_sum(ev.counts, array['110']) as possession_won_att_exp
from public.matches m
join public.match_raw r on r.match_id = m.match_id
cross join lateral jsonb_each(
  case when jsonb_typeof(r.payload -> 'players' -> m.opponent_club_id::text) = 'object'
       then r.payload -> 'players' -> m.opponent_club_id::text else '{}'::jsonb end
) pl
-- "código:cantidad" separados por comas, sin comas de más.
cross join lateral (
  select trim(both ',' from regexp_replace(concat_ws(',',
    pl.value ->> 'match_event_aggregate_0', pl.value ->> 'match_event_aggregate_1',
    pl.value ->> 'match_event_aggregate_2', pl.value ->> 'match_event_aggregate_3'), ',{2,}', ',', 'g')) as pairs
  offset 0
) txt
cross join lateral (
  select case when txt.pairs ~ '^\d+:(0|[1-9]\d*)(,\d+:(0|[1-9]\d*))*$'
              then ('{"' || replace(replace(txt.pairs, ':', '":'), ',', ',"') || '}')::jsonb end as counts
  offset 0
) quick
cross join lateral (
  select case
    when (select count(*) from jsonb_object_keys(quick.counts)) = length(txt.pairs) - length(replace(txt.pairs, ':', ''))
      then quick.counts
    -- Códigos repetidos o pares no válidos: se suman uno por uno. Sin pares válidos, null (dato desconocido).
    else (
      select jsonb_object_agg(c.k, c.v)
      from (
        select split_part(kv, ':', 1) as k, sum(split_part(kv, ':', 2)::bigint) as v
        from unnest(string_to_array(txt.pairs, ',')) as kv
        where kv ~ '^\d+:\d+$'
        group by 1
      ) c
    )
  end as counts
  offset 0
) ev
where m.opponent_club_id is not null;

commit;
