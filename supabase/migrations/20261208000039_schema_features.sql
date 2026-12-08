-- Cada función nueva del colector que dependa de migraciones agrega su clave
-- aquí, en la última migración de esa función.
begin;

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
      and pg_catalog.to_regprocedure('public.revert_season_reset(text)') is not null
  );
$$;

revoke execute on function public.schema_features() from public, anon, authenticated;
grant execute on function public.schema_features() to service_role;

commit;
