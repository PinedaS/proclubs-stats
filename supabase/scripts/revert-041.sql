-- Reversión de la 041. Primero restaura los consumidores de la RPC de la 037.
-- Ver docs/fingerprints.md. Solo cambia funciones y el registro de migraciones.
begin;

do $$
begin
  if to_regprocedure('public.raw_match_capture_hashes_v2_page(text, integer)') is not null then
    raise exception 'La 042 sigue aplicada y usa funciones de la 041: ejecuta antes revert-042.sql; reversión cancelada.';
  end if;
end;
$$;

drop function if exists public.raw_match_capture_hashes_v2(bigint);

create or replace function public.match_payload_content(p_payload jsonb, p_metodo text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_metodo = 'contenido-v1' then
    return public.match_payload_content_v1(p_payload);
  end if;
  raise exception using errcode = '22023', message = format('037: método de huella desconocido: %s', p_metodo);
end;
$$;

comment on function public.match_payload_content(jsonb, text) is
  '037: JSON de un partido sin sus campos volátiles según el método indicado (hoy solo contenido-v1).';

drop function if exists public.match_payload_content_v2(jsonb);

do $$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations
     where version = '20261221000041'
        or (name = 'content_hash_v2'
            and cardinality(statements) = 1
            and encode(sha256(convert_to(statements[1], 'UTF8')), 'hex') =
                '1ab4b28c7136cdb3a4921db4ae59b1f854ae18c525b4c5e8e8327be30bc98ef7');

    if exists (select 1 from supabase_migrations.schema_migrations where name = 'content_hash_v2') then
      raise exception 'Queda una entrada de la 041 cuyo SQL no coincide con el publicado; reversión cancelada.';
    end if;
  end if;
end;
$$;

commit;
