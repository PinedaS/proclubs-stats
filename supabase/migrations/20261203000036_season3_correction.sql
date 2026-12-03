-- =============================================================================
-- 036 · Corrige el inicio estimado de la temporada 3 de FC 27. Los clubes
-- con partidos desde el borde inferior del intervalo (06:52 UTC) quedan
-- pendientes de revisión manual. El inicio estimado sigue siendo a las 06:55 UTC.
-- =============================================================================

create function public.fix_season_reset(
  p_game text, p_from_season integer, p_boundary timestamptz,
  p_protect_from timestamptz, p_evidence jsonb
)
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  candidate_id bigint;
  previous_games integer;
  previous_points integer;
  advanced integer := 0;
begin
  if p_boundary is null or p_protect_from is null or p_protect_from > p_boundary then
    raise exception using errcode = '22023',
      message = '036: el límite de protección debe ser anterior o igual al inicio estimado';
  end if;

  for candidate_id in
    select s.club_id
      from public.club_seasons s
      join public.clubs c on c.club_id = s.club_id
     where c.season = p_game and s.season_no = p_from_season
       and s.ended_at is null and s.started_at < p_boundary
     order by s.club_id
     for update of s
  loop
    if exists (
      select 1 from public.matches m
       where m.club_id = candidate_id and m.played_at >= p_protect_from
    ) then
      raise notice '036: club % omitido porque tiene partidos desde %', candidate_id, p_protect_from;
      continue;
    end if;

    select s.season_games, s.season_points into previous_games, previous_points
      from public.club_snapshots s
     where s.club_id = candidate_id and s.season_games is not null
     order by s.captured_at desc, s.snapshot_date desc
     limit 1;

    if public.advance_club_season(
      candidate_id, p_from_season, p_boundary, true, previous_games, previous_points,
      coalesce(p_evidence, '{}'::jsonb) || '{"correccion":"036"}'::jsonb
    ) = 'avanzada' then
      advanced := advanced + 1;
    end if;
  end loop;

  return advanced;
end;
$$;

create function public.revert_season_reset(p_marker text)
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  candidate record;
  reverted integer := 0;
begin
  for candidate in
    select s.club_id, s.season_no, s.started_at
      from public.club_seasons s
     where s.evidence->>'correccion' = p_marker
     order by s.club_id, s.season_no desc
     for update
  loop
    delete from public.club_seasons s
     where s.club_id = candidate.club_id and s.season_no = candidate.season_no
       and not exists (
         select 1 from public.matches m
          where m.club_id = s.club_id and m.played_at >= s.started_at
       );

    if found then
      update public.club_seasons s
         set ended_at = null
       where s.club_id = candidate.club_id and s.season_no = candidate.season_no - 1
         and s.ended_at = candidate.started_at;

      reverted := reverted + 1;
    end if;
  end loop;

  return reverted;
end;
$$;

revoke execute on function public.fix_season_reset(text, integer, timestamptz, timestamptz, jsonb)
  from public, anon, authenticated;
grant execute on function public.fix_season_reset(text, integer, timestamptz, timestamptz, jsonb)
  to service_role;

revoke execute on function public.revert_season_reset(text)
  from public, anon, authenticated;
grant execute on function public.revert_season_reset(text)
  to service_role;

select public.fix_season_reset(
  'FC27', 2, timestamptz '2026-12-03 06:55:00+00', timestamptz '2026-12-03 06:52:00+00',
  '{
    "inicio_estimado": true,
    "intervalo": {"desde": "2026-12-03T06:52:00Z", "hasta": "2026-12-03T06:58:00Z"},
    "fuentes": [
      "capturas propias: última con temporada 2026-12-03T06:32:01Z, primera vacía 2026-12-03T07:02:01Z",
      "calendario PRO11 (no oficial): 2026-12-03T07:00:00Z",
      "partidos de liga de 2 clubes rivales frente a su conteo de la temporada 3 en EA (suponiendo que la hora de EA es el final del partido)"
    ],
    "clubes_testigo": 2
  }'::jsonb
);
