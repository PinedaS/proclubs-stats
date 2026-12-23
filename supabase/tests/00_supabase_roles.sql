-- Imita los roles de Supabase en un Postgres vanilla. Solo para pruebas locales;
-- en Supabase real esto ya existe.
--
-- Simula un proyecto con "Automatically expose new tables" DESACTIVADO (como el
-- real): las tablas nuevas NO dan privilegios automáticos a los roles de la API,
-- así que las migraciones tienen que concederlos explícitamente (ver 004).
-- Las funciones sí se simulan con EXECUTE por defecto: es el caso más exigente
-- para las pruebas de seguridad (las migraciones deben revocarlo).
create role anon          nologin noinherit;
create role authenticated nologin noinherit;
create role service_role  nologin noinherit bypassrls;

grant usage on schema public to anon, authenticated, service_role;

alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- Storage simulado, con lo mínimo para probar las políticas de las fotos (016 y 049).
-- Como en Supabase, los roles tienen permisos sobre las tablas y quien decide es RLS.
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  unique (bucket_id, name)
);
alter table storage.buckets enable row level security;
alter table storage.objects enable row level security;
grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
