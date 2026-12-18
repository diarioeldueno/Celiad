type JsonLdProps = {
  data: unknown;
};

/**
 * Inserta JSON-LD escapando `<` para que el contenido no pueda cerrar el
 * `<script>` antes de tiempo.
 */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
