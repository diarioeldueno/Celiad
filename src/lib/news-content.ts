/**
 * El cuerpo de una noticia se guarda en una sola columna de texto (`cuerpo`).
 * Para poder incluir recursos sin agregar columnas a la tabla, adentro se
 * guarda un documento JSON pequeño. Las notas viejas, que tienen texto plano,
 * se siguen leyendo sin migración.
 */

import { parseImportanceScore } from "./importance";
import { sanitizeSources } from "./news-sources";
import type { NewsSource } from "./news-types";

export type BlockSize = "full" | "wide" | "inset";

export type ParagraphBlock = {
  id: string;
  type: "paragraph";
  text: string;
};

export type HeadingBlock = {
  id: string;
  type: "heading";
  text: string;
};

export type QuoteBlock = {
  id: string;
  type: "quote";
  text: string;
  attribution?: string;
};

export type ImageBlock = {
  id: string;
  type: "image";
  src: string;
  alt: string;
  caption?: string;
  size: BlockSize;
};

export type TableBlock = {
  id: string;
  type: "table";
  caption?: string;
  headers: string[];
  rows: string[][];
};

export type ListBlock = {
  id: string;
  type: "list";
  items: string[];
  ordered?: boolean;
};

export type DividerBlock = {
  id: string;
  type: "divider";
};

export type NewsBlock =
  | ParagraphBlock
  | HeadingBlock
  | QuoteBlock
  | ImageBlock
  | TableBlock
  | ListBlock
  | DividerBlock;

export type NewsBodyMeta = {
  slug?: string;
  author?: string;
  volanta?: string;
  sources?: NewsSource[];
  opinion?: boolean;
  showOnHome?: boolean;
  showInSection?: boolean;
  sectionFeatured?: boolean;
  importanceScore?: number;
  updatedAt?: string;
};

export type NewsBodyDocument = NewsBodyMeta & {
  v: 1;
  blocks: NewsBlock[];
};

export type InlineToken =
  | { type: "text"; text: string }
  | { type: "strong-brand"; text: string }
  | { type: "strong-navy"; text: string }
  | { type: "highlight"; text: string }
  | { type: "link"; text: string; href: string };

const BLOCK_TYPES = new Set([
  "paragraph",
  "heading",
  "quote",
  "image",
  "table",
  "list",
  "divider",
]);

function randomId(prefix: string) {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `${prefix}-${uuid.slice(0, 8)}`;

  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createBlockId(prefix = "bloque") {
  return randomId(prefix);
}

export function isSafeImageSource(value: string) {
  const src = value.trim();
  if (!src) return false;

  // Imágenes locales del proyecto o URLs http(s). Evitamos data:, javascript:
  // y cualquier esquema que no corresponda a una imagen web.
  if (/^\/(?!\/)/.test(src)) return true;
  return /^https?:\/\//i.test(src);
}

export function slugify(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "noticia"
  );
}

export function paragraphBlock(text: string): ParagraphBlock {
  return { id: createBlockId("parrafo"), type: "paragraph", text };
}

export function plainTextToBlocks(value: string): NewsBlock[] {
  const lines = value.replace(/\r\n/g, "\n").split("\n");
  const blocks: NewsBlock[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    const text = paragraph.join(" ").replace(/\s+/g, " ").trim();
    if (text) blocks.push(paragraphBlock(text));
    paragraph = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      continue;
    }

    // Subtítulos generados por la IA o escritos a mano en formato Markdown.
    const heading = line.match(/^#{2,3}\s+(.+)$/);
    if (heading) {
      flushParagraph();
      blocks.push({
        id: createBlockId("subtitulo"),
        type: "heading",
        text: heading[1].trim(),
      });
      continue;
    }

    // Imagen intercalada: ![Epígrafe descriptivo](https://…)
    const image = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (image) {
      const src = image[2].trim();

      if (isSafeImageSource(src)) {
        flushParagraph();
        const caption = image[1]
          .trim()
          .replace(/^["'“”«»\s]+|["'“”«»\s]+$/g, "");

        blocks.push({
          id: createBlockId("imagen"),
          type: "image",
          src,
          alt: caption || "Imagen ilustrativa de la nota",
          caption: caption || undefined,
          size: "full",
        });
        continue;
      }
    }

    paragraph.push(line);
  }

  flushParagraph();
  return blocks;
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => asString(item)).filter(Boolean)
    : [];
}

function sanitizeBlock(value: unknown): NewsBlock | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  const type = asString(candidate.type);
  if (!BLOCK_TYPES.has(type)) return null;

  const id = asString(candidate.id) || createBlockId(type);

  switch (type) {
    case "paragraph":
      return {
        id,
        type,
        text: asString(candidate.text),
      };
    case "heading":
      return {
        id,
        type,
        text: asString(candidate.text),
      };
    case "quote":
      return {
        id,
        type,
        text: asString(candidate.text),
        attribution: asString(candidate.attribution) || undefined,
      };
    case "image": {
      const size = asString(candidate.size);
      return {
        id,
        type,
        src: asString(candidate.src),
        alt: asString(candidate.alt),
        caption: asString(candidate.caption) || undefined,
        size: size === "inset" || size === "wide" ? size : "full",
      };
    }
    case "table": {
      const rows = Array.isArray(candidate.rows)
        ? candidate.rows.map((row) => asStringArray(row))
        : [];
      return {
        id,
        type,
        caption: asString(candidate.caption) || undefined,
        headers: asStringArray(candidate.headers),
        rows,
      };
    }
    case "list":
      return {
        id,
        type,
        items: asStringArray(candidate.items),
        ordered: Boolean(candidate.ordered),
      };
    case "divider":
      return { id, type };
    default:
      return null;
  }
}

