/**
 * Enlace "Compartir en X" compartido por la barra de la nota y el feed
 * `/rss-x.xml`, para que el texto y la URL sean exactamente los mismos en
 * ambos lugares.
 */

export type XSharePayload = {
  text: string;
  url: string;
  href: string;
};

export function buildXShareLink({
  title,
  url,
}: {
  title: string;
  url: string;
}): XSharePayload {
  const text = title;
  const href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    text,
  )}&url=${encodeURIComponent(url)}`;

  return { text, url, href };
}
