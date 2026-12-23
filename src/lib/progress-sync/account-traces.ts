// Lo que una cuenta deja en el navegador además de su progreso (signout.ts): por dónde iba cada
// personaje, el paso y la letra de «Encima del juego», lo que se escribía en el tablero, el correo que
// esperaba verificarse y las guías sin conexión. En un ordenador compartido lo leería la siguiente persona, así que se borra
// en cada salida que elige el miembro. Las tres pasan por signout.ts, para que ninguna se quede
// corta, y si ese código no carga llaman a esto, que va con el botón. Si la sesión caduca sola,
// nadie eligió salir y aquí no se llega; pulsar «Cerrar sesión» con ella caducada sí es elegirlo
// (AGENTS.md, Members and progress).
import { RESUME_KEY } from '@/lib/resume/record'

/** `ta-encima:tamano`, `ta-encima:<slug>` y `ta-encima-agrandada`. */
const OVERLAY_PREFIX = 'ta-encima'
/** La clave de src/components/members/entrar/pending-email.ts, en `sessionStorage`. */
const PENDING_EMAIL_KEY = 'ta-web:entrar-correo'
/** Los borradores, la vuelta al paso y el último aviso de src/components/board/. */
const BOARD_PREFIX = 'ta-web:tablero-'

/** Borra los rastros de la cuenta. Nunca lanza: con el almacenamiento bloqueado se sale igual. */
export async function forgetAccountTraces(): Promise<void> {
  try {
    const storage = window.localStorage
    for (const key of Object.keys(storage)) {
      if (key === RESUME_KEY || key.startsWith(OVERLAY_PREFIX) || key.startsWith(BOARD_PREFIX)) {
        storage.removeItem(key)
      }
    }
    const session = window.sessionStorage
    for (const key of Object.keys(session)) {
      if (key === PENDING_EMAIL_KEY || key.startsWith(BOARD_PREFIX)) session.removeItem(key)
    }
  } catch {
    // Sin acceso al almacenamiento no hay nada que borrar.
  }
  await import('@/lib/offline/start').then((m) => m.forgetThisDevice()).catch(() => {})
}
