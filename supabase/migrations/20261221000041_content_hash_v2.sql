-- 041: contenido-v2 excluye el nombre de usuario, pero conserva el ID de cuenta.
begin;

create function public.match_payload_content_v2(p_payload jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(contenido -> 'players') = 'object' then
      jsonb_set(contenido, '{players}', coalesce(
        (select jsonb_object_agg(club.key, case
           when jsonb_typeof(club.value) = 'object' then coalesce(
             (select jsonb_object_agg(jugador.key, case
                when jsonb_typeof(jugador.value) = 'object' then jugador.value - 'playername'
                else jugador.value end)
                from jsonb_each(club.value) as jugador),
             '{}'::jsonb)
           else club.value end)
           from jsonb_each(contenido -> 'players') as club),
        '{}'::jsonb), false)
    else contenido
  end
  from (select public.match_payload_content_v1(p_payload) as contenido) as v1
$$;

comment on function public.match_payload_content_v2(jsonb) is
  '041: contenido-v1 sin players.*.*.playername. Conservar esta implementación para verificar huellas publicadas.';

create or replace function public.match_payload_content(p_payload jsonb, p_metodo text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_metodo = 'contenido-v1' then
    return public.match_payload_content_v1(p_payload);
  elsif p_metodo = 'contenido-v2' then
    return public.match_payload_content_v2(p_payload);
  end if;
  raise exception using errcode = '22023', message = format('037: método de huella desconocido: %s', p_metodo);
end;
$$;

comment on function public.match_payload_content(jsonb, text) is
  'JSON de un partido sin sus campos volátiles según el método indicado (contenido-v1 o contenido-v2).';

create function public.raw_match_capture_hashes_v2(p_club_id bigint default null)
returns table (
  match_id text, club_id bigint, sha256_original text,
  sha256_contenido_v1 text, sha256_contenido_v2 text, sha256_perfil text
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.match_id, r.club_id,
         encode(sha256(convert_to(r.payload::text, 'UTF8')), 'hex'),
         encode(sha256(convert_to(public.match_payload_content_v1(r.payload)::text, 'UTF8')), 'hex'),
         encode(sha256(convert_to(public.match_payload_content_v2(r.payload)::text, 'UTF8')), 'hex'),
         encode(sha256(convert_to(public.match_payload_profile_v1(r.payload)::text, 'UTF8')), 'hex')
    from public.match_raw r
   where p_club_id is null or r.club_id = p_club_id
   order by r.match_id
$$;

comment on function public.raw_match_capture_hashes_v2(bigint) is
  '041: huellas SHA-256 original, contenido-v1, contenido-v2 y perfil de una misma captura. Pública, para auditar.';

revoke execute on function public.match_payload_content_v2(jsonb) from public, anon, authenticated;
grant execute on function public.match_payload_content_v2(jsonb) to service_role;
revoke execute on function public.raw_match_capture_hashes_v2(bigint) from public;
grant execute on function public.raw_match_capture_hashes_v2(bigint) to anon, authenticated, service_role;

commit;
