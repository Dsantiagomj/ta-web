import { membersEnabled } from '@/lib/members/flags'

type Env = Record<string, string | undefined>

/**
 * El tablero de anuncios (C1) se construye en varios cambios y un release puede salir entre dos.
 * Sin `BOARD_ENABLED=1`, o con las cuentas apagadas, no existe: sus rutas responden 404 y el
 * sitio y el panel no lo nombran.
 */
export const boardEnabled = (env: Env): boolean =>
  membersEnabled(env) && env.BOARD_ENABLED?.trim() === '1'
