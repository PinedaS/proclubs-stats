-- 042: huellas de capturas por páginas (issue #300).
--
-- La RPC de la 041 calcula todos los partidos en una consulta y su tiempo crece con cada uno.
-- La clave pública tiene un límite de 3 s por consulta. Aquí se devuelven las mismas huellas por
-- páginas de hasta 100 partidos, ordenadas por match_id: se pide la siguiente con el último
-- match_id recibido, hasta que llega una página vacía. Las funciones de huella no cambian.
begin;

create function public.raw_match_capture_hashes_v2_page(p_despues text default null, p_limite integer default 100)
returns table (
  match_id text, club_id bigint, sha256_original text,
  sha256_contenido_v1 text, sha256_contenido_v2 text, sha256_perfil text
)
language sql
stable
security definer
set search_path = ''
as $$
  -- La página se corta antes de calcular: solo se procesan los partidos que se devuelven.
  select r.match_id, r.club_id,
         encode(sha256(convert_to(r.payload::text, 'UTF8')), 'hex'),
         encode(sha256(convert_to(public.match_payload_content_v1(r.payload)::text, 'UTF8')), 'hex'),
         encode(sha256(convert_to(public.match_payload_content_v2(r.payload)::text, 'UTF8')), 'hex'),
         encode(sha256(convert_to(public.match_payload_profile_v1(r.payload)::text, 'UTF8')), 'hex')
    from (select m.match_id, m.club_id, m.payload
            from public.match_raw m
           -- Con >= y la exclusión, un match_id vacío también sale (quien audita lo rechaza) y se usa el índice.
           where m.match_id >= coalesce(p_despues, '') and m.match_id is distinct from p_despues
           order by m.match_id
           limit least(greatest(coalesce(p_limite, 100), 1), 100)) as r
   order by r.match_id
$$;

comment on function public.raw_match_capture_hashes_v2_page(text, integer) is
  '042: las huellas de la 041 por páginas de hasta 100 partidos, después de p_despues. Pública, para auditar.';

revoke execute on function public.raw_match_capture_hashes_v2_page(text, integer) from public;
grant execute on function public.raw_match_capture_hashes_v2_page(text, integer) to anon, authenticated, service_role;

commit;
