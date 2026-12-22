-- =============================================================================
-- Reversión de la migración 037 (huellas de captura, issue #103). NO es una migración.
--
-- Requisitos previos, en este orden (docs/fingerprints.md → "Reversión"):
--   1. Revertir primero el código que usa la 037 (fingerprints.mjs, fingerprints.yml, audit.ts) con
--      un PR de reversión ya integrado en main. Si no, el workflow de huellas fallará al no
--      encontrar la RPC.
--   2. Colector en pausa (gh workflow disable "Colector") y sin ejecuciones en curso ni en
--      cola, como en toda reversión de esquema del proyecto. La 037 no la usa el colector,
--      pero así nada escribe mientras se compara antes y después.
--   3. Correr supabase/scripts/fingerprint-tables.sql antes y después: las huellas de las
--      tablas de datos deben ser idénticas (la 037 solo agrega funciones; no guarda datos).
--
-- Si la 041 sigue aplicada, también se revierte en la misma transacción.
-- Qué deja: el esquema exactamente como antes de la 037. La 032 (huella original) no se
-- toca. Las líneas de contenido y perfil ya publicadas en la rama `huellas` quedan como
-- historia: esa rama no se puede reescribir y sus métodos siguen documentados.
-- Todo en una transacción: si algo falla, no cambia nada. Repetirlo no hace nada.
-- =============================================================================

begin;

do $$
begin
  if to_regprocedure('public.raw_match_capture_hashes_v2_page(text, integer)') is not null then
    raise exception 'La 042 sigue aplicada y usa funciones de la 037 y la 041: ejecuta antes revert-042.sql; reversión cancelada.';
  end if;
end;
$$;

drop function if exists public.raw_match_capture_hashes_v2(bigint);
drop function if exists public.raw_match_capture_hashes(bigint, text, text);
drop function if exists public.match_payload_profile(jsonb, text);
drop function if exists public.match_payload_profile_v1(jsonb);
drop function if exists public.match_payload_content(jsonb, text);
drop function if exists public.match_payload_content_v2(jsonb);
drop function if exists public.match_payload_content_v1(jsonb);

-- Quitar las entradas de los archivos 037 y 041 o las del conector con su nombre y SQL exactos.
-- En producción el conector asignó 20261203201706 a este archivo.
do $$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations
     where version in ('20261203000037', '20261221000041')
        or (name = 'content_hash_v2'
            and cardinality(statements) = 1
            and encode(sha256(convert_to(statements[1], 'UTF8')), 'hex') =
                '1ab4b28c7136cdb3a4921db4ae59b1f854ae18c525b4c5e8e8327be30bc98ef7')
        or (name = 'content_hashes'
            and cardinality(statements) = 1
            and encode(sha256(convert_to(statements[1], 'UTF8')), 'hex') =
                '8a17949f3d7825f4447037aeb7a26d3ed355d1c94712eab94aeba71d23d1432e');

    if exists (select 1 from supabase_migrations.schema_migrations where name = 'content_hash_v2') then
      raise exception 'Queda una entrada de la 041 cuyo SQL no coincide con el publicado; reversión cancelada.';
    end if;

    if exists (select 1 from supabase_migrations.schema_migrations where version = '20261203201706') then
      raise exception 'La entrada 20261203201706 no coincide con el SQL publicado de la 037; reversión cancelada.';
    end if;
  end if;
end;
$$;

commit;
