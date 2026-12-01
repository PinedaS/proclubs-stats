-- =============================================================================
-- 030: chequeo de integridad (pedido del usuario, 2026-12-01).
--
-- Compara lo guardado en matches y player_match_stats con el JSON crudo de EA
-- (match_raw), que solo escribe el colector y nadie más puede leer ni cambiar.
-- Si alguien alterara un dato al guardarlo (o después), aparece aquí.
--
-- Es una implementación INDEPENDIENTE de transform.ts a propósito: si un cambio
-- del colector alterara los datos, este chequeo no cambia con él.
-- Solo campos que salen directo del JSON de EA (no los calculados después, como
-- la división del club o la media del Pro, que no están en el JSON del partido).
--
-- Transparencia (pedido del usuario): integrity_report() la puede ejecutar
-- cualquiera con la clave pública, así el equipo comprueba los datos sin depender
-- de nadie. Solo devuelve datos de nuestros jugadores, que ya son públicos, y el
-- valor de EA de los que no cuadren. integrity.yml la corre a diario y avisa.
-- =============================================================================

create function public.integrity_mismatches(p_club_id bigint default null)
returns table (match_id text, player_id text, field text, stored text, from_ea text)
language sql
stable
security definer
set search_path = ''
as $$
  -- 1) Partidos que faltan de un lado o del otro.
  select coalesce(m.match_id, r.match_id), null::text, 'partido',
         case when m.match_id is null then 'falta' else 'existe' end,
         case when r.match_id is null then 'falta' else 'existe' end
    from public.matches m
    full join public.match_raw r on r.match_id = m.match_id
   where (m.match_id is null or r.match_id is null)
     and (p_club_id is null or coalesce(m.club_id, r.club_id) = p_club_id)

  union all

  -- 2) Datos del partido.
  select m.match_id, null::text, d.field, d.stored, d.ea
    from public.matches m
    join public.match_raw r on r.match_id = m.match_id
    cross join lateral (
      select r.payload -> 'clubs' -> (m.club_id::text) as ours,
             (select k from jsonb_object_keys(coalesce(r.payload -> 'clubs', '{}'::jsonb)) k
               where k <> m.club_id::text limit 1) as opp
    ) c
    cross join lateral (values
      ('club',             m.club_id::text,          r.club_id::text),
      ('tipo',             m.match_type,             r.match_type),
      ('fecha',            m.played_at::text,        to_timestamp((r.payload ->> 'timestamp')::bigint)::text),
      ('goles_a_favor',    m.goals_for::text,        (c.ours ->> 'goals')::integer::text),
      ('goles_en_contra',  m.goals_against::text,    (c.ours ->> 'goalsAgainst')::integer::text),
      ('resultado',        m.outcome,
        case when (nullif(c.ours ->> 'wins', ''))::integer = 1 then 'win'
             when (nullif(c.ours ->> 'ties', ''))::integer = 1 then 'draw'
             when (nullif(c.ours ->> 'losses', ''))::integer = 1 then 'loss' end),
      ('rival',            m.opponent_club_id::text, c.opp),
      ('humanos_rival',    m.opponent_humans::text,
        case when c.opp is null then null
             else (select count(*)::text from jsonb_object_keys(coalesce(r.payload -> 'players' -> c.opp, '{}'::jsonb))) end)
    ) as d(field, stored, ea)
   where d.stored is distinct from d.ea
     and (p_club_id is null or m.club_id = p_club_id)

  union all

  -- 3) Jugadores que faltan de un lado o del otro (solo en partidos con JSON).
  select coalesce(s.match_id, e.match_id), coalesce(s.player_id, e.player_id), 'jugador',
         case when s.player_id is null then 'falta' else 'existe' end,
         case when e.player_id is null then 'falta' else 'existe' end
    from (select s0.* from public.player_match_stats s0
           join public.match_raw r0 on r0.match_id = s0.match_id
          where p_club_id is null or r0.club_id = p_club_id) s
    full join (
      select r.match_id, k as player_id
        from public.match_raw r
        cross join lateral jsonb_object_keys(coalesce(r.payload -> 'players' -> (r.club_id::text), '{}'::jsonb)) k
       where p_club_id is null or r.club_id = p_club_id
    ) e on e.match_id = s.match_id and e.player_id = s.player_id
   where s.player_id is null or e.player_id is null

  union all

  -- 4) Datos de cada jugador.
  select s.match_id, s.player_id, d.field, d.stored, d.ea
    from public.player_match_stats s
    join public.match_raw r on r.match_id = s.match_id
    cross join lateral (select r.payload -> 'players' -> (r.club_id::text) -> s.player_id as p) j
    cross join lateral (values
      ('posicion',            s.position,                     j.p ->> 'pos'),
      ('arquetipo',           s.archetype_id::text,           (nullif(j.p ->> 'archetypeid', ''))::integer::text),
      ('calificacion',        s.rating::text,                 (nullif(j.p ->> 'rating', ''))::numeric(4, 2)::text),
      ('goles',               s.goals::text,                  (j.p ->> 'goals')::integer::text),
      ('asistencias',         s.assists::text,                (j.p ->> 'assists')::integer::text),
      ('tiros',               s.shots::text,                  (j.p ->> 'shots')::integer::text),
      ('pases_intentados',    s.pass_attempts::text,          (j.p ->> 'passattempts')::integer::text),
      ('pases_completados',   s.passes_made::text,            (j.p ->> 'passesmade')::integer::text),
      ('entradas_intentadas', s.tackle_attempts::text,        (j.p ->> 'tackleattempts')::integer::text),
      ('entradas_ganadas',    s.tackles_made::text,           (j.p ->> 'tacklesmade')::integer::text),
      ('mvp',                 s.is_mom::text,                 ((j.p ->> 'mom')::integer = 1)::text),
      ('rojas',               s.red_cards::text,              (j.p ->> 'redcards')::integer::text),
      ('atajadas',            s.saves::text,                  (j.p ->> 'saves')::integer::text),
      ('goles_recibidos',     s.goals_conceded::text,         (j.p ->> 'goalsconceded')::integer::text),
      ('vallas_def',          s.clean_sheets_def::text,       (j.p ->> 'cleansheetsdef')::integer::text),
      ('vallas_arquero',      s.clean_sheets_gk::text,        (j.p ->> 'cleansheetsgk')::integer::text),
      ('segundos',            s.seconds_played::text,         (nullif(j.p ->> 'secondsPlayed', ''))::integer::text),
      ('tiempo_de_juego',     s.game_time::text,              (nullif(j.p ->> 'gameTime', ''))::integer::text),
      ('contadores',          s.event_counts::text,           public.parse_event_aggregates(j.p)::text)
    ) as d(field, stored, ea)
   where j.p is not null
     and d.stored is distinct from d.ea
     and (p_club_id is null or r.club_id = p_club_id)
