import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { formatLongDate, getDateKey } from "./format";
import type { NewsArticle } from "./news-types";
import type { Subscriber } from "./subscribers";

const DATA_DIR = path.join(process.cwd(), "data");
const CAMPAIGNS_FILE = path.join(DATA_DIR, "newsletter-campaigns.json");
const MAX_ARTICLES_PER_EMAIL = 6;

let writeQueue: Promise<void> = Promise.resolve();
let sendQueue: Promise<unknown> = Promise.resolve();

export type NewsletterCampaignMode = "email" | "local";

export type NewsletterCampaign = {
  id: string;
  subject: string;
  sentAt: string;
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  mode: NewsletterCampaignMode;
  articleIds: string[];
  articleTitles: string[];
};

export type SendNewsletterInput = {
  subject: string;
  intro: string;
  articles: NewsArticle[];
  subscribers: Subscriber[];
};

export type SendNewsletterResult =
  | { status: "sent"; campaign: NewsletterCampaign }
  | { status: "already-sent"; campaign: NewsletterCampaign }
  | { status: "failed"; error: string };

function sortByDateDesc(campaigns: NewsletterCampaign[]) {
  return [...campaigns].sort(
    (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime(),
  );
}

async function readAll() {
  try {
    const raw = await fs.readFile(CAMPAIGNS_FILE, "utf8");
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NewsletterCampaign[]) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function writeAll(campaigns: NewsletterCampaign[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    CAMPAIGNS_FILE,
    `${JSON.stringify(campaigns, null, 2)}\n`,
    "utf8",
  );
}

async function appendCampaign(campaign: NewsletterCampaign) {
  const run = async () => {
    const campaigns = await readAll();
    campaigns.push(campaign);
    await writeAll(campaigns);
  };

  const result = writeQueue.then(run, run);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  await result;
}

export async function getNewsletterCampaigns() {
  return sortByDateDesc(await readAll());
}

export async function getTodayCampaign() {
  const campaigns = await readAll();
  const today = getDateKey(new Date());

  return (
    campaigns.find((campaign) => getDateKey(campaign.sentAt) === today) ?? null
  );
}

export function getNewsletterConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim() || "";
  const from = process.env.NEWSLETTER_FROM_EMAIL?.trim() || "";
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000"
  ).replace(/\/+$/, "");

  return {
    apiKey,
    from,
    siteUrl,
    configured: Boolean(apiKey && from),
  };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeText(value: string) {
  return value.replace(/\r/g, "").trim();
}

function buildEmailContent(input: {
  subject: string;
  intro: string;
  articles: NewsArticle[];
  subscriber: Subscriber;
  siteUrl: string;
  sentAt: string;
}) {
  const { subject, intro, articles, subscriber, siteUrl, sentAt } = input;
  const dateLabel = formatLongDate(sentAt);
  const unsubscribeUrl = `${siteUrl}/newsletters/baja/${subscriber.id}`;

  const articlesHtml = articles
    .map((article) => {
      const url = `${siteUrl}/noticias/${article.slug}`;

      return `
        <tr>
          <td style="padding:0 0 22px 0;">
            <p style="margin:0 0 5px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#c8102e;font-weight:bold;">
              ${escapeHtml(article.category)}
            </p>
            <h2 style="margin:0 0 7px 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.25;color:#1a1a1a;">
              <a href="${url}" style="color:#1a1a1a;text-decoration:none;">${escapeHtml(article.title)}</a>
            </h2>
            <p style="margin:0 0 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#52525b;">
              ${escapeHtml(article.excerpt)}
            </p>
            <a href="${url}" style="font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:bold;color:#c8102e;text-decoration:none;">
              Leer la nota →
            </a>
          </td>
        </tr>
      `;
    })
    .join("");

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4efe5;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4efe5;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background-color:#ffffff;border-top:4px solid #c8102e;">
            <tr>
              <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #e5e0d6;">
                <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:32px;font-weight:bold;letter-spacing:-1.5px;color:#e20d32;">
                  CELIAD<span style="color:#1a1a1a;">.</span>
                </p>
                <p style="margin:8px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:#71717a;">
                  La mañana de Celiad · ${escapeHtml(dateLabel)}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 10px 32px;">
                <h1 style="margin:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.2;color:#1a1a1a;">
                  ${escapeHtml(subject)}
                </h1>
                ${
                  intro
                    ? `<p style="margin:0 0 24px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:#3f3f46;">${escapeHtml(
                        intro,
                      ).replace(/\n/g, "<br />")}</p>`
                    : ""
                }
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${articlesHtml}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 30px 32px;border-top:1px solid #e5e0d6;">
                <p style="margin:0 0 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#71717a;">
                  Recibís este correo porque te suscribiste al newsletter de Celiad.
                </p>
                <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#71717a;">
                  <a href="${unsubscribeUrl}" style="color:#c8102e;text-decoration:underline;">Darme de baja</a>
                  ·
                  <a href="${siteUrl}" style="color:#c8102e;text-decoration:underline;">Visitar Celiad</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    "CELIAD.",
    `La mañana de Celiad · ${dateLabel}`,
    "",
    subject,
    "",
    escapeText(intro),
    "",
    ...articles.map(
      (article) =>
        `${article.category.toUpperCase()}\n${article.title}\n${article.excerpt}\n${siteUrl}/noticias/${article.slug}\n`,
    ),
    "Recibís este correo porque te suscribiste al newsletter de Celiad.",
    `Darme de baja: ${unsubscribeUrl}`,
  ].join("\n");

  return { html, text };
}

