-- 040: nivel del club en cada partido (#288).
-- La fuerza del rival se mide por la diferencia con nuestro nivel al enfrentarlo.
-- club_snapshots guarda una foto por día, y en un día con muchos partidos el nivel
-- cambia bastante: desde aquí el colector lo anota en cada partido nuevo.
--
-- Es el skillRating que EA da al capturar el partido (ya incluye su resultado, igual
-- que opponent_skill_rating). Los partidos anteriores quedan en null: no se rellenan
-- con aproximaciones. El dashboard usa para ellos la última foto previa y lo señala.
begin;

alter table public.matches add column club_skill_rating integer
  check (club_skill_rating is null or club_skill_rating > 0);

comment on column public.matches.club_skill_rating is
  'Nivel (skillRating) de nuestro club según EA al capturar el partido. Solo en partidos nuevos de menos de 6 h (desde la 040); null = sin dato exacto.';

-- El colector no escribe la columna hasta que esta función la confirme.
create or replace function public.schema_features()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'season_watch',
    pg_catalog.to_regclass('public.club_season_watch') is not null
      and pg_catalog.to_regprocedure('public.advance_club_season(bigint,integer,timestamptz,boolean,integer,integer,jsonb)') is not null
      and pg_catalog.to_regprocedure('public.fix_season_reset(text,integer,timestamptz,timestamptz,jsonb)') is not null
      and pg_catalog.to_regprocedure('public.revert_season_reset(text)') is not null,
    'club_skill',
    exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = pg_catalog.to_regclass('public.matches') and a.attname = 'club_skill_rating' and not a.attisdropped
    )
  );
$$;

revoke execute on function public.schema_features() from public, anon, authenticated;
grant execute on function public.schema_features() to service_role;

commit;
