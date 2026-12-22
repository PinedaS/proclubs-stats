-- 048: huella de cada captura, para no reescribir los partidos que no cambiaron (#403).
-- EA devuelve los últimos 10 partidos de cada tipo en todas las consultas y el colector los
-- guardaba enteros cada vez. Con la huella compara antes de escribir.
--
-- El colector la calcula sobre lo que guarda (JSON de EA sin timeAgo y filas normalizadas) y la
-- escribe al final. En null, la captura quedó a medias o es anterior a esta migración: el
-- partido se guarda de nuevo. Para forzarlo tras corregir datos a mano, dejarla en null.
-- No es una huella pública: para auditar se usan las de la 041.
begin;

alter table public.match_raw add column capture_hash text
  check (capture_hash is null or capture_hash ~ '^[0-9a-f]{64}$');

comment on column public.match_raw.capture_hash is
  '048: SHA-256 de la última captura completa, calculada por el colector. Null = volver a guardar el partido.';

-- Escribir el JSON invalida la huella, aunque quien escriba no conozca la columna.
create function public.clear_capture_hash()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.capture_hash := null;
  return new;
end;
$$;

revoke execute on function public.clear_capture_hash() from public, anon, authenticated;

create trigger match_raw_clear_capture_hash
  before update of payload on public.match_raw
  for each row execute function public.clear_capture_hash();

-- El colector no usa la columna hasta que esta función la confirme.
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
    ),
    'capture_hash',
    exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = pg_catalog.to_regclass('public.match_raw') and a.attname = 'capture_hash' and not a.attisdropped
    )
  );
$$;

revoke execute on function public.schema_features() from public, anon, authenticated;
grant execute on function public.schema_features() to service_role;

commit;
