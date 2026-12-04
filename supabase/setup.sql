-- Celiad · configuración de Supabase
--
-- Pegá este archivo completo en el SQL Editor de tu proyecto y ejecutalo una
-- sola vez. Se puede volver a ejecutar sin problema.
--
-- Objetivo:
--   1. El sitio público puede LEER la tabla noticias.
--   2. Nadie con la clave pública puede escribir en noticias ni ver suscriptores.
--   3. El panel escribe con SUPABASE_SERVICE_ROLE_KEY desde el servidor.
--   4. Los correos de suscriptores no se repiten.

-- ---------------------------------------------------------------------------
-- Noticias: lectura pública, escritura solo desde el servidor
-- ---------------------------------------------------------------------------

alter table public.noticias enable row level security;

grant usage on schema public to anon, authenticated;
grant select on table public.noticias to anon, authenticated;
grant select, insert, update, delete on table public.noticias to service_role;

drop policy if exists "noticias_lectura_publica" on public.noticias;

create policy "noticias_lectura_publica"
  on public.noticias
  for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- Suscriptores: solo el servidor (service_role) puede leer o escribir
-- ---------------------------------------------------------------------------

alter table public.suscriptores enable row level security;

revoke all on table public.suscriptores from anon, authenticated;
grant select, insert, update, delete on table public.suscriptores to service_role;

-- Evita correos repetidos incluso si dos altas llegan al mismo tiempo.
-- Si la tabla ya tiene correos duplicados, esta sentencia va a fallar:
-- revisalos y eliminá los repetidos antes de volver a ejecutar el archivo.
create unique index if not exists suscriptores_email_unique
  on public.suscriptores (lower(email));

-- ---------------------------------------------------------------------------
-- Fuentes IA: memoria de enlaces usados por la redacción
-- ---------------------------------------------------------------------------

create table if not exists public.fuentes_ia (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  titulo text not null default '',
  categoria text not null default 'Sin categoría',
  etiquetas text[] not null default '{}',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create unique index if not exists fuentes_ia_url_unique
  on public.fuentes_ia (url);

alter table public.fuentes_ia enable row level security;

revoke all on table public.fuentes_ia from anon, authenticated;
grant select, insert, update, delete on table public.fuentes_ia to service_role;

-- ---------------------------------------------------------------------------
-- Contactos: mensajes del formulario público, solo visibles desde el panel
-- ---------------------------------------------------------------------------

create table if not exists public.contactos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  email text not null,
  asunto text not null,
  mensaje text not null,
  creado_en timestamptz not null default now()
);

create index if not exists contactos_creado_en_idx
  on public.contactos (creado_en desc);

alter table public.contactos enable row level security;

revoke all on table public.contactos from anon, authenticated;
grant select, insert, update, delete on table public.contactos to service_role;

-- Secuencias (por si las tablas usan id numérico con identity/serial).
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Comprobación rápida (opcional): mostrá las políticas activas
-- ---------------------------------------------------------------------------
-- select schemaname, tablename, policyname, roles, cmd
-- from pg_policies
-- where schemaname = 'public' and tablename in ('noticias', 'suscriptores');
