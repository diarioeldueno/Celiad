import Link from "next/link";
import { NewsImage } from "@/components/news-image";
import {
  parseNewsBody,
  tokenizeInlineMarkup,
  type NewsBlock,
} from "@/lib/news-content";

type NewsBodyProps = {
  body: string;
  variant?: "article" | "print";
};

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

const SIZE_CLASSES: Record<string, string> = {
  full: "my-8",
  wide: "my-8 lg:-mx-10",
  inset: "my-8 mx-auto max-w-md",
};

function BlockImage({
  block,
  variant,
}: {
  block: Extract<NewsBlock, { type: "image" }>;
  variant: "article" | "print";
}) {
  const size = SIZE_CLASSES[block.size] ?? SIZE_CLASSES.full;

  return (
    <figure className={`${size} overflow-hidden border border-rule bg-white`}>
      <div className="relative aspect-[16/10] overflow-hidden bg-sand">
        <NewsImage
          src={block.src}
          alt={block.alt || block.caption || "Imagen de la nota"}
          sizes={
            variant === "print"
              ? "(min-width: 1024px) 640px, 100vw"
              : "(min-width: 1024px) 760px, 100vw"
          }
          className="object-cover"
        />
      </div>
      {block.caption ? (
        <figcaption className="flex gap-2 border-t border-rule px-4 py-3 text-xs leading-relaxed text-zinc-500">
          <span
            aria-hidden="true"
            className="mt-1.5 h-3 w-0.5 shrink-0 bg-brand"
          />
          <span>
            <InlineMarkup text={block.caption} />
          </span>
        </figcaption>
      ) : null}
    </figure>
  );
}

function BlockTable({
  block,
}: {
  block: Extract<NewsBlock, { type: "table" }>;
}) {
  if (block.headers.length === 0 && block.rows.length === 0) return null;

  const columns = Math.max(
    block.headers.length,
    ...block.rows.map((row) => row.length),
    1,
  );

  return (
    <figure className="my-8 overflow-hidden border border-rule bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
          {block.headers.length > 0 ? (
            <thead>
              <tr className="bg-navy text-white">
                {Array.from({ length: columns }).map((_, index) => (
                  <th
                    key={index}
                    scope="col"
                    className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em]"
                  >
                    {block.headers[index] ?? ""}
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-t border-rule odd:bg-white even:bg-paper"
              >
                {Array.from({ length: columns }).map((_, cellIndex) => (
                  <td
                    key={cellIndex}
                    className="px-4 py-3 align-top text-zinc-700"
                  >
                    <InlineMarkup text={row[cellIndex] ?? ""} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {block.caption ? (
        <figcaption className="border-t border-rule px-4 py-2 text-[11px] uppercase tracking-[0.08em] text-zinc-500">
          {block.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

function BlockQuote({
  block,
}: {
  block: Extract<NewsBlock, { type: "quote" }>;
}) {
  return (
    <blockquote className="my-9 border-l-4 border-brand bg-white py-5 pl-5 pr-4 shadow-[0_1px_0_rgba(12,31,51,0.04)] sm:pl-7">
      <p className="font-serif text-xl italic leading-snug text-navy sm:text-2xl">
        “<InlineMarkup text={block.text} />”
      </p>
      {block.attribution ? (
        <footer className="mt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
          — {block.attribution}
        </footer>
      ) : null}
    </blockquote>
  );
}

function BlockList({
  block,
}: {
  block: Extract<NewsBlock, { type: "list" }>;
}) {
  if (block.items.length === 0) return null;

  const Tag = block.ordered ? "ol" : "ul";

  return (
    <Tag
      className={`my-6 space-y-2 pl-5 text-[1.0625rem] leading-relaxed text-zinc-800 ${
        block.ordered ? "list-decimal" : "list-disc"
      } marker:font-bold marker:text-brand`}
    >
      {block.items.map((item, index) => (
        <li key={index} className="pl-1">
          <InlineMarkup text={item} />
        </li>
      ))}
    </Tag>
  );
}

function BlockHeading({ block }: { block: Extract<NewsBlock, { type: "heading" }> }) {
  return (
    <h2 className="mt-10 mb-4 flex items-center gap-3 font-serif text-2xl font-bold leading-tight text-navy">
      <span aria-hidden="true" className="h-5 w-1 shrink-0 bg-brand" />
      <InlineMarkup text={block.text} />
    </h2>
  );
}

function BodyBlocks({
  blocks,
  variant,
}: {
  blocks: NewsBlock[];
  variant: "article" | "print";
}) {
  const leadParagraphId = blocks.find(
    (block) => block.type === "paragraph" && block.text.trim(),
  )?.id;

  return (
    <>
      {blocks.map((block) => {
        switch (block.type) {
          case "paragraph": {
            const isLead = block.id === leadParagraphId;

            if (!block.text.trim()) return null;

            return (
              <p
                key={block.id}
                className={
                  isLead
                    ? "mb-6 font-serif text-xl leading-relaxed text-zinc-800 first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-serif first-letter:text-[4.25rem] first-letter:font-bold first-letter:leading-[0.8] first-letter:text-brand"
                    : "mb-6 text-[1.0625rem] leading-[1.85] text-zinc-800"
                }
              >
                <InlineMarkup text={block.text} />
              </p>
            );
          }
          case "heading":
            return <BlockHeading key={block.id} block={block} />;
          case "quote":
            return <BlockQuote key={block.id} block={block} />;
          case "image":
            return <BlockImage key={block.id} block={block} variant={variant} />;
          case "table":
            return <BlockTable key={block.id} block={block} />;
          case "list":
            return <BlockList key={block.id} block={block} />;
          case "divider":
            return (
              <div
                key={block.id}
                aria-hidden="true"
                className="my-9 flex items-center justify-center gap-2"
              >
                <span className="h-px w-12 bg-rule" />
                <span className="h-1.5 w-1.5 rotate-45 bg-brand" />
                <span className="h-px w-12 bg-rule" />
              </div>
            );
          default:
            return null;
        }
      })}
    </>
  );
}

export function NewsBody({ body, variant = "article" }: NewsBodyProps) {
  const { document, legacy } = parseNewsBody(body);

  if (document.blocks.length === 0) return null;

  if (legacy) {
    return (
      <div
        className={
          variant === "print"
            ? "text-[15px] leading-relaxed text-ink"
            : "text-[1.0625rem] leading-[1.85] text-zinc-800"
        }
      >
        <BodyBlocks blocks={document.blocks} variant={variant} />
      </div>
    );
  }

  return (
    <div className={variant === "print" ? "text-ink" : "text-zinc-800"}>
      <BodyBlocks blocks={document.blocks} variant={variant} />
    </div>
  );
}
