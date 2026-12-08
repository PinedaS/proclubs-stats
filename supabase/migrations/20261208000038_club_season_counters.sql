-- 038: ascensos y descensos de la temporada para traducir la división del club (#138).
-- Los contadores acumulados del juego siguen en promotions y relegations.
alter table public.club_snapshots
  add column if not exists season_promotions integer,
  add column if not exists season_relegations integer;

-- El ranking de temporada ya está en las fotos históricas. Omitir valores fuera
-- del rango de integer o con formato inválido, y conservar los contadores ya guardados.
update public.club_snapshots
   set season_promotions = coalesce(season_promotions, case
         when pg_input_is_valid(raw #>> '{currentSeason,promotions}', 'integer')
         then (raw #>> '{currentSeason,promotions}')::integer end),
       season_relegations = coalesce(season_relegations, case
         when pg_input_is_valid(raw #>> '{currentSeason,relegations}', 'integer')
         then (raw #>> '{currentSeason,relegations}')::integer end)
 where season_promotions is null or season_relegations is null;

grant select (season_promotions, season_relegations)
  on public.club_snapshots to anon, authenticated;
