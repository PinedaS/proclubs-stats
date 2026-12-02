-- =============================================================================
-- 031: endurecimiento tras la auditoría de seguridad (pedido del usuario, 2026-12-01).
--
-- 1) integrity_report() la puede llamar cualquiera con la clave pública y tarda
--    ~0,5 s: llamada en bucle podría saturar el cómputo Nano (como los 500 del
--    29-nov). Ahora guarda el resultado y lo reutiliza durante 5 minutos por club,
--    así el costo máximo es un cálculo cada 5 min por club, llame quien llame.
--    Además calcula las diferencias una sola vez (antes, dos).
-- 2) Cinco vistas tenían permisos de más para anon/authenticated (TRUNCATE,
--    TRIGGER, REFERENCES). En una vista no sirven para nada, pero se quitan.
-- =============================================================================

create table public.integrity_cache (
  club_key    bigint      primary key,   -- club_id, o 0 = todos los clubes
  report      jsonb       not null,
  computed_at timestamptz not null default now()
);
alter table public.integrity_cache enable row level security;  -- sin políticas: nadie la lee directo
revoke all on table public.integrity_cache from public, anon, authenticated;
comment on table public.integrity_cache is
  '031: último resultado de integrity_report por club (0 = todos). Se reutiliza 5 minutos.';

create or replace function public.integrity_report(p_club_id bigint default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_key    bigint := coalesce(p_club_id, 0);
  v_report jsonb;
begin
  select c.report || jsonb_build_object('cached', true) into v_report
    from public.integrity_cache c
   where c.club_key = v_key and c.computed_at > now() - interval '5 minutes';
  if v_report is not null then
    return v_report;
  end if;

  with x as materialized (
    select * from public.integrity_mismatches(p_club_id)
  )
  select jsonb_build_object(
    'checked_at', now(),
    'matches', (select count(*) from public.matches m where p_club_id is null or m.club_id = p_club_id),
    'raw_matches', (select count(*) from public.match_raw r where p_club_id is null or r.club_id = p_club_id),
    'player_rows', (select count(*) from public.player_match_stats s join public.matches m using (match_id)
                     where p_club_id is null or m.club_id = p_club_id),
    'mismatch_count', (select count(*) from x),
    'mismatches', coalesce((
      select jsonb_agg(jsonb_build_object(
               'match_id', y.match_id, 'played_at', m.played_at, 'player', a.last_known_name,
               'field', y.field, 'stored', y.stored, 'from_ea', y.from_ea) order by m.played_at desc nulls last, y.field)
        from (select * from x limit 200) y
        left join public.matches m on m.match_id = y.match_id
        left join public.accounts a on a.player_id = y.player_id
    ), '[]'::jsonb)
  ) into v_report;

  insert into public.integrity_cache (club_key, report, computed_at)
  values (v_key, v_report, now())
  on conflict (club_key) do update set report = excluded.report, computed_at = excluded.computed_at;

  return v_report || jsonb_build_object('cached', false);
end
$$;

comment on function public.integrity_report(bigint) is
  '030/031: chequeo de integridad contra el JSON de EA. Reutiliza el resultado 5 min por club (límite de costo).';
revoke execute on function public.integrity_report(bigint) from public;
grant execute on function public.integrity_report(bigint) to anon, authenticated, service_role;

-- 2) Permisos de más en vistas: solo lectura.
revoke truncate, trigger, references on public.v_member_career, public.v_member_profile,
  public.v_opponent_player_stats, public.v_opponent_snapshots, public.v_playoff_achievements
  from anon, authenticated;
