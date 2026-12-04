"use client";

import Link from "next/link";
import { useState } from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { saveNewsAction } from "@/app/admin/actions";
import { ImpactPanel } from "@/components/admin/impact-panel";
import { CATEGORY_NAMES } from "@/lib/categories";
import { toDateTimeLocalValue } from "@/lib/format";
import {
  createBlockId,
  parseNewsBody,
  paragraphBlock,
  plainTextToBlocks,
  serializeNewsBody,
  type NewsBlock,
} from "@/lib/news-content";
import {
  formatSourcesForForm,
  parseSourceLines,
  sanitizeSources,
} from "@/lib/news-sources";
import type {
  NewsArticle,
  NewsFormState,
  NewsSource,
  PublicationScope,
} from "@/lib/news-types";

const IMAGE_OPTIONS = [
  "/images/hero-congreso.jpg",
  "/images/politica.jpg",
  "/images/economia.jpg",
  "/images/deportes.jpg",
  "/images/sociedad.jpg",
  "/images/tecnologia.jpg",
  "/images/educacion.jpg",
  "/images/clima.jpg",
];

const inputClass =
  "w-full border border-rule bg-white px-3 py-2.5 text-sm text-ink shadow-sm placeholder:text-zinc-400 focus:border-brand focus:outline-none focus-visible:ring-1 focus-visible:ring-brand";

const labelClass =
  "block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600";

const smallButtonClass =
  "border border-rule bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-zinc-600 transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40";

type NewsFormProps = {
  article?: NewsArticle;
  defaultPublishedAt?: string;
};

type AiDraft = {
  volanta?: string;
  titulo: string;
  bajada: string;
  categoria: string;
  cuerpo: string;
  fuentes?: NewsSource[];
};

const PUBLICATION_OPTIONS: {
  value: PublicationScope;
  label: string;
  description: string;
}[] = [
  {
    value: "both",
    label: "Portada y sección",
    description: "Se ve en la home y en la página de su categoría.",
  },
  {
    value: "home",
    label: "Solo portada",
    description: "Aparece en la home, pero no en la sección.",
  },
  {
    value: "section",
    label: "Solo sección",
    description: "Aparece en su categoría, pero no en la home.",
  },
  {
    value: "hidden",
    label: "Solo en el panel",
    description: "No se publica en el sitio hasta que la habilites.",
  },
];

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {hint && (
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
          {hint}
        </p>
      )}
    </div>
  );
}

function FlagField({
  name,
  label,
  description,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 border border-rule bg-paper px-4 py-3 transition-colors hover:border-zinc-300">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
      />
      <span>
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-zinc-500">
          {description}
        </span>
      </span>
    </label>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center justify-center bg-brand px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Guardando…" : label}
    </button>
  );
}

