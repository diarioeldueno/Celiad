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
- Feed `/rss-x.xml` para automatizar publicaciones en X con las notas públicas de las últimas 24 horas mejor puntuadas.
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
| `NEXT_PUBLIC_SITE_URL` | URL pública del sitio. Se usa en los enlaces de los correos, el sitemap, robots.txt y las imágenes de Open Graph. En Vercel, si se omite, se usa el dominio de producción del proyecto. |
| `GOOGLE_SITE_VERIFICATION` | Código de verificación de Google Search Console. Se publica como metaetiqueta `google-site-verification`. |
| `NEXT_PUBLIC_SOCIAL_X` | Cuenta de X/Twitter. |
| `NEXT_PUBLIC_SOCIAL_INSTAGRAM` | Cuenta de Instagram. |
| `NEXT_PUBLIC_SOCIAL_YOUTUBE` | Canal de YouTube. |
| `RESEND_API_KEY` | Clave de [Resend](https://resend.com) para enviar correos reales. |
| `NEWSLETTER_FROM_EMAIL` | Remitente verificado en Resend, por ejemplo `Celiad <newsletter@celiad.com.ar>`. |
| `X_MAX_POSTS_PER_DAY` | Tope de notas incluidas en `/rss-x.xml`. Por defecto: `12`. |

Reiniciá el servidor después de cambiar variables.

## Supabase

### 1. Crear las tablas

El proyecto espera dos tablas en el esquema `public`:

```sql
-- noticias
id, titulo, bajada, categoria, imagen, cuerpo, destacada, ultimo_momento, creada_en

-- suscriptores
id, email, creado_en
```

`cuerpo` es una columna de texto. Ahí se guarda el documento enriquecido de la nota (bloques, slug, autor y visibilidad). Las notas viejas con texto plano se siguen leyendo sin migración.

### 2. Ejecutar los permisos

Abrí el **SQL Editor** de Supabase y ejecutá [`supabase/setup.sql`](supabase/setup.sql). Ese archivo:

- habilita la lectura pública de `noticias`;
- bloquea la lectura pública de `suscriptores`;
- permite que el servidor escriba con la service_role key;
- crea un índice único para que no se repitan correos.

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
- `/rss-x.xml` publica notas públicas de las últimas 24 horas con `importanceScore >= 7`, ordenadas por puntaje y fecha, con un tope configurable mediante `X_MAX_POSTS_PER_DAY` (12 por defecto). Cada ítem usa el mismo texto y URL que el botón “Compartir en X” de la nota.
- `/news-sitemap.xml` incluye las notas públicas de las últimas 48 horas en formato Google News; `/sitemap.xml` suma portada, secciones, institucionales, newsletters y notas con sus imágenes.
- La metadata y el JSON-LD se centralizan en `src/lib/seo.ts` y las fechas se publican en horario argentino con desfasaje `-03:00`.
- Con `cacheComponents: true` de Next 16, las rutas dinámicas usan `await connection()` en lugar de `export const dynamic = "force-dynamic"`.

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

- Configurá `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, las claves de Supabase y `GEMINI_API_KEY` en el entorno del servidor.
- Ejecutá `supabase/setup.sql` antes de publicar.
- La service_role key nunca debe llegar al cliente ni a un repositorio.
- Sin `SUPABASE_SERVICE_ROLE_KEY`, el sitio funciona en modo local, pero las escrituras se guardan en disco y no se comparten entre instancias.
- Para envíos reales, verificá el dominio remitente en Resend y configurá `NEXT_PUBLIC_SITE_URL` con la URL pública para que los enlaces de baja funcionen.
