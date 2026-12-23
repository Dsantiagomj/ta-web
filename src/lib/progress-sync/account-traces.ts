// Lo que una cuenta deja en el navegador además de su progreso (signout.ts): por dónde iba cada
// personaje, el paso y la letra de «Encima del juego», el correo que esperaba verificarse y las
// guías sin conexión. En un ordenador compartido lo leería la siguiente persona, así que se borra
// en cada salida que elige el miembro. Las tres pasan por signout.ts, para que ninguna se quede
// corta. Si la sesión caduca sola nadie eligió salir y aquí no se llega; pulsar «Cerrar sesión» con
// ella caducada sí es elegirlo (AGENTS.md, Members and progress).
import { readCharacters } from '@/lib/checklists/progress/character'
import { plannerKey } from '@/lib/planner/client/logic'
import { RESUME_KEY } from '@/lib/resume/record'

import { readState, type SyncStorage } from './queue'

/** `ta-encima:tamano`, `ta-encima:<slug>` y `ta-encima-agrandada`. */
const OVERLAY_PREFIX = 'ta-encima'
/** La clave de src/components/members/entrar/pending-email.ts, en `sessionStorage`. */
const PENDING_EMAIL_KEY = 'ta-web:entrar-correo'

/** Borra los rastros de la cuenta. Nunca lanza: con el almacenamiento bloqueado se sale igual. */
export async function forgetAccountTraces(): Promise<void> {
  try {
    const storage = window.localStorage
    for (const key of Object.keys(storage)) {
      if (key === RESUME_KEY || key.startsWith(OVERLAY_PREFIX)) storage.removeItem(key)
    }
    window.sessionStorage.removeItem(PENDING_EMAIL_KEY)
  } catch {
    // Sin acceso al almacenamiento no hay nada que borrar.
  }
  await import('@/lib/offline/start').then((m) => m.forgetThisDevice()).catch(() => {})
}

/**
 * Las claves del planificador de esta cuenta. Solo existen en este navegador, así que únicamente
 * se borran con la cuenta. Las de otros personajes son de otra cuenta que usó este navegador, y
 * la suelta solo es de esta si no tiene personajes. Hay que pedirlas antes de borrar
 * `ta-web:character`, que dice cuáles son los suyos.
 */
export function accountPlannerKeys(storage: SyncStorage): string[] {
  const list = readCharacters(storage)?.list ?? []
  if (list.length === 0) return [plannerKey(null)]
  const ids = new Set(list.map((character) => character.id))
  const bound = readState(storage).profile
  if (bound) ids.add(bound)
  return [...ids].map((id) => plannerKey(id))
}
