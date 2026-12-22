-- =============================================================================
-- Conciliación de huellas ORIGINALES que ya no coinciden (docs/fingerprints.md → Conciliación).
-- Solo lectura. Intenta reconstruir EXACTAMENTE la huella publicada desde el JSON guardado,
-- cambiando solo campos volátiles:
--   1. `timeAgo` (minutos, horas o días de 0 a 400);
--   2. `timeAgo` y el `details` del rival tomado de su foto de EA (ea_snapshots,
--      currentSeasonLeaderboard.clubInfo).
-- Si ninguno reproduce la huella, el resultado es "no-resuelta": NO se puede tratar como
-- falso positivo. Un partido sin crudo queda como "ausente". La salida trae una fila por
-- entrada de publicadas y sirve para actualizar .github/scripts/fingerprints-reconciliation.json.
--
-- Uso: reemplazar la fila de ejemplo de `publicadas` por las líneas de huellas.csv que no
-- coinciden (match_id y sha256) y correr todo el script con un rol que lea match_raw (SQL
-- Editor, psql o la herramienta de SQL de un agente). No escribe nada.
-- =============================================================================

begin read only;
set local timezone = 'UTC';

with publicadas (match_id, sha256) as (
  values ('<match_id>', '<sha256 publicada>')
),
candidatos as (
  select jsonb_build_object('unit', unidad, 'number', numero) as time_ago, orden, numero
    from unnest(array['minutes', 'hours', 'days']) with ordinality as u(unidad, orden)
    cross join generate_series(0, 400) as n(numero)
),
base as (
  select p.match_id, p.sha256 as publicada, r.payload as p_payload,
         case when jsonb_typeof(r.payload) = 'object' then r.payload end as objeto,
         coalesce(m.played_at::date,
           case when r.payload ->> 'timestamp' ~ '^[0-9]{1,12}$'
                then to_timestamp((r.payload ->> 'timestamp')::double precision)::date end) as fecha_partido,
         (select k
            from jsonb_object_keys(case when jsonb_typeof(r.payload -> 'clubs') = 'object'
                                        then r.payload -> 'clubs' else '{}'::jsonb end) as claves(k)
           where k <> r.club_id::text
           order by (k = m.opponent_club_id::text) desc nulls last, k
           limit 1) as rival
    from publicadas p
    left join public.match_raw r on r.match_id = p.match_id
    left join public.matches m on m.match_id = r.match_id
)
select b.match_id,
       b.publicada as sha256_original_publicada,
       case when b.p_payload is null then 'ausente'
            when t.time_ago is not null or f.time_ago is not null then 'explicada'
            else 'no-resuelta' end as estado,
       case when b.p_payload is null then 'El partido no está en match_raw.'
            when t.time_ago is not null then 'timeAgo'
            when f.time_ago is not null then 'timeAgo y details del rival (foto del rival del ' || to_char(f.snapshot_date, 'YYYY-MM-DD') || ')'
            else 'Sin demostrar: ninguna combinación de campos volátiles reproduce la huella publicada.' end as causa,
       encode(sha256(convert_to(c.contenido::text, 'UTF8')), 'hex') as sha256_contenido_al_conciliar,
       now() as conciliado_en,
       coalesce(t.time_ago, f.time_ago) as time_ago,
       f.snapshot_date,
       f.captured_at
  from base b
  left join lateral (
    select c.time_ago
      from candidatos c
     where encode(sha256(convert_to(jsonb_set(b.objeto, '{timeAgo}', c.time_ago)::text, 'UTF8')), 'hex') = b.publicada
     order by c.orden, c.numero
     limit 1
  ) t on true
  left join lateral (
    select c.time_ago, s.snapshot_date, s.captured_at
      from public.ea_snapshots s
     cross join candidatos c
     where t.time_ago is null
       and s.club_id::text = b.rival
       and s.endpoint = 'currentSeasonLeaderboard'
       and s.payload ? 'clubInfo'
       and encode(sha256(convert_to(jsonb_set(jsonb_set(
               case when jsonb_typeof(b.objeto #> array['clubs', b.rival]) = 'object' then b.objeto end,
               '{timeAgo}', c.time_ago),
               array['clubs', b.rival, 'details'], s.payload -> 'clubInfo')::text, 'UTF8')), 'hex') = b.publicada
     order by abs(s.snapshot_date - b.fecha_partido), s.snapshot_date desc,
              s.captured_at desc, s.for_club_id, c.orden, c.numero
     limit 1
  ) f on true
  -- Misma expresión de contenido-v1 que en la 037, disponible también tras revertirla.
  cross join lateral (
    select case
      when jsonb_typeof(p_payload) is distinct from 'object' then p_payload
      when jsonb_typeof(p_payload -> 'clubs') = 'object' then
        (p_payload - 'timeAgo') || jsonb_build_object('clubs', coalesce(
          (select jsonb_object_agg(e.key, case when jsonb_typeof(e.value) = 'object' then e.value - 'details' else e.value end)
             from jsonb_each(p_payload -> 'clubs') as e),
          '{}'::jsonb))
      else p_payload - 'timeAgo'
    end as contenido
  ) c
 order by b.match_id, b.publicada;

commit;
