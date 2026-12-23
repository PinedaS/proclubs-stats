-- 051: conteo temporal de vistas abiertas en el dashboard (issue #434).
--
-- Guarda cuántas veces se abrió cada vista por día y club, sin ningún dato de quién la abrió.
-- La clave pública no lee ni escribe la tabla: solo puede sumar uno con count_view(), que ignora
-- clubes y vistas desconocidos, se detiene en 500 por día y vista, y deja de contar en la fecha
-- de cierre. Así un abuso puede falsear el conteo, pero no llenar la base ni tocar otros datos.
--
-- Es temporal: al terminar, una migración borra la función y la tabla. Si se cambia la fecha de
-- cierre, cambiar también VIEW_COUNT_UNTIL en dashboard/view-counter.js.
begin;

create table public.view_counts (
  day     date    not null,
  club_id bigint  not null,
  view    text    not null,
  views   integer not null default 1,
  primary key (day, club_id, view)
);
alter table public.view_counts enable row level security;  -- sin políticas: solo la lee el administrador
revoke all on table public.view_counts from public, anon, authenticated;
comment on table public.view_counts is
  '051: vistas del dashboard abiertas por día (hora de Colombia) y club. Temporal y sin datos de personas.';

create function public.count_view(p_club_id bigint, p_view text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.view_counts as v (day, club_id, view)
  select (now() at time zone 'America/Bogota')::date, c.club_id, p_view
    from public.clubs c
   where c.club_id = p_club_id
     and p_view in ('ranking', 'h2h', 'compare', 'best', 'lineup', 'roles', 'pairs', 'matches', 'club', 'progress', 'findings')
     and now() < timestamptz '2027-01-21 05:00:00+00'
  on conflict (day, club_id, view) do update
    set views = v.views + 1
    where v.views < 500;
$$;
comment on function public.count_view(bigint, text) is
  '051: suma una vista abierta. Es lo único que la clave pública puede escribir.';
revoke execute on function public.count_view(bigint, text) from public;
grant execute on function public.count_view(bigint, text) to anon, authenticated;

commit;
