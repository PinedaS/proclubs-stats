-- =============================================================================
-- Reversión de la migración 037 (huellas de captura, issue #103). NO es una migración.
--
-- Requisitos previos, en este orden (docs/huellas.md → "Reversión"):
--   1. Revertir primero el código que usa la 037 (huellas.mjs, huellas.yml, auditar.ts) con
--      un PR de reversión ya integrado en main. Si no, el workflow de huellas fallará al no
--      encontrar la RPC.
--   2. Colector en pausa (gh workflow disable "Colector") y sin ejecuciones en curso ni en
--      cola, como en toda reversión de esquema del proyecto. La 037 no la usa el colector,
--      pero así nada escribe mientras se compara antes y después.
--   3. Correr supabase/scripts/huellas-tablas.sql antes y después: las huellas de las
--      tablas de datos deben ser idénticas (la 037 solo agrega funciones; no guarda datos).
--
-- Qué deja: el esquema exactamente como antes de la 037. La 032 (huella original) no se
-- toca. Las líneas de contenido y perfil ya publicadas en la rama `huellas` quedan como
-- historia: esa rama no se puede reescribir y sus métodos siguen documentados.
-- Todo en una transacción: si algo falla, no cambia nada. Repetirlo no hace nada.
-- =============================================================================

begin;

drop function if exists public.raw_match_capture_hashes(bigint, text, text);
drop function if exists public.match_payload_profile(jsonb, text);
drop function if exists public.match_payload_profile_v1(jsonb);
drop function if exists public.match_payload_content(jsonb, text);
drop function if exists public.match_payload_content_v1(jsonb);

-- Si Supabase registró la migración, quitar solo su versión para poder reaplicarla.
do $$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations where version = '20261203000037';
  end if;
end;
$$;

commit;
