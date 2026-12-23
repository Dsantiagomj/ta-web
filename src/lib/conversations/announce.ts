// Avisar en vivo de que algo cambió en una conversación (src/lib/live/hub.ts). Quién se entera lo
// decide cada una: la del tablero y la de los intercambios.
import { captureException } from '@sentry/nextjs'

import { anyoneConnected, tell, type LiveChange } from '@/lib/live/hub'

/**
 * Prepara el aviso y devuelve cómo mandarlo, con la escritura ya confirmada. Sin nadie conectado no
 * se pregunta nada, y un fallo no estropea la escritura, que ya está hecha: quien no se entere lo ve
 * al volver a entrar. `operation` es con lo que sale en Sentry.
 */
export async function announcer(
  change: LiveChange,
  audienceOf: () => Promise<string[]>,
  operation: string,
): Promise<() => void> {
  if (!anyoneConnected()) return () => {}
  try {
    const audience = await audienceOf()
    return () => tell(audience, change)
  } catch (error) {
    captureException(error, { tags: { operation } })
    return () => {}
  }
}
