-- 047: el disparo del colector pasa de cada 15 a cada 5 minutos (issue #386).
--
-- Casi toda la espera hasta guardar un partido venía de la frecuencia, no de EA.
-- Minutos 4, 9, 14… 59: quedan lejos del cron de respaldo de GitHub (7 y 37), y
-- la concurrencia de collect.yml impide que dos ejecuciones se solapen.
-- cron.schedule con el mismo nombre actualiza la tarea que ya existe.
-- Para volver atrás: otra migración con '2,17,32,47 * * * *' y, en collector/src/alerts.ts,
-- los umbrales de aviso en 3 y 24 (cuentan fallas seguidas, no tiempo).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dispatch-collector', '4-59/5 * * * *', 'select public.dispatch_collector()');
  else
    raise notice 'pg_cron no instalado: no se programa el disparo';
  end if;
end $$;