$$;

comment on function public.integrity_mismatches(bigint) is
  '030: diferencias entre lo guardado y el JSON crudo de EA (match_raw). Vacío = todo cuadra.';

-- Resumen para el dashboard y para integrity.yml: qué se revisó y qué no cuadra
-- (máximo 200 diferencias, con el nombre del jugador en vez de su cuenta).
create function public.integrity_report(p_club_id bigint default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'checked_at', now(),
    'matches', (select count(*) from public.matches m where p_club_id is null or m.club_id = p_club_id),
    'raw_matches', (select count(*) from public.match_raw r where p_club_id is null or r.club_id = p_club_id),
    'player_rows', (select count(*) from public.player_match_stats s join public.matches m using (match_id)
                     where p_club_id is null or m.club_id = p_club_id),
    'mismatch_count', (select count(*) from public.integrity_mismatches(p_club_id)),
    'mismatches', coalesce((
      select jsonb_agg(jsonb_build_object(
               'match_id', x.match_id, 'played_at', m.played_at, 'player', a.last_known_name,
               'field', x.field, 'stored', x.stored, 'from_ea', x.from_ea) order by m.played_at desc nulls last, x.field)
        from (select * from public.integrity_mismatches(p_club_id) limit 200) x
        left join public.matches m on m.match_id = x.match_id
        left join public.accounts a on a.player_id = x.player_id
    ), '[]'::jsonb)
  )
$$;

comment on function public.integrity_report(bigint) is
  '030: chequeo de integridad contra el JSON de EA, para el dashboard (clave pública) y integrity.yml.';

revoke execute on function public.integrity_mismatches(bigint) from public, anon, authenticated;
grant execute on function public.integrity_mismatches(bigint) to service_role;
revoke execute on function public.integrity_report(bigint) from public;
grant execute on function public.integrity_report(bigint) to anon, authenticated, service_role;
