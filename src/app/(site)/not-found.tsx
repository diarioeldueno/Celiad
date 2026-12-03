import Link from "next/link";

export default function SiteNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-7xl justify-center px-4 py-20 sm:px-6 lg:px-8">
      <div className="w-full max-w-2xl border-t-4 border-brand bg-white px-6 py-12 text-center shadow-sm sm:px-10">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          Error 404
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold tracking-tight sm:text-5xl">
          No encontramos esta página
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600 sm:text-base">
          Puede que la noticia o la sección haya sido eliminada, que el enlace
          esté mal escrito o que todavía no se haya publicado.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="bg-brand px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark"
          >
            Ir a la portada
          </Link>
          <Link
            href="/noticias"
            className="border border-ink px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Ver todas las noticias
          </Link>
        </div>
      </div>
    </div>
  );
}
