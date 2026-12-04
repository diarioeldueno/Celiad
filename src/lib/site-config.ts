/**
 * Redes sociales de Celiad.
 *
 * Podés cambiar los enlaces desde `.env.local` sin tocar el código:
 *
 *   NEXT_PUBLIC_SOCIAL_X=https://x.com/tu-cuenta
 *   NEXT_PUBLIC_SOCIAL_INSTAGRAM=https://instagram.com/tu-cuenta
 *
 * YouTube todavía no tiene canal público: se muestra deshabilitado con el
 * aviso "Próximamente".
 */
export const SOCIAL_LINKS = {
  x: process.env.NEXT_PUBLIC_SOCIAL_X?.trim() || "https://x.com/CeliadOnline",
  instagram:
    process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM?.trim() ||
    "https://instagram.com/celiadonline",
} as const;