function parseDocument(value: unknown): NewsBodyDocument | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  if (!Array.isArray(candidate.blocks)) return null;

  const blocks = candidate.blocks
    .map((block) => sanitizeBlock(block))
    .filter((block): block is NewsBlock => block !== null);

  return {
    v: 1,
    slug: asString(candidate.slug) || undefined,
    author: asString(candidate.author) || undefined,
    volanta: asString(candidate.volanta) || undefined,
    sources: sanitizeSources(candidate.sources),
    opinion: typeof candidate.opinion === "boolean" ? candidate.opinion : undefined,
    showOnHome:
      typeof candidate.showOnHome === "boolean"
        ? candidate.showOnHome
        : undefined,
    showInSection:
      typeof candidate.showInSection === "boolean"
        ? candidate.showInSection
        : undefined,
    sectionFeatured:
      typeof candidate.sectionFeatured === "boolean"
        ? candidate.sectionFeatured
        : undefined,
    importanceScore: parseImportanceScore(candidate.importanceScore),
    updatedAt: asString(candidate.updatedAt) || undefined,
    blocks,
  };
}

export type ParsedNewsBody = {
  document: NewsBodyDocument;
  legacy: boolean;
};

export function parseNewsBody(body: string): ParsedNewsBody {
  const value = body?.trim() ?? "";
  if (!value) {
    return {
      document: { v: 1, blocks: [] },
      legacy: false,
    };
  }

  if (value.startsWith("{")) {
    try {
      const parsed = parseDocument(JSON.parse(value));
      if (parsed) return { document: parsed, legacy: false };
    } catch {
      // Si el JSON está roto, se trata como texto plano para no perder la nota.
    }
  }

  return {
    document: { v: 1, blocks: plainTextToBlocks(value) },
    legacy: true,
  };
}

export function serializeNewsBody(document: NewsBodyDocument) {
  return JSON.stringify({
    v: 1,
    slug: document.slug,
    author: document.author,
    volanta: document.volanta,
    sources: document.sources,
    opinion: document.opinion,
    showOnHome: document.showOnHome,
    showInSection: document.showInSection,
    sectionFeatured: document.sectionFeatured,
    importanceScore: document.importanceScore,
    updatedAt: document.updatedAt,
    blocks: document.blocks,
  });
}

export function blockToPlainText(block: NewsBlock): string {
  switch (block.type) {
    case "paragraph":
    case "heading":
      return block.text;
    case "quote":
      return [block.text, block.attribution].filter(Boolean).join(" — ");
    case "image":
      return [block.alt, block.caption].filter(Boolean).join(" ");
    case "table":
      return [
        block.caption,
        block.headers.join(" "),
        ...block.rows.map((row) => row.join(" ")),
      ]
        .filter(Boolean)
        .join(" ");
    case "list":
      return block.items.join(" ");
    case "divider":
      return "";
    default:
      return "";
  }
}

export function getPlainTextFromBlocks(blocks: NewsBlock[]) {
  return blocks.map((block) => blockToPlainText(block)).filter(Boolean).join("\n\n");
}

export function getArticlePlainText(body: string) {
  return getPlainTextFromBlocks(parseNewsBody(body).document.blocks);
}

export function getArticleParagraphs(body: string) {
  return parseNewsBody(body)
    .document.blocks.filter(
      (block): block is ParagraphBlock => block.type === "paragraph",
    )
    .map((block) => block.text)
    .filter(Boolean);
}

export function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export function hasUsefulBody(body: string) {
  return getArticlePlainText(body).replace(/\s+/g, " ").trim().length >= 20;
}

function safeHref(value: string) {
  const href = value.trim();
  if (href.startsWith("/")) return href;
  if (/^https?:\/\//i.test(href)) return href;
  return null;
}

/**
 * Marcas de texto disponibles en el editor:
 * **texto**  -> negrita roja del diario
 * __texto__  -> negrita azul marino
 * ==texto==  -> resaltado suave
 * [texto](url) -> enlace
 */
export function tokenizeInlineMarkup(value: string): InlineToken[] {
  const text = value ?? "";
  const tokens: InlineToken[] = [];
  const pattern =
    /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|==([^=]+)==/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: "text", text: text.slice(lastIndex, match.index) });
    }

    const [, linkText, linkHref, brandText, navyText, highlightText] = match;

    if (linkText && linkHref) {
      const href = safeHref(linkHref);
      if (href) {
        tokens.push({ type: "link", text: linkText, href });
      } else {
        tokens.push({ type: "text", text: match[0] });
      }
    } else if (brandText) {
      tokens.push({ type: "strong-brand", text: brandText });
    } else if (navyText) {
      tokens.push({ type: "strong-navy", text: navyText });
    } else if (highlightText) {
      tokens.push({ type: "highlight", text: highlightText });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", text: text.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ type: "text", text }];
}
