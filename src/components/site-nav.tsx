"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/categories";

const SECTION_LINKS = [
  ...CATEGORIES.map((category) => ({
    label: category.name,
    href: `/seccion/${category.slug}`,
  })),
  { label: "Opinión", href: "/opinion" },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function LiveDot() {
  return (
    <span aria-hidden="true" className="relative flex h-1.5 w-1.5">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-75" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
    </span>
  );
}

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-3.8-3.8" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
    >
      {direction === "left" ? (
        <path d="m14.5 5-7 7 7 7" />
      ) : (
        <path d="m9.5 5 7 7-7 7" />
      )}
    </svg>
  );
}

export function SiteNav() {
  const pathname = usePathname();
  const listRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const list = listRef.current;
    if (!list) return;

    setCanScrollLeft(list.scrollLeft > 2);
    setCanScrollRight(list.scrollLeft + list.clientWidth < list.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    updateScrollState();

    const observer = new ResizeObserver(updateScrollState);
    observer.observe(list);
    list.addEventListener("scroll", updateScrollState, { passive: true });

    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", updateScrollState);
    };
  }, [updateScrollState]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const active = list.querySelector<HTMLElement>('[data-active="true"]');
    if (!active) return;

    const listRect = list.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const target =
      list.scrollLeft +
      (activeRect.left - listRect.left) -
      (list.clientWidth - activeRect.width) / 2;

    list.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [pathname]);

  const scrollByPage = (direction: -1 | 1) => {
    const list = listRef.current;
    if (!list) return;

    list.scrollBy({
      left: direction * Math.max(180, list.clientWidth * 0.6),
      behavior: "smooth",
    });
  };

  return (
    <nav
      aria-label="Secciones y opinión"
      className="sticky top-0 z-40 border-y border-rule bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85"
    >
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <button
            type="button"
            aria-label="Desplazar secciones a la izquierda"
            onClick={() => scrollByPage(-1)}
            disabled={!canScrollLeft}
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-rule bg-white text-zinc-500 transition-colors hover:border-brand hover:text-brand disabled:cursor-default disabled:opacity-25"
          >
            <ChevronIcon direction="left" />
          </button>

          <div
            ref={listRef}
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto scroll-smooth lg:gap-1"
          >
            <Link
              href="/"
              data-active={isActivePath(pathname, "/") ? "true" : undefined}
              aria-current={isActivePath(pathname, "/") ? "page" : undefined}
              className={`relative flex h-12 shrink-0 items-center px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors sm:px-3 sm:text-[11px] ${
                isActivePath(pathname, "/")
                  ? "text-brand"
                  : "text-zinc-700 hover:text-brand"
              }`}
            >
              Portada
              {isActivePath(pathname, "/") && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2.5 bottom-0 h-0.5 bg-brand sm:inset-x-3"
                />
              )}
            </Link>

            {SECTION_LINKS.map((section) => {
              const active = isActivePath(pathname, section.href);

              return (
                <Link
                  key={section.href}
                  href={section.href}
                  data-active={active ? "true" : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex h-12 shrink-0 items-center px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors sm:px-3 sm:text-[11px] ${
                    active ? "text-brand" : "text-zinc-700 hover:text-brand"
                  }`}
                >
                  {section.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 bottom-0 h-0.5 bg-brand sm:inset-x-3"
                    />
                  )}
                </Link>
              );
            })}

            <Link
              href="/ultimo-momento"
              data-active={
                isActivePath(pathname, "/ultimo-momento") ? "true" : undefined
              }
              aria-current={
                isActivePath(pathname, "/ultimo-momento") ? "page" : undefined
              }
              className={`flex h-12 shrink-0 items-center gap-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] transition-colors sm:px-3 sm:text-[11px] lg:hidden ${
                isActivePath(pathname, "/ultimo-momento")
                  ? "text-brand"
                  : "text-ink hover:text-brand"
              }`}
            >
              <LiveDot />
              Último momento
            </Link>
          </div>

          <button
            type="button"
            aria-label="Desplazar secciones a la derecha"
            onClick={() => scrollByPage(1)}
            disabled={!canScrollRight}
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-rule bg-white text-zinc-500 transition-colors hover:border-brand hover:text-brand disabled:cursor-default disabled:opacity-25"
          >
            <ChevronIcon direction="right" />
          </button>
        </div>

        <div className="hidden shrink-0 items-center gap-4 border-l border-rule pl-5 lg:flex">
          <Link
            href="/ultimo-momento"
            data-active={
              isActivePath(pathname, "/ultimo-momento") ? "true" : undefined
            }
            aria-current={
              isActivePath(pathname, "/ultimo-momento") ? "page" : undefined
            }
            className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors ${
              isActivePath(pathname, "/ultimo-momento")
                ? "text-brand"
                : "text-ink hover:text-brand"
            }`}
          >
            <LiveDot />
            Último momento
          </Link>
          <Link
            href="/noticias"
            className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
          >
            Todas
          </Link>
          <Link
            href="/buscar"
            aria-label="Buscar noticias"
            className="p-1 text-zinc-500 transition-colors hover:text-brand"
          >
            <SearchIcon />
          </Link>
        </div>

        <Link
          href="/buscar"
          aria-label="Buscar noticias"
          className="ml-3 shrink-0 border-l border-rule py-2 pl-3 text-zinc-500 transition-colors hover:text-brand lg:hidden"
        >
          <SearchIcon />
        </Link>
      </div>
    </nav>
  );
}
