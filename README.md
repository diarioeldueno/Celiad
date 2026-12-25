# Celiad

Diario digital construido con Next.js 16, React 19 y Tailwind CSS 4.

Las noticias y los suscriptores se guardan en **Supabase** cuando están configuradas las claves. Si falta la clave de servidor, el proyecto sigue funcionando en **modo local** con los archivos de `data/`, sin romper el sitio ni el panel.

## Funciones principales

- Portada con nota principal, último momento, más noticias y bloque de opinión dinámico.
- Secciones navegables: Política, Economía, Internacional, Deportes, Sociedad, Cultura, Educación, Salud, Tecnología, Ciencia e Informes especiales.
- Opinión con columnas propias y página de archivo en `/opinion`.
- Edición impresa en `/edicion-impresa`, con botón de impresión y estilos para PDF/papel.
- Buscador en `/buscar`.
- Newsletter público en `/newsletters`, suscripción y baja personalizada.
- Panel editorial protegido en `/admin`, con visibilidad separada por portada y sección.
- Redacción asistida con Google Gemini: pegás una URL o apuntes y se completa título, bajada, categoría y cuerpo.
- Cuerpo enriquecido: párrafos, subtítulos, citas, listas, tablas, imágenes intermedias con ubicación y marcas de color.
- Chequeo de impacto editorial en tiempo real mientras se carga la nota.
- “Último momento” se muestra durante 24 horas desde la publicación y después deja de aparecer automáticamente.
- Administración de suscriptores en `/admin/suscriptores`, envío del newsletter una vez por día, historial y exportación CSV.
- SEO técnico para Google News y Discover: canonical, Open Graph/Twitter con imagen 1200×630, JSON-LD (`NewsMediaOrganization`, `WebSite`, `NewsArticle`), `robots.txt` con vista previa grande, sitemap general y `news-sitemap.xml` con las notas de las últimas 48 horas.
- Feed `/rss-x.xml` con todas las notas públicas de las últimas 24 horas, sin cupo ni filtro de importancia: los feeds RSS/XML y las piezas de Instagram se generan siempre, de forma independiente de la cola de redes.
- Piezas gráficas automáticas para Instagram por noticia: post de feed 1080×1350 (4:5) e historia 1080×1920 (9:16), con imagen arriba, título grande abajo, identidad de marca, caption con bajada, llamado a la acción y link directo a `https://celiad.online`.
- Cola persistente de publicación en X e Instagram administrable en `/admin/redes`: deduplicación por nota, slug, URL y título normalizado; estados independientes por red (`pending`, `published`, `failed`, `skipped`); cupos diarios e intervalos mínimos separados; prioridad para notas principales y último momento activo; reintentos con backoff exponencial y respeto de `Retry-After`.
- Páginas institucionales de transparencia: `/quienes-somos`, `/contacto`, `/privacidad`, `/equipo` y `/publicidad`.

## Requisitos

- Node.js 20 o superior.
- npm.
- Un proyecto de Supabase (opcional para desarrollo en modo local).
- Una clave de Google Gemini (opcional, solo para “Redactar con IA”).

## Desarrollo

