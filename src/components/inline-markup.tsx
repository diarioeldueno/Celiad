import Link from "next/link";
import { tokenizeInlineMarkup } from "@/lib/news-content";

/**
 * Marcas disponibles en el cuerpo:
 * **texto** (rojo del diario), __texto__ (azul marino), ==texto==
 * (resaltado) y [texto](url) (enlace).
 */
export function InlineMarkup({ text }: { text: string }) {
  const tokens = tokenizeInlineMarkup(text);

  return (
    <>
      {tokens.map((token, index) => {
        switch (token.type) {
          case "strong-brand":
            return (
              <strong key={index} className="font-bold text-brand">
                {token.text}
              </strong>
            );
          case "strong-navy":
            return (
              <strong key={index} className="font-bold text-navy">
                {token.text}
              </strong>
            );
          case "highlight":
            return (
              <mark
                key={index}
                className="bg-sand px-0.5 text-ink decoration-brand/40 decoration-2 underline-offset-4"
              >
                {token.text}
              </mark>
            );
          case "link":
            return (
              <Link
                key={index}
                href={token.href}
                className="font-semibold text-brand underline decoration-brand/30 underline-offset-4 transition-colors hover:decoration-brand"
                {...(/^https?:\/\//i.test(token.href)
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
              >
                {token.text}
              </Link>
            );
          default:
            return <span key={index}>{token.text}</span>;
        }
      })}
    </>
  );
}
