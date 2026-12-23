import { boardEnabled } from '@/lib/board/flag'

type Env = Record<string, string | undefined>

/**
 * Los avisos en vivo (`GET /api/en-vivo`) existen con el tablero, lo único que hoy los usa.
 * `LIVE_DISABLED=1` apaga solo el canal: el tablero sigue igual, y se pone al día al recargar.
 */
export const liveEnabled = (env: Env): boolean =>
  boardEnabled(env) && env.LIVE_DISABLED?.trim() !== '1'
