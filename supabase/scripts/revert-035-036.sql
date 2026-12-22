-- =============================================================================
-- Reversión del ESQUEMA de las migraciones 035 y 036 (tarea #7). NO es una migración.
--
-- Requisitos previos, en este orden (ver docs/correccion-temporada-3.md):
--   1. Colector en pausa (gh workflow disable "Colector") y sin ejecuciones en curso
--      ni en cola (gh run list --workflow collect.yml --status in_progress / queued).
--   2. Datos ya revertidos: select public.revert_season_reset('036'); y validados.
--      Este script se niega a seguir si queda alguna temporada creada por el
--      mecanismo nuevo (con evidencia o inicio estimado): borrar las columnas la perdería.
--
-- Qué deja: el esquema exactamente como antes de la 035. El colector y el dashboard
-- 0.73.0 funcionan igual sin él (vuelven a la detección y la cabecera anteriores).
-- Todo en una transacción: si algo falla, no cambia nada.
-- =============================================================================

begin;

do $$
declare
  n integer;
begin
  if to_regclass('public.club_season_watch') is null then
    raise notice 'El esquema de la 035 no está aplicado: no hay nada que revertir.';
    return;
  end if;
  select count(*) into n
    from public.club_seasons
   where evidence is not null or started_at_estimated;
  if n > 0 then
    raise exception 'Quedan % temporadas creadas por el mecanismo nuevo. Revertir primero los datos (revert_season_reset) y validarlos.', n;
  end if;
end
$$;

drop function if exists public.revert_season_reset(text);
drop function if exists public.fix_season_reset(text, integer, timestamptz, timestamptz, jsonb);
drop function if exists public.advance_club_season(bigint, integer, timestamptz, boolean, integer, integer, jsonb);
drop view if exists public.v_club_season_status;
drop table if exists public.club_season_watch;
alter table public.club_seasons drop column if exists started_at_estimated;
alter table public.club_seasons drop column if exists evidence;

commit;

-- Si las migraciones se aplicaron con el registro de Supabase (supabase_migrations.schema_migrations),
-- quitar también sus dos filas para poder volver a aplicarlas más adelante (ver el procedimiento).
