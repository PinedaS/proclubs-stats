-- =============================================================================
-- 037: huellas públicas de cada captura de partido, con métodos versionados (issue #103).
--
-- La huella de la 032 (`original-v1`) cubre el JSON completo que mandó EA. Ese JSON se
-- vuelve a guardar en cada captura mientras el partido sigue entre los últimos 10 de EA,
-- y trae dos partes que describen el momento de la consulta, no el partido (verificado el
-- 2026-12-03 reconstruyendo 31 de las 32 huellas publicadas que ya no coincidían):
--   - `timeAgo` (raíz): "hace N días/horas";
--   - `clubs.<id>.details`: perfil ACTUAL del club (nombre, equipación, escudo, estadio).
--
-- Método `contenido-v1`: el JSON sin esas dos partes. Todo lo demás (identificador, fecha,
-- marcador, jugadores, contadores, TEAM, derivedLabels) sigue cubierto. El JSON original no
-- se toca y la 032 sigue igual.
--
-- Método `perfil-v1`: un objeto con el details de cada club que trae esa clave. Su huella
-- es solo informativa: un cambio de perfil genera un aviso.
--
-- Cada versión tiene su propia función y se conserva tal cual. Una versión nueva se
-- agrega como otra función y otra rama del despachador correspondiente.
-- Procedimiento, conciliación y reversión: docs/huellas.md.
-- =============================================================================

create function public.match_payload_content_v1(p_payload jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_payload) is distinct from 'object' then p_payload
    when jsonb_typeof(p_payload -> 'clubs') = 'object' then
      (p_payload - 'timeAgo') || jsonb_build_object('clubs', coalesce(
        (select jsonb_object_agg(e.key, case when jsonb_typeof(e.value) = 'object' then e.value - 'details' else e.value end)
           from jsonb_each(p_payload -> 'clubs') as e),
        '{}'::jsonb))
    else p_payload - 'timeAgo'
  end
$$;

comment on function public.match_payload_content_v1(jsonb) is
  '037: método contenido-v1 (sin timeAgo ni clubs.*.details). No modificar: un método nuevo va en otra función. Ver docs/huellas.md.';

create function public.match_payload_content(p_payload jsonb, p_metodo text)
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

create function public.match_payload_profile_v1(p_payload jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_payload) = 'object' and jsonb_typeof(p_payload -> 'clubs') = 'object' then
      coalesce(
        (select jsonb_object_agg(e.key, e.value -> 'details')
           from jsonb_each(p_payload -> 'clubs') as e
          where jsonb_typeof(e.value) = 'object' and e.value ? 'details'),
        '{}'::jsonb)
    else '{}'::jsonb
  end
$$;

comment on function public.match_payload_profile_v1(jsonb) is
  '037: método perfil-v1 (details por club), solo informativo. Conservar esta implementación para verificar las huellas publicadas.';

create function public.match_payload_profile(p_payload jsonb, p_metodo text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_metodo = 'perfil-v1' then
    return public.match_payload_profile_v1(p_payload);
  end if;
  raise exception using errcode = '22023', message = format('037: método de perfil desconocido: %s', p_metodo);
end;
$$;

create function public.raw_match_capture_hashes(
  p_club_id bigint default null,
  p_metodo_contenido text default 'contenido-v1',
  p_metodo_perfil text default 'perfil-v1'
)
returns table (
  match_id text, club_id bigint, sha256_original text,
  metodo_contenido text, sha256_contenido text,
  metodo_perfil text, sha256_perfil text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  -- Validar los métodos aunque el filtro no encuentre partidos.
  perform public.match_payload_content('{}'::jsonb, p_metodo_contenido);
  perform public.match_payload_profile('{}'::jsonb, p_metodo_perfil);

  -- Una sola SELECT vincula las tres huellas a la misma captura. En la auditoría,
  -- dos RPC separadas podían anclar versiones distintas si el colector recapturaba el partido.
  return query
    select r.match_id, r.club_id,
           encode(sha256(convert_to(r.payload::text, 'UTF8')), 'hex'),
           p_metodo_contenido,
           encode(sha256(convert_to(public.match_payload_content(r.payload, p_metodo_contenido)::text, 'UTF8')), 'hex'),
           p_metodo_perfil,
           encode(sha256(convert_to(public.match_payload_profile(r.payload, p_metodo_perfil)::text, 'UTF8')), 'hex')
      from public.match_raw r
     where p_club_id is null or r.club_id = p_club_id
     order by r.match_id;
end;
$$;

comment on function public.raw_match_capture_hashes(bigint, text, text) is
  '037: huellas SHA-256 original, de contenido y de perfil de una misma captura. Pública, para auditar.';

revoke execute on function public.match_payload_content_v1(jsonb) from public, anon, authenticated;
grant execute on function public.match_payload_content_v1(jsonb) to service_role;
revoke execute on function public.match_payload_content(jsonb, text) from public, anon, authenticated;
grant execute on function public.match_payload_content(jsonb, text) to service_role;
revoke execute on function public.match_payload_profile_v1(jsonb) from public, anon, authenticated;
grant execute on function public.match_payload_profile_v1(jsonb) to service_role;
revoke execute on function public.match_payload_profile(jsonb, text) from public, anon, authenticated;
grant execute on function public.match_payload_profile(jsonb, text) to service_role;
revoke execute on function public.raw_match_capture_hashes(bigint, text, text) from public;
grant execute on function public.raw_match_capture_hashes(bigint, text, text) to anon, authenticated, service_role;
