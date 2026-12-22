-- 046: retira dos funciones y dos vistas de solo lectura sin uso (issue #369).
--
-- El dashboard calcula las parejas en el navegador, usa person_stats() en lugar de v_person_totals
-- y no muestra la carrera de los miembros. No guardan datos: la fuente sigue en player_match_stats
-- y ea_snapshots. Para recuperarlas, sus definiciones están en las migraciones 007, 011 y 025.
--
-- Sin "cascade": si algo dependiera de ellas, la migración falla y no cambia nada.
begin;

drop function public.pair_stats(text[], timestamptz, timestamptz, text, bigint, boolean);
drop function public.with_without_stats(text[], timestamptz, timestamptz, text, bigint, boolean);
drop view public.v_person_totals;
drop view public.v_member_career;

commit;
