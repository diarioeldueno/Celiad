import Link from "next/link";
import { CeliadWordmark } from "@/components/celiad-wordmark";
import { NewsletterForm } from "@/components/newsletter-form";
import { SOCIAL_LINKS } from "@/lib/site-config";

const FOOTER_COLUMNS: {
  title: string;
  links: { label: string; href: string }[];
}[] = [
  {
    title: "Secciones",
    links: [
      { label: "Política", href: "/seccion/politica" },
      { label: "Economía", href: "/seccion/economia" },
      { label: "Internacional", href: "/seccion/internacional" },
      { label: "Deportes", href: "/seccion/deportes" },
      { label: "Sociedad", href: "/seccion/sociedad" },
      { label: "Cultura", href: "/seccion/cultura" },
      { label: "Educación", href: "/seccion/educacion" },
      { label: "Salud", href: "/seccion/salud" },
      { label: "Tecnología", href: "/seccion/tecnologia" },
      { label: "Ciencia", href: "/seccion/ciencia" },
      { label: "Informes especiales", href: "/seccion/informes-especiales" },
      { label: "Opinión", href: "/opinion" },
    ],
  },
  {
    title: "Institucional",
    links: [
      { label: "Quiénes somos", href: "/quienes-somos" },
      { label: "Nuestro equipo", href: "/equipo" },
      { label: "Trabajá con nosotros", href: "/trabaja-con-nosotros" },
      { label: "Publicidad", href: "/publicidad" },
      { label: "Contacto", href: "/contacto" },
    ],
  },
  {
    title: "Servicios",
    links: [
      { label: "Newsletters", href: "/newsletters" },
      { label: "Edición impresa", href: "/edicion-impresa" },
      { label: "Último momento", href: "/ultimo-momento" },
      { label: "Todas las noticias", href: "/noticias" },
      { label: "Panel de administración", href: "/admin" },
    ],
  },
];

function XIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-4 w-4"
    >
      <path d="M17.7 3h3.4l-7.4 8.5L22.5 21h-6.8l-5.3-6.7L4.2 21H.8l7.9-9.1L1.7 3h7l4.8 6.1L17.7 3Zm-1.2 16h1.9L7.6 4.9H5.6L16.5 19Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function YouTubeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-4 w-4"
    >
      <path d="M23 7.5a3 3 0 0 0-2.1-2.1C19 4.9 12 4.9 12 4.9s-7 0-8.9.5A3 3 0 0 0 1 7.5 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.5a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.5 31 31 0 0 0-.5-4.5ZM9.8 15.3V8.7L15.5 12l-5.7 3.3Z" />
    </svg>
  );
}

const SOCIAL_ITEMS = [
  { label: "Celiad en X", href: SOCIAL_LINKS.x, Icon: XIcon },
  {
    label: "Celiad en Instagram",
    href: SOCIAL_LINKS.instagram,
    Icon: InstagramIcon,
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t-4 border-brand bg-navy text-white print:hidden">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <div className="mb-10 flex flex-col gap-6 border-b border-white/10 pb-9 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand">
              Newsletter de Celiad
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              La agenda del día, en tu correo
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/55">
              Un resumen breve con las noticias que importan, todas las
              mañanas.
            </p>
          </div>
          <div className="w-full max-w-md">
            <NewsletterForm idPrefix="footer-newsletter" source="pie" />
          </div>
        </div>

        <div className="grid gap-10 sm:grid-cols-2 md:gap-8 lg:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-3">
            <Link
              href="/"
              aria-label="CELIAD, ir a la portada"
              className="inline-flex max-w-full transition-opacity hover:opacity-85"
            >
              <CeliadWordmark
                tone="light"
                className="text-[2.6rem]"
                taglineClassName="text-[7.5px] tracking-[0.2em] sm:text-[8px]"
              />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
              Periodismo independiente para entender la política, la economía y
              la vida cotidiana de la Argentina.
            </p>
            <div className="mt-6 flex items-center gap-2">
              {SOCIAL_ITEMS.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="flex h-8 w-8 items-center justify-center border border-white/15 text-white/65 transition-colors hover:border-white/40 hover:text-white"
                >
                  <Icon />
                </a>
              ))}
              <span
                aria-disabled="true"
                title="Próximamente"
                className="group relative flex h-8 w-8 cursor-not-allowed items-center justify-center border border-white/10 text-white/25"
              >
                <YouTubeIcon />
                <span className="sr-only">YouTube: próximamente</span>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute -top-8 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap border border-white/15 bg-navy px-2 py-1 text-[9px] font-bold uppercase tracking-[0.1em] text-white/80 opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
                >
                  Próximamente
                </span>
              </span>
            </div>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <nav
              key={column.title}
              aria-label={column.title}
              className="lg:col-span-2"
            >
              <h2 className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
                {column.title}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith("mailto:") ? (
                      <a
                        href={link.href}
                        className="text-sm text-white/65 transition-colors hover:text-white"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-sm text-white/65 transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="sm:col-span-2 lg:col-span-3">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
              Contacto
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-white/65">
              <li>
                <a
                  href="mailto:redaccion@celiad.com.ar"
                  className="break-words transition-colors hover:text-white"
                >
                  redaccion@celiad.com.ar
                </a>
              </li>
              <li>
                <Link
                  href="/contacto"
                  className="transition-colors hover:text-white"
                >
                  Formulario de contacto
                </Link>
              </li>
              <li>
                <Link
                  href="/publicidad"
                  className="transition-colors hover:text-white"
                >
                  Consultas comerciales
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-5 text-[11px] text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <p>© Celiad. Todos los derechos reservados.</p>
          <div className="flex items-center gap-4">
            <Link
              href="/terminos-y-condiciones"
              className="transition-colors hover:text-white/75"
            >
              Términos y condiciones
            </Link>
            <Link
              href="/privacidad"
              className="transition-colors hover:text-white/75"
            >
              Privacidad
            </Link>
            <span className="hidden items-center gap-1.5 sm:flex">
              Hecho en Buenos Aires
              <span
                aria-hidden="true"
                className="h-1 w-1 rounded-full bg-brand"
              />
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
