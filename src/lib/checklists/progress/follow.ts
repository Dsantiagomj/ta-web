// Cómo siguen las islas el progreso del navegador (SA-44). Ninguna guarda su propia copia: cada
// una abre una vista (`followProgress`), que se pone al día sola cuando el progreso cambia aquí
// (otra isla, la sincronización, el cambio de personaje), en otra pestaña o mientras la página
// dormía en la caché de atrás, y que para escribir vuelve a leer lo guardado. Así una isla no
// puede devolver al navegador algo que ya no está en él.
import { PROGRESS_EVENT } from '@/lib/browser-storage/keys'
import { readText } from '@/lib/browser-storage/storage'
import { changedEntries } from '@/lib/progress-sync/entries'
import { enqueue, readState } from '@/lib/progress-sync/queue'

import { readCharacters } from './character'
import { rescueMarks, watchWrites } from './clash'
import { afterCurrent } from './clock'
import {
  PROGRESS_KEY,
  commitProgress,
  parseProgress,
  saveProgress,
  tellUnsaved,
  type Progress,
  type ProgressStorage,
} from './store'

/** Avisa cuando el progreso pudo cambiar, venga de donde venga. Devuelve cómo dejar de escuchar. */
export function onProgressChange(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== PROGRESS_KEY && event.key !== null) return
    rescueMarks()
    listener()
  }
  // Una página que vuelve de la caché de atrás no recibió los avisos de las demás pestañas.
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) listener()
  }
  window.addEventListener(PROGRESS_EVENT, listener)
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', onPageShow)
  return () => {
    window.removeEventListener(PROGRESS_EVENT, listener)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', onPageShow)
  }
}

/** Un cambio del progreso. `now`: la hora con la que se escribe lo que se marca o se desmarca. */
export type ProgressChange = (current: Progress, now: number) => Progress

/**
 * Con el reloj por detrás de `capturedAt`, lo que se marca parecería ya enviado y ni la próxima carga
 * ni cerrar sesión lo verían: entra en la cola desde aquí. Con el sincronizador en marcha ya está en
 * ella; sin él (sin red al cargar) o durante un cambio de personaje, no. `false` si no cupo.
 */
const queueBehind = (storage: ProgressStorage, before: Progress, after: Progress) =>
  enqueue(storage, changedEntries(before, after))

export interface ProgressView {
  /** El progreso de ahora: el mismo objeto mientras nada cambie. */
  readonly progress: Progress
  /** Lee lo guardado, sin avisar, para decidir con lo último. `true` si había cambiado. */
  refresh(): boolean
  /**
   * La única forma de escribir: `change` recibe lo que hay guardado en ese momento, y devolverlo
   * tal cual es no cambiar nada. `false` si el navegador no dejó leer lo guardado o escribirlo.
   * Lo que se marca lleva la hora que recibe `change`, nunca `Date.now()`; si la clave ya tenía una
   * posterior, la vista la adelanta (clock.ts).
   */
  update(change: ProgressChange): boolean
  /**
   * Cambia lo que se ve sin guardarlo ni enviarlo: lo deducido con un personaje que no guarda, o lo
   * antiguo que no cabe al traerlo. Entra con el siguiente `update` que quepa.
   */
  show(change: ProgressChange): void
  stop(): void
}

/**
 * Sigue el progreso de `storage`. `onChange` avisa de lo que cambia otro, no de los `update` de
 * esta vista. Con `keepUnsaved`, lo que no cupo en el navegador sigue a la vista mientras la
 * página esté abierta y no cambien lo guardado ni el personaje (las checklists), y con sesión va
 * a la cuenta igual; sin él, no pasó nada.
 */
export function followProgress(
  storage: ProgressStorage,
  onChange: () => void,
  { keepUnsaved = false }: { keepUnsaved?: boolean } = {},
): ProgressView {
  watchWrites()
  let text = readText(storage, PROGRESS_KEY)
  let progress = parseProgress(text ?? null)
  let writing = false
  /** De qué personaje es lo que se ve sin haber cabido; `null` si todo está guardado. */
  let unsavedOf: { id: string | undefined } | null = null
  const active = () => readCharacters(storage)?.active
  const refresh = () => {
    const now = readText(storage, PROGRESS_KEY)
    // Si el navegador no deja leer, no ha cambiado nada: vaciarlo borraría lo guardado al escribir.
    if (now === undefined) return false
    // Otro personaje puede tener guardado justo lo mismo: lo que no cupo no pasa a él.
    if (now === text && (!unsavedOf || unsavedOf.id === active())) return false
    text = now
    unsavedOf = null
    progress = parseProgress(now)
    return true
  }
  const stop = onProgressChange(() => {
    if (!writing && refresh()) onChange()
  })
  return {
    get progress() {
      return progress
    },
    refresh,
    update(change) {
      refresh()
      const now = Date.now()
      const before = progress
      const changed = change(before, now)
      if (changed === before) return true
      let next = afterCurrent(before, changed, now)
      const { profile, capturedAt = 0 } = readState(storage)
      let saved = false
      writing = true
      try {
        // Los dos guardados van juntos: si otra isla escribiera al enterarse del primero, el segundo
        // ya no podría ir encima, y lo marcado no saldría hacia la cuenta.
        commitProgress(() => {
          // Solo encima de lo que esta vista leyó: sin haberlo leído, `next` no lo lleva.
          if (text !== undefined && readText(storage, PROGRESS_KEY) === text) {
            const written = saveProgress(storage, next)
            saved = written !== null
            if (written !== null) text = written
            else if (keepUnsaved) tellUnsaved(storage, text, next)
          }
          if (!saved) return
          if (!profile || capturedAt < now || queueBehind(storage, before, next)) return
          // Ni en la cola: su propia hora pasa la de lo ya apuntado, y así la próxima carga la ve.
          const later = afterCurrent(before, changed, now, readState(storage).capturedAt)
          const moved = readText(storage, PROGRESS_KEY) === text && saveProgress(storage, later)
          if (!moved) return
          next = later
          text = moved
        })
      } finally {
        writing = false
      }
      if (saved || keepUnsaved) progress = next
      unsavedOf = saved || !keepUnsaved ? null : { id: active() }
      // Otra isla pudo escribir encima al enterarse: lo suyo también se ve.
      if (saved && refresh()) onChange()
      return saved
    },
    show(change) {
      const next = change(progress, Date.now())
      if (next === progress) return
      progress = next
      unsavedOf ??= { id: active() }
    },
    stop,
  }
}