function MarkupHint() {
  return (
    <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
      Marcas: <code className="text-brand">**negrita roja**</code>,{" "}
      <code className="text-navy">__negrita azul__</code>,{" "}
      <code className="bg-sand px-1">==resaltado==</code> y{" "}
      <code className="text-brand">[texto](https://…)</code>.
    </p>
  );
}

function createBlock(type: NewsBlock["type"]): NewsBlock {
  const id = createBlockId(type);

  switch (type) {
    case "heading":
      return { id, type, text: "" };
    case "quote":
      return { id, type, text: "", attribution: "" };
    case "image":
      return {
        id,
        type,
        src: IMAGE_OPTIONS[0],
        alt: "",
        caption: "",
        size: "full",
      };
    case "table":
      return {
        id,
        type,
        caption: "",
        headers: ["Columna 1", "Columna 2"],
        rows: [["", ""], ["", ""]],
      };
    case "list":
      return { id, type, items: [""], ordered: false };
    case "divider":
      return { id, type };
    default:
      return paragraphBlock("");
  }
}

const BLOCK_LABELS: Record<NewsBlock["type"], string> = {
  paragraph: "Párrafo",
  heading: "Subtítulo",
  quote: "Cita destacada",
  image: "Imagen intermedia",
  table: "Tabla",
  list: "Lista",
  divider: "Separador",
};

export function NewsForm({ article, defaultPublishedAt }: NewsFormProps) {
  const [state, formAction] = useActionState<NewsFormState, FormData>(
    saveNewsAction,
    {},
  );

  const parsed = article
    ? parseNewsBody(article.body).document.blocks
    : [];

  const [title, setTitle] = useState(article?.title ?? "");
  const [volanta, setVolanta] = useState(article?.volanta ?? "");
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [sources, setSources] = useState(
    formatSourcesForForm(article?.sources ?? []),
  );
  const [category, setCategory] = useState(article?.category ?? "Política");
  const [image, setImage] = useState(article?.image ?? IMAGE_OPTIONS[0]);
  const [author, setAuthor] = useState(article?.author ?? "Redacción Celiad");
  const [publishedAt, setPublishedAt] = useState(
    article
      ? toDateTimeLocalValue(article.publishedAt)
      : (defaultPublishedAt ?? ""),
  );
  const [featured, setFeatured] = useState(article?.featured ?? false);
  const [sectionFeatured, setSectionFeatured] = useState(
    article?.sectionFeatured ?? false,
  );
  const [breaking, setBreaking] = useState(article?.breaking ?? false);
  const [opinion, setOpinion] = useState(article?.opinion ?? false);
  const [publication, setPublication] = useState<PublicationScope>(() => {
    if (!article) return "both";
    if (article.showOnHome && article.showInSection) return "both";
    if (article.showOnHome) return "home";
    if (article.showInSection) return "section";
    return "hidden";
  });
  const [blocks, setBlocks] = useState<NewsBlock[]>(
    parsed.length > 0 ? parsed : [paragraphBlock("")],
  );

  const [aiInput, setAiInput] = useState("");
  const [aiSources, setAiSources] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiNotice, setAiNotice] = useState("");

  const body = serializeNewsBody({ v: 1, blocks });

  function updateBlock(id: string, patch: Record<string, unknown>) {
    setBlocks((current) =>
      current.map((block) =>
        block.id === id ? ({ ...block, ...patch } as NewsBlock) : block,
      ),
    );
  }

  function moveBlock(id: string, direction: -1 | 1) {
    setBlocks((current) => {
      const index = current.findIndex((block) => block.id === id);
      const target = index + direction;
      if (index === -1 || target < 0 || target >= current.length) return current;

      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function removeBlock(id: string) {
    setBlocks((current) => {
      const next = current.filter((block) => block.id !== id);
      return next.length > 0 ? next : [paragraphBlock("")];
    });
  }

  async function handleGenerate() {
    const trimmed = aiInput.trim();
    if (!trimmed || aiLoading) return;

    setAiLoading(true);
    setAiError("");
    setAiNotice("");

    try {
      const response = await fetch("/api/admin/redactar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: trimmed,
          sources: parseSourceLines(aiSources),
        }),
      });

      const data = (await response.json()) as AiDraft & { error?: string };

      if (!response.ok) {
        throw new Error(data.error || "No se pudo generar el borrador.");
      }

      if (!data.titulo || !data.cuerpo) {
        throw new Error("La IA devolvió un borrador incompleto. Probá de nuevo.");
      }

      setTitle(data.titulo);
      setVolanta(data.volanta?.trim() ?? "");
      setExcerpt(data.bajada ?? "");
      setSources(formatSourcesForForm(sanitizeSources(data.fuentes ?? [])));
      setCategory(
        CATEGORY_NAMES.includes(
          data.categoria as (typeof CATEGORY_NAMES)[number],
        )
          ? data.categoria
          : "Sociedad",
      );
      const generatedBlocks = plainTextToBlocks(data.cuerpo);
      setBlocks(generatedBlocks.length > 0 ? generatedBlocks : [paragraphBlock("")]);
      setAiNotice(
        "Borrador generado con título, volanta, fuentes, subtítulos e imágenes intercaladas. Revisá que las imágenes carguen, verificá los datos y completá las marcas de color antes de publicar.",
      );
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : "No se pudo generar el borrador.",
      );
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden border-2 border-navy bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-navy px-5 py-3 text-white">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 bg-brand" />
            <h2 className="font-serif text-lg font-bold tracking-tight">
              Redactar con IA
            </h2>
          </div>
          <span className="border border-white/25 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-white/70">
            Gemini
          </span>
        </div>

        <div className="p-5">
          <label htmlFor="ai-input" className={labelClass}>
            Pegá una URL de una noticia o tus apuntes
          </label>
          <textarea
            id="ai-input"
            value={aiInput}
            onChange={(event) => setAiInput(event.target.value)}
            rows={4}
            placeholder="https://… o contá en pocas líneas qué pasó, quiénes participaron y por qué importa."
            className={`${inputClass} mt-2 leading-relaxed`}
          />

          <label htmlFor="ai-sources" className={`${labelClass} mt-4`}>
            Fuentes adicionales (opcional)
          </label>
          <textarea
            id="ai-sources"
            value={aiSources}
            onChange={(event) => setAiSources(event.target.value)}
            rows={2}
            placeholder={"Una URL por línea. También podés escribir Título | https://…"}
            className={`${inputClass} mt-2 leading-relaxed`}
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
            La IA va a leer estas páginas y solo podrá citar enlaces reales de
            esta lista o de la memoria de fuentes.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={aiLoading || !aiInput.trim()}
              className="inline-flex items-center gap-2 bg-navy px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand disabled:cursor-wait disabled:opacity-50"
            >
              {aiLoading ? (
                <>
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-brand" />
                  Redactando…
                </>
              ) : (
                "Redactar con IA"
              )}
            </button>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              La IA completa título, bajada, categoría, cuerpo, subtítulos e
              imágenes intercaladas. Después podés editar todo.
            </p>
          </div>

          {aiError && (
            <p
              role="alert"
              className="mt-3 border-l-4 border-brand bg-brand/5 px-3 py-2 text-sm text-brand"
            >
              {aiError}
            </p>
          )}

          {aiNotice && (
            <p
              role="status"
              className="mt-3 border-l-4 border-emerald-600 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
            >
              {aiNotice}
            </p>
          )}
        </div>
      </section>

      <form action={formAction} className="space-y-6">
        {article && <input type="hidden" name="id" value={article.id} />}
        <input type="hidden" name="body" value={body} />

        {state.error && (
          <div
            role="alert"
            className="border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm text-brand"
          >
            {state.error}
          </div>
        )}

        <section className="border border-rule bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3 border-b border-rule pb-4">
            <h2 className="font-serif text-xl font-bold">Contenido</h2>
            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              Campos obligatorios
            </span>
          </div>

          <div className="mt-5 space-y-5">
            <Field
              label="Volanta"
              htmlFor="volanta"
              hint="Antetítulo de 2 a 5 palabras. Si la dejás vacía, la nota se muestra sin volanta."
            >
              <input
                id="volanta"
                name="volanta"
                type="text"
                maxLength={80}
                value={volanta}
                onChange={(event) => setVolanta(event.target.value)}
                placeholder="Por ejemplo: Reforma fiscal"
                className={inputClass}
              />
            </Field>

            <Field
              label="Título"
              htmlFor="title"
              hint="El título se usa para la portada, la sección y la URL de la nota."
            >
              <input
                id="title"
                name="title"
                type="text"
                required
                maxLength={180}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="La noticia en una línea"
                className={inputClass}
              />
            </Field>

            <Field
              label="Bajada"
              htmlFor="excerpt"
              hint="Un resumen de una o dos oraciones para acompañar el título."
            >
              <textarea
                id="excerpt"
                name="excerpt"
                required
                rows={3}
                maxLength={500}
                value={excerpt}
                onChange={(event) => setExcerpt(event.target.value)}
                placeholder="Qué pasó y por qué importa"
                className={inputClass}
              />
            </Field>

            <Field
              label="Fuentes de la nota"
              htmlFor="sources"
              hint="Una por línea. Formato: Título | https://… o solo la URL. Se muestran al final de la nota como enlaces clicables."
            >
              <textarea
                id="sources"
                name="sources"
                rows={3}
                value={sources}
                onChange={(event) => setSources(event.target.value)}
                placeholder={"Título de la fuente | https://…\nhttps://…"}
                className={`${inputClass} leading-relaxed`}
              />
            </Field>
          </div>
        </section>

        <section className="border border-rule bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
            <div>
              <h2 className="font-serif text-xl font-bold">Cuerpo y recursos</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                Armá la nota por bloques. Podés insertar tablas, imágenes
                intermedias, citas y separadores donde quieras.
              </p>
            </div>
            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              {blocks.length} {blocks.length === 1 ? "bloque" : "bloques"}
            </span>
          </div>

          <div className="mt-5 space-y-4">
            {blocks.map((block, index) => (
              <div
                key={block.id}
                className="border border-rule bg-paper/60 p-3 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2">
                  <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-brand">
                    {index + 1}. {BLOCK_LABELS[block.type]}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveBlock(block.id, -1)}
                      disabled={index === 0}
                      className={smallButtonClass}
                      aria-label="Mover bloque hacia arriba"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(block.id, 1)}
                      disabled={index === blocks.length - 1}
                      className={smallButtonClass}
                      aria-label="Mover bloque hacia abajo"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(block.id)}
                      className={`${smallButtonClass} hover:border-brand hover:text-brand`}
                      aria-label="Eliminar bloque"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  {block.type === "paragraph" && (
                    <>
                      <textarea
                        value={block.text}
                        onChange={(event) =>
                          updateBlock(block.id, { text: event.target.value })
                        }
                        rows={5}
                        placeholder="Escribí un párrafo…"
                        className={`${inputClass} leading-relaxed`}
                      />
                      <MarkupHint />
                    </>
                  )}

                  {block.type === "heading" && (
                    <input
                      type="text"
                      value={block.text}
                      onChange={(event) =>
                        updateBlock(block.id, { text: event.target.value })
                      }
                      placeholder="Un subtítulo que ordene la lectura"
                      className={inputClass}
                    />
                  )}

                  {block.type === "quote" && (
                    <div className="space-y-2">
                      <textarea
                        value={block.text}
                        onChange={(event) =>
                          updateBlock(block.id, { text: event.target.value })
                        }
                        rows={3}
                        placeholder="La cita textual…"
                        className={`${inputClass} leading-relaxed`}
                      />
                      <input
                        type="text"
                        value={block.attribution ?? ""}
                        onChange={(event) =>
                          updateBlock(block.id, {
                            attribution: event.target.value,
                          })
                        }
                        placeholder="Quién lo dijo (opcional)"
                        className={inputClass}
                      />
                    </div>
                  )}

                  {block.type === "image" && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={block.src}
                        onChange={(event) =>
                          updateBlock(block.id, { src: event.target.value })
                        }
                        list="block-image-options"
                        placeholder="/images/economia.jpg o https://…"
                        className={inputClass}
                      />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={block.alt}
                          onChange={(event) =>
                            updateBlock(block.id, { alt: event.target.value })
                          }
                          placeholder="Texto alternativo"
                          className={inputClass}
                        />
                        <input
                          type="text"
                          value={block.caption ?? ""}
                          onChange={(event) =>
                            updateBlock(block.id, {
                              caption: event.target.value,
                            })
                          }
                          placeholder="Epígrafe (opcional)"
                          className={inputClass}
                        />
                      </div>
                      <label className="block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600">
                        Ubicación
                        <select
                          value={block.size}
                          onChange={(event) =>
                            updateBlock(block.id, { size: event.target.value })
                          }
                          className={`${inputClass} mt-1`}
                        >
                          <option value="full">
                            Ancho completo del texto
                          </option>
                          <option value="wide">
                            Más ancha, sobresale del texto
                          </option>
                          <option value="inset">
                            Angosta, centrada en el texto
                          </option>
                        </select>
                      </label>
                    </div>
                  )}

                  {block.type === "table" && (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={block.caption ?? ""}
                        onChange={(event) =>
                          updateBlock(block.id, { caption: event.target.value })
                        }
                        placeholder="Título o fuente de la tabla (opcional)"
                        className={inputClass}
                      />

                      <div className="overflow-x-auto border border-rule bg-white">
                        <table className="w-full min-w-[32rem] border-collapse text-sm">
                          <thead>
                            <tr className="bg-navy text-white">
                              {block.headers.map((header, columnIndex) => (
                                <th
                                  key={columnIndex}
                                  className="border border-white/15 p-1"
                                >
                                  <input
                                    type="text"
                                    value={header}
                                    onChange={(event) => {
                                      const headers = [...block.headers];
                                      headers[columnIndex] = event.target.value;
                                      updateBlock(block.id, { headers });
                                    }}
                                    placeholder={`Columna ${columnIndex + 1}`}
                                    className="w-full bg-transparent px-2 py-1 text-xs text-white placeholder:text-white/50 focus:outline-none"
                                  />
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, rowIndex) => (
                              <tr key={rowIndex}>
                                {block.headers.map((_, cellIndex) => (
                                  <td
                                    key={cellIndex}
                                    className="border border-rule p-1"
                                  >
                                    <input
                                      type="text"
                                      value={row[cellIndex] ?? ""}
                                      onChange={(event) => {
                                        const rows = block.rows.map(
                                          (currentRow, currentRowIndex) =>
                                            currentRowIndex === rowIndex
                                              ? currentRow.map(
                                                  (cell, currentCellIndex) =>
                                                    currentCellIndex ===
                                                    cellIndex
                                                      ? event.target.value
                                                      : cell,
                                                )
                                              : currentRow,
                                        );
                                        updateBlock(block.id, { rows });
                                      }}
                                      className="w-full px-2 py-1 text-xs text-ink focus:outline-none"
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const headers = [
                              ...block.headers,
                              `Columna ${block.headers.length + 1}`,
                            ];
                            const rows = block.rows.map((row) => [...row, ""]);
                            updateBlock(block.id, { headers, rows });
                          }}
                          className={smallButtonClass}
                        >
                          + Columna
                        </button>
                        <button
                          type="button"
                          disabled={block.headers.length <= 1}
                          onClick={() => {
                            const headers = block.headers.slice(0, -1);
                            const rows = block.rows.map((row) =>
                              row.slice(0, -1),
                            );
                            updateBlock(block.id, { headers, rows });
                          }}
                          className={smallButtonClass}
                        >
                          − Columna
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, {
                              rows: [
                                ...block.rows,
                                block.headers.map(() => ""),
                              ],
                            })
                          }
                          className={smallButtonClass}
                        >
                          + Fila
                        </button>
                        <button
                          type="button"
                          disabled={block.rows.length <= 1}
                          onClick={() =>
                            updateBlock(block.id, {
                              rows: block.rows.slice(0, -1),
                            })
                          }
                          className={smallButtonClass}
                        >
                          − Fila
                        </button>
                      </div>
                    </div>
                  )}

                  {block.type === "list" && (
                    <div className="space-y-2">
                      <textarea
                        value={block.items.join("\n")}
                        onChange={(event) =>
                          updateBlock(block.id, {
                            items: event.target.value.split("\n"),
                          })
                        }
                        rows={4}
                        placeholder="Un ítem por línea"
                        className={`${inputClass} leading-relaxed`}
                      />
                      <label className="flex items-center gap-2 text-xs text-zinc-600">
                        <input
                          type="checkbox"
                          checked={block.ordered ?? false}
                          onChange={(event) =>
                            updateBlock(block.id, {
                              ordered: event.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-brand"
                        />
                        Numerada
                      </label>
                    </div>
                  )}

                  {block.type === "divider" && (
                    <p className="py-2 text-center text-[11px] uppercase tracking-[0.16em] text-zinc-400">
                      — separador visual —
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <datalist id="block-image-options">
            {IMAGE_OPTIONS.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>

          <div className="mt-5 border-t border-rule pt-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">
              Agregar bloque
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  "paragraph",
                  "heading",
                  "quote",
                  "image",
                  "table",
                  "list",
                  "divider",
                ] as NewsBlock["type"][]
              ).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() =>
                    setBlocks((current) => [...current, createBlock(type)])
                  }
                  className="border border-rule bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-zinc-600 transition-colors hover:border-brand hover:text-brand"
                >
                  + {BLOCK_LABELS[type]}
                </button>
              ))}
            </div>
          </div>
        </section>

        <ImpactPanel
          values={{ title, excerpt, body, image, category, breaking }}
        />

        <section className="border border-rule bg-white p-5 shadow-sm sm:p-6">
          <div className="border-b border-rule pb-4">
            <h2 className="font-serif text-xl font-bold">Publicación</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
              Elegí si la nota va a portada, a su sección, a ambas o queda
              guardada sin publicar.
            </p>
          </div>

          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {PUBLICATION_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-start gap-3 border px-4 py-3 transition-colors ${
                  publication === option.value
                    ? "border-brand bg-brand/5"
                    : "border-rule bg-paper hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="publication"
                  value={option.value}
                  checked={publication === option.value}
                  onChange={() => setPublication(option.value)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
                />
                <span>
                  <span className="block text-sm font-semibold text-ink">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-zinc-500">
                    {option.description}
                  </span>
                </span>
              </label>
            ))}
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Categoría" htmlFor="category">
              <select
                id="category"
                name="category"
                required
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={inputClass}
              >
                {CATEGORY_NAMES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Autor" htmlFor="author">
              <input
                id="author"
                name="author"
                type="text"
                required
                maxLength={80}
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                className={inputClass}
              />
            </Field>

            <Field
              label="Fecha y hora"
              htmlFor="publishedAt"
              hint="Se interpreta en horario de Argentina (UTC-3)."
            >
              <input
                id="publishedAt"
                name="publishedAt"
                type="datetime-local"
                required
                value={publishedAt}
                onChange={(event) => setPublishedAt(event.target.value)}
                className={inputClass}
              />
            </Field>

            <Field
              label="Imagen principal"
              htmlFor="image"
              hint="Ruta local dentro de /public o URL completa de una imagen."
            >
              <input
                id="image"
                name="image"
                type="text"
                required
                list="news-image-options"
                value={image}
                onChange={(event) => setImage(event.target.value)}
                className={inputClass}
              />
              <datalist id="news-image-options">
                {IMAGE_OPTIONS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </Field>
          </div>

          <div className="mt-6 space-y-3 border-t border-rule pt-5">
            <FlagField
              name="featured"
              label="Nota principal de portada"
              description="Abre la portada de Celiad. Solo puede haber una nota principal de portada a la vez."
              checked={featured}
              onChange={setFeatured}
            />
            <FlagField
              name="sectionFeatured"
              label="Nota principal de la sección"
              description="Aparece primero como apertura de su categoría. Solo puede haber una por sección."
              checked={sectionFeatured}
              onChange={setSectionFeatured}
            />
            <FlagField
              name="breaking"
              label="Último momento"
              description="Se muestra con alerta durante 24 horas desde la publicación. Después de ese plazo deja de aparecer automáticamente."
              checked={breaking}
              onChange={setBreaking}
            />
            <FlagField
              name="opinion"
              label="Opinión"
              description="Se publica en Opinión y en el bloque de firmas de la portada. No compite como principal ni como último momento."
              checked={opinion}
              onChange={setOpinion}
            />
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/admin"
            className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
          >
            ← Cancelar y volver
          </Link>
          <SubmitButton
            label={article ? "Guardar cambios" : "Publicar noticia"}
          />
        </div>
      </form>
    </div>
  );
}
