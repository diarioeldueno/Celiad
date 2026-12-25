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

-- ---------------------------------------------------------------------------
-- Cola de redes (X e Instagram): estados, reintentos y contadores separados
-- ---------------------------------------------------------------------------

create table if not exists public.social_queue (
  id uuid primary key,
  article_id text not null,
  slug text not null,
  url text not null,
  title_hash text not null,
  title text not null,
  excerpt text not null default '',
  category text not null default '',
  image text not null default '',
  published_at timestamptz,
  importance_score integer not null default 0,
  featured boolean not null default false,
  breaking boolean not null default false,
  opinion boolean not null default false,
  x_status text not null default 'pending'
    check (x_status in ('pending', 'published', 'failed', 'skipped')),
  x_attempts integer not null default 0,
  x_next_attempt_at timestamptz,
  x_last_error text,
  x_published_at timestamptz,
  x_external_id text,
  ig_status text not null default 'pending'
    check (ig_status in ('pending', 'published', 'failed', 'skipped')),
  ig_attempts integer not null default 0,
  ig_next_attempt_at timestamptz,
  ig_last_error text,
  ig_published_at timestamptz,
  ig_external_id text,
  ig_story_external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deduplicación por id de nota, slug, URL y hash normalizado del título.
create unique index if not exists social_queue_article_id_unique
  on public.social_queue (article_id);
create unique index if not exists social_queue_slug_unique
  on public.social_queue (slug);
create unique index if not exists social_queue_url_unique
  on public.social_queue (url);
create unique index if not exists social_queue_title_hash_unique
  on public.social_queue (title_hash);
create index if not exists social_queue_created_at_idx
  on public.social_queue (created_at);

alter table public.social_queue enable row level security;

revoke all on table public.social_queue from anon, authenticated;
grant select, insert, update, delete on table public.social_queue to service_role;

-- Secuencias (por si las tablas usan id numérico con identity/serial).
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Comprobación rápida (opcional): mostrá las políticas activas
-- ---------------------------------------------------------------------------
-- select schemaname, tablename, policyname, roles, cmd
-- from pg_policies
-- where schemaname = 'public' and tablename in ('noticias', 'suscriptores');
