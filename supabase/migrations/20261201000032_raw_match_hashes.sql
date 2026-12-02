-- =============================================================================
-- 032: huellas públicas del JSON original de cada partido (pedido del usuario,
-- 2026-12-01: que cualquiera pueda auditar que los datos son verídicos).
--
-- Devuelve la huella SHA-256 de match_raw.payload, nunca su contenido (el JSON trae
-- nombres e IDs de jugadores rivales, que no se exponen). huellas.yml las publica a
-- diario en la rama `huellas` del repo (protegida: no se puede borrar ni reescribir),
-- y collector/scripts/auditar.ts compara las de hoy con las publicadas: si el JSON de
-- un partido cambiara después de publicarse su huella, cualquiera lo notaría.
--
-- jsonb se guarda normalizado (claves ordenadas, sin espacios extra), así que
-- payload::text es estable y la huella no cambia si el contenido no cambia.
-- =============================================================================

create function public.raw_match_hashes(p_club_id bigint default null)
returns table (match_id text, club_id bigint, sha256 text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.match_id, r.club_id, encode(sha256(convert_to(r.payload::text, 'UTF8')), 'hex')
    from public.match_raw r
   where p_club_id is null or r.club_id = p_club_id
   order by r.match_id
$$;

comment on function public.raw_match_hashes(bigint) is
  '032: huella SHA-256 del JSON original de cada partido (sin su contenido). Pública, para auditar.';

revoke execute on function public.raw_match_hashes(bigint) from public;
grant execute on function public.raw_match_hashes(bigint) to anon, authenticated, service_role;
