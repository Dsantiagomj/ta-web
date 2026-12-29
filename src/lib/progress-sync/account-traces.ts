// Lo que una cuenta deja en el navegador además de su progreso (signout.ts): por dónde iba cada
// personaje, el paso y la letra de «Encima del juego», los ajustes de las checklists, la lista del
// Almanax, lo que se escribía en el tablero, el correo que esperaba verificarse y las guías sin
// conexión. En un ordenador compartido lo leería la siguiente persona, así que se borra en cada
// salida que elige el miembro. Las tres pasan por signout.ts, para que ninguna se quede corta, y si
// ese código no carga llaman a esto, que va con el botón. Si la sesión caduca sola, nadie eligió
// salir y aquí no se llega; pulsar «Cerrar sesión» con ella caducada sí es elegirlo (AGENTS.md,
// Members and progress).
import { BOARD_PREFIX } from '@/lib/browser-storage/board-keys'
import {
  ALMANAX_PLAN_KEY,
  CHECKLIST_SETTINGS_KEY,
  OVERLAY_PREFIX,
  PENDING_EMAIL_KEY,
  RESUME_KEY,
  SHARED_UNTIL_KEY,
} from '@/lib/browser-storage/keys'
import { localStore, removeKey, sessionStore, storedKeys } from '@/lib/browser-storage/storage'

/** Borra los rastros de la cuenta. Nunca lanza: con el almacenamiento bloqueado se sale igual. */
export async function forgetAccountTraces(): Promise<void> {
  const storage = localStore()
  for (const key of storedKeys(storage)) {
    if (
      key === RESUME_KEY ||
      key === CHECKLIST_SETTINGS_KEY ||
      key === ALMANAX_PLAN_KEY ||
      key === SHARED_UNTIL_KEY ||
      key.startsWith(OVERLAY_PREFIX) ||
      key.startsWith(BOARD_PREFIX)
    ) {
      removeKey(storage, key)
    }
  }
  const session = sessionStore()
  for (const key of storedKeys(session)) {
    if (key === PENDING_EMAIL_KEY || key.startsWith(BOARD_PREFIX)) removeKey(session, key)
  }
  await import('@/lib/offline/start').then((m) => m.forgetThisDevice()).catch(() => {})
}
