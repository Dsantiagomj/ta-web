import { membersEnabled } from '@/lib/members/flags'

type Env = Record<string, string | undefined>

/**
 * El intercambio de almas (C2) se construye en varios cambios y un release puede salir entre dos.
 * Sin `TRADES_ENABLED=1`, o con las cuentas apagadas, no existe: sus rutas responden 404 y nada lo
 * nombra.
 */
export const tradesEnabled = (env: Env): boolean =>
  membersEnabled(env) && env.TRADES_ENABLED?.trim() === '1'
