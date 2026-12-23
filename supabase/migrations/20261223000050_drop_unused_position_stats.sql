-- 050: retira dos funciones y una vista de solo lectura sin uso (issue #432).
--
-- El dashboard dejó de usar position_stats() y position_fit() en la 0.122.0, y mucho antes quitó los
-- logros en play-off. No guardan datos: la fuente sigue en player_match_stats y ea_snapshots.
-- relative_stats_detail() se conserva porque relative_stats() la usa.
-- Para recuperarlas, sus definiciones están en las migraciones 007, 013 y 025.
--
-- Sin "cascade": si algo dependiera de ellas, la migración falla y no cambia nada.
begin;

drop function public.position_fit(text[], timestamptz, timestamptz, text, bigint, boolean);
drop function public.position_stats(text[], timestamptz, timestamptz, text, bigint, boolean);
drop view public.v_playoff_achievements;

commit;
