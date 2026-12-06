/**
 * Autorización de las rutas cron.
 *
 * En producción hay que definir `CRON_SECRET`: Vercel lo envía como
 * `Authorization: Bearer <secreto>` en cada ejecución programada. Para pruebas
 * locales también se acepta el encabezado `x-cron-secret`.
 *
 * Si no hay secreto configurado, las rutas solo se aceptan desde localhost.
 * Nunca se deja abierta una ruta que publica notas y consume IA en un dominio
 * público por olvidar una variable de entorno.
 */
export function isCronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const authorization = request.headers.get("authorization")?.trim() ?? "";
  const headerSecret = request.headers.get("x-cron-secret")?.trim() ?? "";

  if (!secret) {
    try {
      const hostname = new URL(request.url).hostname;
      return (
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname === "::1" ||
        hostname === "[::1]"
      );
    } catch {
      return false;
    }
  }

  return (
    authorization === `Bearer ${secret}` ||
    (headerSecret.length > 0 && headerSecret === secret)
  );
}
