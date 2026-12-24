/** Lo que lleva un miembro, o depende de quién mira, no se guarda en ninguna caché. */
export const NO_STORE = 'private, no-store'

/** Una respuesta que no se guarda en ninguna caché: vacía o con `body` en JSON. */
export function reply(
  status: number,
  body?: unknown,
  extra: Record<string, string> = {},
): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}
