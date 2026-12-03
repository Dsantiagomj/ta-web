import { after } from 'next/server'
import type { Endpoint } from 'payload'

import { isAdminUser } from '../collections/editorial-access'
import { revalidateGameData } from '../collections/revalidate-guides'
import { REFRESH_ENDPOINT_PATH } from '../lib/game-data/refresh-run-values'
import { startGameDataRefresh, type StartRefreshResult } from '../lib/game-data/refresh-runs'

// POST /api/game-data/refresh: el botón «Traer ahora» de «Refrescos de datos». Solo un
// administrador. Responde en cuanto el refresco está apuntado y lo deja corriendo en este
// proceso: tarda unos minutos y su fila dice cómo acabó. Si ya hay uno en marcha (la tarea
// semanal u otro clic), no empieza otro.
//
// Al acabar caduca las páginas que enseñan datos del juego: la caché de datos dura un día
// (src/lib/site/data-cache.ts) y el refresco escribe sin cuenta, así que ningún hook lo hace.
// Va en after(): Next solo aplica un revalidateTag hecho dentro de la petición o de su after.

type UserLike = { id: number | string; role?: string | null } | null | undefined

function json(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function gameDataRefreshResponse({
  user,
  start,
  afterResponse = () => {},
}: {
  user: UserLike
  start: (userId: number) => Promise<StartRefreshResult>
  /** Deja un trabajo para después de responder (after de Next). */
  afterResponse?: (work: () => Promise<void>) => void
}): Promise<Response> {
  if (!user) return json({ error: 'Inicia sesión en el panel.' }, 401)
  if (!isAdminUser(user)) {
    return json({ error: 'Solo una cuenta de administrador puede traer los datos.' }, 403)
  }
  const result = await start(Number(user.id))
  if (result.status === 'busy') {
    return json({ error: 'Ya hay uno en marcha.', startedAt: result.running.startedAt }, 409)
  }
  // `done` nunca rechaza: un fallo queda apuntado en la fila del refresco.
  afterResponse(async () => {
    await result.done
    revalidateGameData()
  })
  return json({ id: result.run.id, startedAt: result.run.startedAt }, 202)
}

export const gameDataRefreshEndpoint: Endpoint = {
  path: REFRESH_ENDPOINT_PATH,
  method: 'post',
  handler: (req) =>
    gameDataRefreshResponse({
      user: req.user,
      afterResponse: after,
      start: (userId) =>
        startGameDataRefresh(req.payload, {
          trigger: 'panel',
          requestedBy: userId,
          log: (message) => req.payload.logger.info(message),
        }),
    }),
}