async function sendEmailWithResend(input: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: input.from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Resend respondió ${response.status}: ${detail.slice(0, 240)}`,
    );
  }
}

async function sendInternal(
  input: SendNewsletterInput,
): Promise<SendNewsletterResult> {
  const existing = await getTodayCampaign();
  if (existing) {
    return { status: "already-sent", campaign: existing };
  }

  if (input.subscribers.length === 0) {
    return { status: "failed", error: "No hay suscriptores para enviar." };
  }

  const articles = input.articles.slice(0, MAX_ARTICLES_PER_EMAIL);
  if (articles.length === 0) {
    return { status: "failed", error: "No hay noticias seleccionadas." };
  }

  const config = getNewsletterConfig();
  const sentAt = new Date().toISOString();
  let deliveredCount = 0;
  let failedCount = 0;

  if (config.configured) {
    for (const subscriber of input.subscribers) {
      const { html, text } = buildEmailContent({
        subject: input.subject,
        intro: input.intro,
        articles,
        subscriber,
        siteUrl: config.siteUrl,
        sentAt,
      });

      try {
        await sendEmailWithResend({
          apiKey: config.apiKey,
          from: config.from,
          to: subscriber.email,
          subject: input.subject,
          html,
          text,
        });
        deliveredCount += 1;
      } catch (error) {
        failedCount += 1;
        console.error(
          `No se pudo enviar el newsletter a ${subscriber.email}`,
          error,
        );
      }
    }

    if (deliveredCount === 0) {
      return {
        status: "failed",
        error:
          "No se pudo entregar el correo a ningún suscriptor. Revisá la configuración de Resend.",
      };
    }
  }

  const campaign: NewsletterCampaign = {
    id: randomUUID(),
    subject: input.subject,
    sentAt,
    recipientCount: input.subscribers.length,
    deliveredCount,
    failedCount,
    mode: config.configured ? "email" : "local",
    articleIds: articles.map((article) => article.id),
    articleTitles: articles.map((article) => article.title),
  };

  await appendCampaign(campaign);
  return { status: "sent", campaign };
}

/**
 * Serializa los envíos para que dos solicitudes simultáneas no puedan superar
 * el límite de un newsletter por día.
 */
export function sendDailyNewsletter(input: SendNewsletterInput) {
  const run = () => sendInternal(input);
  const result = sendQueue.then(run, run);
  sendQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