```bash
npm install
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

## Variables de entorno

Copiá `.env.example` a `.env.local` y completá los valores:

```bash
cp .env.example .env.local
```

| Variable | Uso |
| --- | --- |
| `ADMIN_PASSWORD` | Contraseña del panel. En producción es obligatoria. |
| `ADMIN_SESSION_SECRET` | Secreto para firmar la cookie de sesión. Usá una cadena larga y aleatoria. |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase. Acepta la URL con o sin `/rest/v1/`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública (`sb_publishable_…`) para lecturas públicas. |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta de servidor (`sb_secret_…` o service_role clásica). Habilita escrituras y lecturas del panel. **Nunca** la expongas en el navegador. |
| `GEMINI_API_KEY` | Clave de Google Gemini para el generador de notas. |
| `GEMINI_MODEL` | Modelo de Gemini. Por defecto: `gemini-3.5-flash-lite`. Si configurás otro y falla por saturación, la ruta reintenta con `gemini-3.5-flash-lite`. |
| `NEXT_PUBLIC_SITE_URL` | URL pública del sitio. En Vercel cargá `https://celiad.online`. Se usa en canonical, Open Graph, Twitter, JSON-LD, correos, sitemap, robots.txt, enlaces de X y piezas de Instagram. Si se omite, se usa el dominio de producción de Vercel o `https://celiad.online`. |
| `GOOGLE_SITE_VERIFICATION` | Código de verificación de Google Search Console. Se publica como metaetiqueta `google-site-verification`. |
| `NEXT_PUBLIC_SOCIAL_X` | Cuenta de X/Twitter. |
| `NEXT_PUBLIC_SOCIAL_INSTAGRAM` | Cuenta de Instagram. |
| `NEXT_PUBLIC_SOCIAL_YOUTUBE` | Canal de YouTube. |
| `RESEND_API_KEY` | Clave de [Resend](https://resend.com) para enviar correos reales. |
| `NEWSLETTER_FROM_EMAIL` | Remitente verificado en Resend, por ejemplo `Celiad <newsletter@celiad.online>`. |
| `CRON_SECRET` | Secreto para los cron de Vercel (`Authorization: Bearer <secreto>`). Sin esta variable, `/api/cron/*` solo acepta pedidos desde localhost. |
| `SOCIAL_QUEUE_ENABLED` | Activa (`1`, por defecto) o desactiva (`0`) la cola de redes. En `0` no se encolan notas ni se publica, pero las piezas de Instagram y los feeds siguen funcionando. |
| `X_MAX_POSTS_PER_DAY` | Cupo diario de publicaciones en la cola de X (por defecto `12`). No limita `/rss-x.xml`. |
| `X_MIN_INTERVAL_MINUTES` | Intervalo mínimo entre publicaciones en X (por defecto `45`). |
| `IG_MAX_POSTS_PER_DAY` | Cupo diario de publicaciones en la cola de Instagram (por defecto `6`). Un post con su historia cuenta como un envío. |
| `IG_MIN_INTERVAL_MINUTES` | Intervalo mínimo entre publicaciones en Instagram (por defecto `60`). |
| `SOCIAL_RETRY_BASE_MINUTES` | Base del backoff exponencial para fallos transitorios (por defecto `15`). Se puede pisar por red con `X_RETRY_BASE_MINUTES` o `IG_RETRY_BASE_MINUTES`. |
| `SOCIAL_QUEUE_MAX_ATTEMPTS` | Máximo de intentos por red e ítem (por defecto `5`). |
| `SOCIAL_QUEUE_MAX_PER_RUN` | Máximo de ítems procesados por red en cada pasada (por defecto `5`). |
| `SOCIAL_SCHEDULER_POLL_MINUTES` | Cada cuántos minutos drena la cola el planificador local con `npm run start` (por defecto `5`). En Vercel manda `/api/cron/social`. |
| `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_TOKEN_SECRET` | Credenciales de la API v2 de X con OAuth 1.0a (app + usuario). Alternativa: `X_OAUTH2_ACCESS_TOKEN` (OAuth 2.0 de usuario). También se aceptan los alias `TWITTER_API_KEY`, `TWITTER_API_SECRET`, `TWITTER_ACCESS_TOKEN` y `TWITTER_ACCESS_TOKEN_SECRET`. |
| `INSTAGRAM_USER_ID`, `INSTAGRAM_ACCESS_TOKEN` | ID de la cuenta profesional de Instagram y token de la Graph API (vinculada a una página de Facebook). Alias: `IG_USER_ID`, `IG_ACCESS_TOKEN`. |
| `INSTAGRAM_GRAPH_API_VERSION` | Versión de la Graph API de Instagram (por defecto `v23.0`). |
| `X_API_BASE_URL`, `INSTAGRAM_GRAPH_API_BASE_URL` | Opcionales, pensadas para pruebas locales con servidores simulados. Por defecto `https://api.x.com` y `https://graph.facebook.com`. |

Reiniciá el servidor después de cambiar variables. Los intervalos y cupos se evalúan en cada pasada, así que se pueden ajustar en Vercel sin tocar el código.

## Supabase

### 1. Crear las tablas

El proyecto usa las tablas `noticias` y `suscriptores`. [`supabase/setup.sql`](supabase/setup.sql) además crea `social_queue` (cola de redes), `fuentes_ia` y `contactos`. Si `social_queue` no existe, la cola cae a un respaldo local (`data/social-queue.json`; en Vercel `/tmp`, que no es persistente entre instancias).

```sql
-- noticias
id, titulo, bajada, categoria, imagen, cuerpo, destacada, ultimo_momento, creada_en

-- suscriptores
id, email, creado_en

-- social_queue (la crea supabase/setup.sql)
id, article_id, slug, url, title_hash, title, excerpt, category, image,
published_at, importance_score, featured, breaking, opinion,
x_status, x_attempts, x_next_attempt_at, x_last_error, x_published_at, x_external_id,
ig_status, ig_attempts, ig_next_attempt_at, ig_last_error, ig_published_at,
ig_external_id, ig_story_external_id, created_at, updated_at
```

`cuerpo` es una columna de texto. Ahí se guarda el documento enriquecido de la nota (bloques, slug, autor y visibilidad). Las notas viejas con texto plano se siguen leyendo sin migración.

### 2. Ejecutar los permisos

Abrí el **SQL Editor** de Supabase y ejecutá [`supabase/setup.sql`](supabase/setup.sql). Ese archivo:

- habilita la lectura pública de `noticias`;
- bloquea la lectura pública de `suscriptores`, `social_queue`, `fuentes_ia` y `contactos`;
- permite que el servidor lea y escriba con la service_role key;
- crea un índice único para que no se repitan correos;
- crea `public.social_queue` con índices únicos por `article_id`, `slug`, `url` y `title_hash` para deduplicar la cola de redes.

### 3. Agregar las claves

En `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
```

La service_role key se usa solo desde el servidor. No debe llevar el prefijo `NEXT_PUBLIC_`.

### 4. Migrar los datos locales (opcional)

Si Supabase está vacío y querés conservar las 22 notas y los suscriptores de `data/`:

```bash
npm run migrate:supabase
```

El script:

- no toca `noticias` si ya tiene filas;
- no toca `suscriptores` si ya tiene filas;
- no reemplaza ni borra datos existentes en Supabase.

### Modo local

Si falta `SUPABASE_SERVICE_ROLE_KEY`, el panel sigue leyendo y guardando en `data/*.json` y muestra un aviso amarillo en `/admin`. Las lecturas públicas pueden usar la anon key cuando los permisos del SQL ya están aplicados.

## Acceso al panel

- Entrá a `/admin`. Si no hay sesión, redirige a `/login`.
- La sesión usa una cookie httpOnly firmada con HMAC. Es una cookie de sesión: se borra al cerrar el navegador, y el token vence a las 8 horas.
- El acceso a `/admin` se verifica antes de renderizar mediante `src/proxy.ts`. Las acciones y la ruta de IA vuelven a validar la sesión en el servidor.
- En desarrollo, si `ADMIN_PASSWORD` no está definida, la contraseña local es `celiad-dev`.
- En producción, sin `ADMIN_PASSWORD` el formulario de acceso queda deshabilitado.
- “Cerrar sesión” está en la barra superior del panel.

## Redacción con IA

En `/admin/nueva` y en la edición de una nota aparece el bloque **Redactar con IA**:

1. Pegá la URL de una noticia o tus apuntes.
2. Apretá “Redactar con IA”.
3. La ruta interna `/api/admin/redactar` extrae el texto de la URL (si corresponde), llama a Gemini y devuelve un JSON con `titulo`, `bajada`, `categoria` y `cuerpo`.
4. El formulario se completa solo. Revisá los datos, ajustá la imagen y publicá.

Por seguridad, la extracción de URLs solo acepta `http` y `https`, bloquea direcciones locales/privadas y limita el tamaño y el tiempo de descarga.

## Cuerpo y recursos

Cada nota se arma por bloques:

- **Párrafo**: admite las marcas `**negrita roja**`, `__negrita azul__`, `==resaltado==` y `[texto](https://url)`.
- **Subtítulo**: ordena la lectura y se muestra con la barra roja del diario.
- **Cita destacada**: con atribución opcional.
- **Imagen intermedia**: ruta o URL, texto alternativo, epígrafe y ubicación (ancho completo, más ancha o angosta).
- **Tabla**: encabezados y filas editables; se puede agregar o quitar columnas y filas.
- **Lista**: con viñetas o numerada.
- **Separador**: ornamento visual entre secciones.

Los bloques se pueden mover hacia arriba o abajo y eliminar. La vista pública aplica tipografía serif, capitular en el primer párrafo, tablas con encabezado azul marino y citas con borde rojo.

## Chequeo de impacto

Mientras cargás una nota, el panel analiza:

- largo y gancho del título;
- presencia de cifras y palabras de interés público;
- extensión y claridad de la bajada;
- cantidad de palabras y párrafos del cuerpo;
- subtítulos, citas, imágenes y tablas;
- imagen principal y uso de mayúsculas.

Devuelve un puntaje de 0 a 100, un nivel (alto, medio o bajo) y sugerencias concretas. Es una regla editorial local: no consume IA ni depende de internet.

## Contenido y visibilidad

- Una nota es pública si está habilitada **en portada o en su sección**.
- Portada y sección se administran por separado desde `/admin`: podés quitar una nota de un lugar sin afectar el otro.
- Si no está en ninguno de los dos, queda visible solo en el panel.
- “Último momento” se calcula por fecha: se muestra durante 24 horas desde `creada_en`. No hace falta desmarcarlo a mano.
- Las columnas de opinión no aparecen en las listas de noticias ni en las secciones; se muestran en `/opinion`, en la portada y en el buscador.
- “Informes especiales” es una sección normal, pensada para efemérides, archivo y retrospectivas.
- En modo local, los datos viven en `data/news.json`, `data/subscribers.json` y `data/newsletter-campaigns.json`.

## Feeds, SEO y puntaje de importancia

- La IA asigna a cada nota un `importanceScore` entero del 1 al 10 dentro del JSON de redacción; si falta o es inválido se usa `5`. En `/admin`, el panel de impacto local sigue siendo una herramienta aparte.
- `/rss-x.xml` publica todas las notas públicas de las últimas 24 horas, ordenadas por puntaje de importancia y fecha, sin cupo ni filtro. Cada ítem usa el mismo texto y URL que el botón “Compartir en X” de la nota. Las piezas de Instagram (`/api/instagram/[slug]`) y los feeds RSS/XML se generan siempre, aunque la cola de redes esté deshabilitada o una red haya agotado su cupo.
- `X_MAX_POSTS_PER_DAY` ya no limita `/rss-x.xml`: se usa únicamente como cupo diario de la cola de X.
- `/news-sitemap.xml` incluye las notas públicas de las últimas 48 horas en formato Google News; `/sitemap.xml` suma portada, secciones, institucionales, newsletters y notas con sus imágenes.
- La metadata y el JSON-LD se centralizan en `src/lib/seo.ts` y las fechas se publican en horario argentino con desfasaje `-03:00`.
- Con `cacheComponents: true` de Next 16, las rutas dinámicas usan `await connection()` en lugar de `export const dynamic = "force-dynamic"`.

## Instagram

Cada nota pública (y también las ocultas vistas desde el panel con sesión) tiene dos piezas listas para descargar, generadas con `next/og` (`ImageResponse`) y el mismo diseño editorial 50/50: mitad superior con la imagen principal y mitad inferior sólida con el título grande, colores oficiales, tipografías Playfair Display e Inter, logo y la mención `celiad.online`.

- `GET /api/instagram/[slug]/post`: PNG de 1080×1350 (4:5) para el feed.
- `GET /api/instagram/[slug]/story`: PNG de 1080×1920 (9:16) con 300 px de margen inferior seguro para la UI de Instagram.
- `GET /api/instagram/[slug]`: manifiesto JSON con el caption, las URLs públicas y las variantes de descarga.
- Agregá `?download=1` a cualquiera de las dos imágenes para descargarla como archivo.
- El caption incluye la bajada de la nota, el llamado a la acción `Leé la nota completa en el link de la bio.` y la URL directa `https://celiad.online/noticias/...`.
- En `/admin/[id]/editar` está el panel **Piezas listas para publicar** con ambas vistas previas, descarga de PNG y copia del caption; las piezas se generan en simultáneo al abrir la nota o al publicarla.

## Cola de redes y rate limiter

Cada nota se registra automáticamente en una cola persistente al crearse, editarse o cambiar su visibilidad. La administración está en [`/admin/redes`](/admin/redes).

- **Estados independientes por red:** X e Instagram tienen su propio estado (`pending`, `published`, `failed`, `skipped`), contador de intentos, próximo reintento y último error. Un cupo agotado o una falla en X no frena a Instagram ni al revés.
- **Deduplicación:** antes de encolar se busca por `article_id`, `slug`, URL y hash SHA-256 del título normalizado (sin acentos, mayúsculas ni espacios repetidos). Una nota ya registrada se actualiza en lugar de duplicarse, y un título repetido devuelve `duplicate`.
- **Visibilidad:** las notas ocultas o sin imagen real quedan `skipped` con motivo `not_public`. Al volver a ser públicas pasan a `pending`; las que ya estaban `published` en una red conservan ese estado.
- **Prioridad de salida:** notas principales (`featured`), luego último momento activo (hasta 24 horas), luego las más recientes; a igual fecha, mayor `importanceScore` y orden de encolado.
- **Rate limiter configurable:** cupo diario (`X_MAX_POSTS_PER_DAY`, `IG_MAX_POSTS_PER_DAY`) e intervalo mínimo (`X_MIN_INTERVAL_MINUTES`, `IG_MIN_INTERVAL_MINUTES`) por red. Los contadores se calculan por fecha de Argentina y solo consumen publicaciones exitosas.
- **Reintentos y backoff:** los errores transitorios (408, 425, 429, 5xx, red, `Retry-After`, contenedores de Instagram "not ready"/`is_transient`) quedan `failed` con reintento automático exponencial (`base × 2^(intento-1)`, hasta 24 horas) mientras no se alcance `SOCIAL_QUEUE_MAX_ATTEMPTS`. Un error no bloquea a los demás ítems. Los errores permanentes o agotados quedan `failed` sin reintento automático y se pueden reencolar desde `/admin/redes`.
- **Sin credenciales:** si falta la configuración de una red, sus ítems pendientes o fallidos pasan a `skipped` con motivo `config_missing`; la otra red, las piezas de Instagram y los feeds siguen funcionando.
- **Publicación en X:** `POST {X_API_BASE_URL}/2/tweets` con OAuth 1.0a HMAC-SHA1 (o `X_OAUTH2_ACCESS_TOKEN`). El texto es el título (recortado a 280 caracteres contando el enlace como 23) más la URL oficial de la nota.
- **Publicación en Instagram:** crea un contenedor con la imagen 1080×1350 y el caption completo, lo publica y repite con la historia 1080×1920 (`media_type=STORIES`). Si el post se publica pero falla la historia, el reintento conserva el ID del post y solo completa la historia.
- **Disparadores:** al guardar o cambiar visibilidad de una nota; después de la edición diaria y del cierre (`/api/cron/daily`, `/api/cron/close`); por el cron dedicado `/api/cron/social`; y en local por el planificador de `npm run start` cada `SOCIAL_SCHEDULER_POLL_MINUTES` minutos (se apaga con `DISABLE_DAILY_SCHEDULER=1`, `DISABLE_SOCIAL_SCHEDULER=1` o `SOCIAL_QUEUE_ENABLED=0`; en Vercel no corre salvo `SOCIAL_SCHEDULER_ENABLED=1`).
- **Cron dedicado:** `GET` o `POST /api/cron/social` con `Authorization: Bearer <CRON_SECRET>`. Acepta `?dryRun=1` (no publica ni modifica la cola) y `?channel=x|ig`. `vercel.json` lo programa cada 10 minutos (`*/10 * * * *`).
- **Persistencia:** si Supabase está configurado y la tabla `public.social_queue` existe, la cola se guarda ahí; si no, usa `data/social-queue.json` (en Vercel, `/tmp`, no persistente). En Vercel conviene ejecutar `supabase/setup.sql` antes de desplegar.
- **Panel `/admin/redes`:** muestra cupos, contadores y estado por red, permite simular una pasada, procesar la cola ahora y reencolar fallidas u omitidas.

> **Nota sobre Vercel:** los planes Hobby solo admiten crons con frecuencia diaria. Si `*/10 * * * *` no se acepta en tu plan, dejá el cron diario/cierre de `vercel.json` y llamá a `/api/cron/social` con un servicio externo de cron cada 10 minutos usando el mismo `Authorization: Bearer <CRON_SECRET>` (o pasá a un plan Pro). La cola también se drena al guardar notas y al terminar la edición diaria y el cierre.

## Newsletter

El envío se hace desde `/admin/suscriptores`:

1. Elegí hasta seis noticias públicas.
2. Revisá el asunto y la bajada.
3. Enviá la edición.

Reglas:

- Solo se permite **un envío por día**, según la fecha de Argentina (`America/Argentina/Buenos_Aires`).
- El historial queda en `data/newsletter-campaigns.json`.
- Si `RESEND_API_KEY` y `NEWSLETTER_FROM_EMAIL` están configurados, se envían correos reales con enlaces de baja personalizados.
- Si faltan, el panel funciona en **modo local**: registra la edición y consume el cupo diario, pero no entrega correos.
- En Supabase, los suscriptores se guardan en la tabla `suscriptores`; el correo se normaliza a minúsculas y no se permiten duplicados.
- La baja pública está en `/newsletters/baja/[id]` y cada correo incluye ese enlace.
- La exportación CSV está protegida y se descarga desde `/admin/suscriptores/exportar`.

## Scripts

```bash
npm run dev              # desarrollo
npm run build            # build de producción
npm run start            # servidor de producción
npm run lint             # ESLint
npm run migrate:supabase # migra data/*.json a Supabase si las tablas están vacías
```

## Notas de despliegue

- El dominio oficial es `https://celiad.online`. En Vercel cargá `NEXT_PUBLIC_SITE_URL=https://celiad.online` y, si querés sobrescribir las redes, `NEXT_PUBLIC_SOCIAL_X=https://x.com/CeliadOnline` e `NEXT_PUBLIC_SOCIAL_INSTAGRAM=https://instagram.com/celiadonline`.
- Configurá `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, las claves de Supabase, `GEMINI_API_KEY` y `CRON_SECRET` en el entorno del servidor.
- Para publicar en redes, cargá las credenciales de X (`X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_TOKEN_SECRET` o `X_OAUTH2_ACCESS_TOKEN`) y de Instagram (`INSTAGRAM_USER_ID`, `INSTAGRAM_ACCESS_TOKEN`). Ajustá cupos e intervalos con `X_MIN_INTERVAL_MINUTES`, `X_MAX_POSTS_PER_DAY`, `IG_MIN_INTERVAL_MINUTES`, `IG_MAX_POSTS_PER_DAY`, `SOCIAL_RETRY_BASE_MINUTES`, `SOCIAL_QUEUE_MAX_ATTEMPTS` y `SOCIAL_QUEUE_MAX_PER_RUN`. Si una red no está configurada, sus ítems quedan `skipped` (`config_missing`) sin afectar a la otra ni a los feeds.
- Ejecutá `supabase/setup.sql` antes de publicar: además de permisos, crea `public.social_queue` y sus índices de deduplicación. Sin esa tabla, la cola usa el respaldo local, que en Vercel (`/tmp`) no persiste entre instancias.
- En Vercel, `vercel.json` programa `/api/cron/social` cada 10 minutos. Si tu plan no permite esa frecuencia, usá un cron externo con `Authorization: Bearer <CRON_SECRET>` o el plan Pro; la cola igualmente se procesa al guardar notas y al cerrar la edición diaria.
- La service_role key nunca debe llegar al cliente ni a un repositorio.
- Sin `SUPABASE_SERVICE_ROLE_KEY`, el sitio funciona en modo local, pero las escrituras se guardan en disco y no se comparten entre instancias.
- Para envíos reales, verificá el dominio remitente en Resend y configurá `NEXT_PUBLIC_SITE_URL` con la URL pública para que los enlaces de baja funcionen.
- Para probar en local sin que el planificador publique ni ingiera datos reales, levantá `next start` con `DISABLE_DAILY_SCHEDULER=1` (apaga el planificador diario y el social) o `DISABLE_SOCIAL_SCHEDULER=1` (solo el social).
