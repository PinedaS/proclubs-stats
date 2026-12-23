-- =============================================================================
-- 049 · Se retiran las fotos de los jugadores (016).
--
-- La 016 dejaba que cualquiera subiera, cambiara o quitara fotos sin iniciar
-- sesión. Casi nadie las usaba y el dueño decidió retirarlas el 2026-12-23.
--   * Se quitan los cuatro permisos del público: ver, subir, cambiar y borrar.
--   * El bucket queda privado: sus enlaces públicos dejan de funcionar.
--   * Supabase no permite borrar buckets ni archivos con SQL. El bucket vacío se
--     puede eliminar desde el panel.
-- =============================================================================
begin;

do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage no disponible: no hay fotos que retirar';
    return;
  end if;

  execute 'drop policy if exists player_photos_read on storage.objects';
  execute 'drop policy if exists player_photos_insert on storage.objects';
  execute 'drop policy if exists player_photos_update on storage.objects';
  execute 'drop policy if exists player_photos_delete on storage.objects';
  update storage.buckets set public = false where id = 'player-photos';
end $$;

-- Solo la usaban esas políticas.
drop function if exists public.is_valid_player_photo_name(text);

commit;
