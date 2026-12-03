/**
 * Redes sociales de Celiad.
 *
 * Podés cambiar los enlaces desde `.env.local` sin tocar el código:
 *
 *   NEXT_PUBLIC_SOCIAL_X=https://x.com/tu-cuenta
 *   NEXT_PUBLIC_SOCIAL_INSTAGRAM=https://instagram.com/tu-cuenta
 *   NEXT_PUBLIC_SOCIAL_YOUTUBE=https://youtube.com/@tu-cuenta
 *
 * Reiniciá el servidor de desarrollo después de guardar los cambios.
 * Si una variable queda vacía, se usa el enlace de respaldo de este archivo.
 */
export const SOCIAL_LINKS = {
  x: process.env.NEXT_PUBLIC_SOCIAL_X?.trim() || "https://x.com/celiad",
  instagram:
    process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM?.trim() ||
    "https://instagram.com/celiad",
  youtube:
    process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE?.trim() ||
    "https://youtube.com/@celiad",
} as const;
