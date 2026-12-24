import { boardEnabled } from '@/lib/board/flag'
import { tradesEnabled } from '@/lib/trades/flag'

type Env = Record<string, string | undefined>

/** Lo que usa los avisos en vivo (`GET /api/en-vivo`): el tablero y los intercambios de almas. */
export const liveUsed = (env: Env): boolean => boardEnabled(env) || tradesEnabled(env)

/**
 * Los avisos en vivo existen con cualquiera de los dos. `LIVE_DISABLED=1` apaga solo el canal: el
 * tablero y los intercambios siguen igual, y se ponen al día al recargar.
 */
export const liveEnabled = (env: Env): boolean => liveUsed(env) && env.LIVE_DISABLED?.trim() !== '1'
