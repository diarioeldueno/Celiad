import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-20 sm:px-6">
      <div className="w-full max-w-xl border-t-4 border-brand bg-white px-6 py-12 text-center shadow-sm sm:px-10">
        <Link
          href="/"
          className="inline-block font-serif text-3xl font-black leading-none tracking-[-0.05em] text-ink"
        >
          CELIAD<span className="text-brand">.</span>
        </Link>
        <p className="mt-8 text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          Error 404
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold tracking-tight">
          Página no encontrada
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600">
          La dirección que buscás no existe o fue movida. Podés volver a la
          portada o recorrer las últimas noticias.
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
