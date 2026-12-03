-- =============================================================================
-- 035 · Seguimiento privado de los reinicios de temporada de EA, estado público
-- mínimo y avance atómico e idempotente de la temporada de un club.
-- =============================================================================

alter table public.club_seasons
  add column evidence jsonb,
  add column started_at_estimated boolean not null default false;

create table public.club_season_watch (
  club_id                bigint primary key references public.clubs (club_id) on delete cascade,
  status                 text not null check (status in ('activa', 'posible_transicion', 'reinicio_confirmado', 'ea_no_disponible')),
  last_valid_at          timestamptz,
  last_valid_games       integer,
  last_valid_points      integer,
  last_valid_total_games integer,
  missing_since          timestamptz,
  missing_count          integer not null default 0,
  unavailable_since      timestamptz,
  updated_at             timestamptz not null default now()
);

alter table public.club_season_watch enable row level security;
revoke all on public.club_season_watch from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.club_season_watch to service_role;

-- La vista usa los permisos de su dueño para publicar solo estas tres columnas.
create view public.v_club_season_status
with (security_invoker = false)
as
select club_id, status,
       case status
         when 'posible_transicion' then missing_since
         when 'ea_no_disponible' then unavailable_since
         else updated_at
       end as since
  from public.club_season_watch;

revoke all on public.v_club_season_status from public, anon, authenticated, service_role;
grant select on public.v_club_season_status to anon, authenticated;

create function public.advance_club_season(
  p_club_id bigint, p_from_season integer, p_started_at timestamptz, p_estimated boolean,
  p_prev_games integer, p_prev_points integer, p_evidence jsonb
)
returns text
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  open_season public.club_seasons%rowtype;
begin
  select * into open_season
    from public.club_seasons
   where club_id = p_club_id and ended_at is null
   for update;

  if not found then
    -- Si esperó por una fila que otra llamada cerró, la primera consulta pudo
    -- perderla sin ver la nueva. Bajo READ COMMITTED esta consulta ya la ve.
    select * into open_season
      from public.club_seasons
     where club_id = p_club_id and ended_at is null
     for update;

    if not found then
      return 'rechazada: sin temporada abierta';
    end if;
  end if;

  if open_season.season_no = p_from_season + 1 and open_season.started_at = p_started_at then
    return 'ya_avanzada';
  end if;

  if open_season.season_no is distinct from p_from_season then
    return 'rechazada: temporada distinta';
  end if;

  if p_started_at <= open_season.started_at or p_started_at > now() + interval '1 hour' then
    return 'rechazada: fecha inválida';
  end if;

  update public.club_seasons
     set ended_at = p_started_at
   where club_id = p_club_id and season_no = p_from_season;

  insert into public.club_seasons
    (club_id, season_no, started_at, detected_by, expected_end_at, prev_games, prev_points, evidence, started_at_estimated)
  values
    (p_club_id, p_from_season + 1, p_started_at, 'reinicio de EA', null, p_prev_games, p_prev_points, p_evidence, p_estimated);

  return 'avanzada';
end;
$$;

revoke execute on function public.advance_club_season(bigint, integer, timestamptz, boolean, integer, integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.advance_club_season(bigint, integer, timestamptz, boolean, integer, integer, jsonb)
  to service_role;
