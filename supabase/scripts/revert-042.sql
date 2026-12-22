-- Reversión de la 042. Primero restaura los consumidores de la RPC de la 041.
-- Ver docs/fingerprints.md. Solo quita una función y su entrada en el registro de migraciones.
begin;

drop function if exists public.raw_match_capture_hashes_v2_page(text, integer);

do $$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations
     where version = '20261221000042'
        or (name = 'content_hash_pages'
            and cardinality(statements) = 1
            and encode(sha256(convert_to(statements[1], 'UTF8')), 'hex') =
                '2ab7aa033425380a1813ab9ff102a90fa9cc071ee0a834d9da5bbc4502a5be8e');

    if exists (select 1 from supabase_migrations.schema_migrations where name = 'content_hash_pages') then
      raise exception 'Queda una entrada de la 042 cuyo SQL no coincide con el publicado; reversión cancelada.';
    end if;
  end if;
end;
$$;

commit;
