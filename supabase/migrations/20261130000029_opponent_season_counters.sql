-- =============================================================================
-- 029 · Ascensos y descensos de la TEMPORADA de cada rival (para traducir su división).
--
-- Pedido del usuario (2026-11-30): mostrar bien la división de los rivales. Desde el
-- 26-nov-2026 EA mezcla dos escalas en currentDivision: la vieja (1 = Élite … 6 = 5ª) y
-- una nueva con dos números por división (9–10 = 4ª, 11–12 = 5ª). Con un número ≤ 6 no
-- se puede saber cuál es (verificado con 109 clubes: un 6 era de la escala nueva 27 veces
-- y de la vieja 10).
--
-- Verificado el mismo día con 109 clubes: al empezar cada temporada TODOS vuelven a la
-- 5ª (número viejo 6). Entonces la división real de un club es siempre
-- 6 − ascensos + descensos DE LA TEMPORADA, y con eso el dashboard elige la escala.
--
-- El colector ya guardaba la ficha de la tabla de la temporada de cada rival
-- (ea_snapshots, endpoint currentSeasonLeaderboard), con esos contadores; la vista solo
-- exponía los de toda su historia (clubs/overallStats). Esta migración agrega los de la
-- temporada AL FINAL de la vista (create or replace no permite reordenar) y no toca datos.
-- =============================================================================

create or replace view public.v_opponent_snapshots as
select
  o.for_club_id,
  o.club_id                                                   as opponent_club_id,
  o.snapshot_date,
  nullif(o.payload ->> 'skillRating', '')::integer            as skill_rating,
  nullif(o.payload ->> 'gamesPlayed', '')::integer            as games_played,
  nullif(o.payload ->> 'wins', '')::integer                   as wins,
  nullif(o.payload ->> 'ties', '')::integer                   as ties,
  nullif(o.payload ->> 'losses', '')::integer                 as losses,
  nullif(o.payload ->> 'goals', '')::integer                  as goals,
  nullif(o.payload ->> 'goalsAgainst', '')::integer           as goals_against,
  nullif(o.payload ->> 'promotions', '')::integer             as promotions,
  nullif(o.payload ->> 'relegations', '')::integer            as relegations,
  nullif(s.payload ->> 'currentDivision', '')::integer        as current_division,
  nullif(s.payload ->> 'points', '')::integer                 as season_points,
  coalesce(s.payload -> 'clubInfo' ->> 'name', s.payload ->> 'clubName') as name,
  -- 029: contadores de la temporada en curso (ficha de la tabla de la temporada).
  nullif(s.payload ->> 'promotions', '')::integer             as season_promotions,
  nullif(s.payload ->> 'relegations', '')::integer            as season_relegations
from public.ea_snapshots o
left join public.ea_snapshots s
  on s.for_club_id = o.for_club_id and s.club_id = o.club_id and s.snapshot_date = o.snapshot_date
 and s.endpoint = 'currentSeasonLeaderboard'
where o.endpoint = 'clubs/overallStats' and o.is_opponent;

comment on view public.v_opponent_snapshots is
  'Foto de cada club rival el día que lo enfrentamos (nivel, récord, ascensos, división y puntos de la temporada; 029: ascensos y descensos de la temporada), según EA.';
