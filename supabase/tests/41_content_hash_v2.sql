-- La referencia j037 y los casos límite coinciden con .github/scripts/test/fingerprint.test.mjs.
select pg_temp.assert_eq('041: referencia común, huella contenido-v2',
  (select encode(sha256(convert_to(public.match_payload_content_v2(j)::text, 'UTF8')), 'hex') from j037),
  '729e145e87ac0c276e2e797ed58905323713a3169b270964d2787285d20f31d4');
select pg_temp.assert_eq('041: el despachador usa contenido-v2',
  (select public.match_payload_content(j, 'contenido-v2') from j037),
  (select public.match_payload_content_v2(j) from j037));
select pg_temp.assert_eq('041: no agrega players ni cambia valores que no son objetos',
  (select bool_and(public.match_payload_content_v2(payload) is not distinct from payload)
     from (values ('null'::jsonb), ('[]'), ('1'), ('{}'), ('{"players":[]}'), ('{"players":null}'),
                  ('{"players":1}'), ('{"players":{}}'), (null)) as casos(payload)),
  true);
select pg_temp.assert_eq('041: solo elimina las claves playername en objetos de jugador',
  public.match_payload_content_v2('{"playername":1,"players":{"__proto__":{"__proto__":{"playername":null,"otro":{"playername":1}},"a":[],"b":null,"c":2,"d":{"playername":[]}},"a":[],"b":null,"c":2,"d":{}}}'),
  '{"playername":1,"players":{"__proto__":{"__proto__":{"otro":{"playername":1}},"a":[],"b":null,"c":2,"d":{}},"a":[],"b":null,"c":2,"d":{}}}'::jsonb);

with variantes as (
  select j as base, jsonb_set(j, '{players,10,77,playername}', '"otra etiqueta"') as nombre,
         j #- '{players,10,77,playername}' as sin_nombre,
         jsonb_set(j, '{players,10}', jsonb_build_object('78', j #> '{players,10,77}')) as cuenta
    from j037
)
select pg_temp.assert_eq('041: v2 tolera cambios de nombre y detecta marcador o cuenta distintos',
  array[public.match_payload_content_v2(base) = public.match_payload_content_v2(nombre),
        public.match_payload_content_v2(base) = public.match_payload_content_v2(sin_nombre),
        public.match_payload_content_v2(base) <> public.match_payload_content_v2(jsonb_set(nombre, '{clubs,10,goals}', '"3"')),
        public.match_payload_content_v2(base) <> public.match_payload_content_v2(cuenta),
        public.match_payload_content_v1(base) <> public.match_payload_content_v1(nombre)],
  array[true, true, true, true, true])
  from variantes;

set local role anon;
select pg_temp.assert_eq('041: anon recibe las cuatro huellas exactas de la misma captura filtrada por club',
  (select to_jsonb(h) from public.raw_match_capture_hashes_v2(p_club_id => 3702) h),
  (select jsonb_build_object(
    'match_id', match_id, 'club_id', club_id, 'sha256_original', sha256_original, 'sha256_perfil', sha256_perfil,
    'sha256_contenido_v1', sha256_contenido,
    'sha256_contenido_v2', '729e145e87ac0c276e2e797ed58905323713a3169b270964d2787285d20f31d4'::text)
   from esperadas037 where club_id = 3702));
select pg_temp.assert_eq('041: misma cantidad de partidos que la 037',
  (select count(*) from public.raw_match_capture_hashes_v2()), (select count(*) from public.raw_match_capture_hashes()));
select pg_temp.assert_eq('041: el filtro vacío no tiene filas',
  (select count(*) from public.raw_match_capture_hashes_v2(-1)), 0::bigint);
reset role;

select pg_temp.assert_eq('041: columnas y tipos exactos, en el orden de la RPC',
  (select array_agg(parameter_name || ' ' || data_type order by ordinal_position) from information_schema.parameters
    where specific_schema = 'public' and specific_name ~ '^raw_match_capture_hashes_v2_[0-9]+$' and parameter_mode = 'OUT'),
  array['match_id text', 'club_id bigint', 'sha256_original text',
        'sha256_contenido_v1 text', 'sha256_contenido_v2 text', 'sha256_perfil text']);
select pg_temp.assert_eq('041: permisos de las funciones limitados a los roles previstos',
  (select bool_and(
    has_function_privilege(rol, 'public.match_payload_content_v2(jsonb)', 'EXECUTE') = interno and
    has_function_privilege(rol, 'public.raw_match_capture_hashes_v2(bigint)', 'EXECUTE'))
   from (values ('anon'::name, false), ('authenticated', false), ('service_role', true)) as roles(rol, interno)),
  true);
select pg_temp.assert_eq('041: PUBLIC no tiene EXECUTE para las funciones nuevas',
  (select count(*) from pg_proc p cross join lateral aclexplode(p.proacl) permiso
    where p.oid in ('public.raw_match_capture_hashes_v2(bigint)'::regprocedure, 'public.match_payload_content_v2(jsonb)'::regprocedure)
      and permiso.grantee = 0 and permiso.privilege_type = 'EXECUTE'),
  0::bigint);
