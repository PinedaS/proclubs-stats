-- =============================================================================
-- 028 · event_sum más rápido: errores 500 "statement timeout" en el dashboard.
--
-- Síntoma (2026-11-29): al cargar el dashboard, las funciones de análisis devolvían
-- 500 {"code":"57014","message":"canceling statement due to statement timeout"}.
-- Reproducido con la clave pública: una por una tardan ~0,5 s, pero el dashboard
-- lanza ~12 a la vez y en el cómputo Nano todas pasaban de 4 s.
--
-- Causa: v_player_match_stats llama ~80 veces a event_sum() por fila, y todas las
-- funciones de análisis leen la fila COMPLETA de la vista (filtered_player_matches
-- devuelve setof v_player_match_stats). event_sum tenía una subconsulta (unnest) y
-- "set search_path", así que Postgres no podía expandirla dentro de la consulta
-- (inlining): cada llamada armaba su propio ejecutor. Con 311 filas eran ~25.000
-- llamadas por consulta, y crecen con cada partido.
--
-- Arreglo: la misma función, sin subconsulta ni SET, para que el planificador la
-- expanda como una expresión (unas pocas búsquedas en el jsonb). Mismos resultados:
--   * null si el partido no tiene contadores;
--   * suma de los códigos pedidos, con los ausentes como 0.
-- Todas las llamadas usan de 1 a 3 códigos; con más de 4 se usa la versión anterior
-- (event_sum_many), que sigue siendo correcta, solo más lenta.
--
-- Sin search_path fijo a propósito: un SET impide el inlining. Es seguro porque el
-- cuerpo solo usa operadores de pg_catalog (calificados) y una función calificada
-- con su esquema. El linter de Supabase puede avisar "function_search_path_mutable"
-- sobre event_sum: es esperado.
--
-- No cambia la firma, el tipo de retorno ni los permisos de event_sum, así que la
-- vista y las funciones que la usan no se tocan.
-- =============================================================================

-- La versión anterior, intacta, para listas de más de 4 códigos.
create function public.event_sum_many(p_counts jsonb, p_codes text[])
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_counts is null then null
    else (select coalesce(sum((p_counts ->> c)::integer), 0) from unnest(p_codes) as c)::integer
  end
$$;

create or replace function public.event_sum(p_counts jsonb, p_codes text[])
returns integer
language sql
immutable
as $$
  select case
    when p_counts is null then null
    when pg_catalog.cardinality(p_codes) <= 4 then
        coalesce((p_counts operator(pg_catalog.->>) p_codes[1])::pg_catalog.int4, 0)
      operator(pg_catalog.+) coalesce((p_counts operator(pg_catalog.->>) p_codes[2])::pg_catalog.int4, 0)
      operator(pg_catalog.+) coalesce((p_counts operator(pg_catalog.->>) p_codes[3])::pg_catalog.int4, 0)
      operator(pg_catalog.+) coalesce((p_counts operator(pg_catalog.->>) p_codes[4])::pg_catalog.int4, 0)
    else public.event_sum_many(p_counts, p_codes)
  end
$$;

comment on function public.event_sum(jsonb, text[]) is
  'Suma de contadores de event_counts (null sin contadores; ausentes = 0). Sin subconsulta ni SET para que se expanda en la consulta (028).';

-- Quien consulta la vista (security_invoker) necesita poder ejecutar las dos.
revoke execute on function public.event_sum_many(jsonb, text[]) from public;
grant execute on function public.event_sum_many(jsonb, text[]) to anon, authenticated, service_role;
