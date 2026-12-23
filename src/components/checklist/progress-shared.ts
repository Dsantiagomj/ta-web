// Lo que comparten el progreso de una checklist de pasos (progress-ui.ts) y el de una de almas
// (souls-ui.ts): localStorage en try/catch, el aviso de abajo, la copia de seguridad y los
// diálogos. Se carga con ellos, con import(), nunca con la isla.
import {
  backupFile,
  parseBackup,
  type Progress,
  type ProgressStorage,
} from '@/lib/checklists/progress/store'
import { progressState } from '@/lib/checklists/progress/state'

import { calendarDaysBetween, progressStrings as s } from './progress-strings'

/**
 * Escribe en la raíz de la checklist (`main.ck`) cómo va, `data-ck-state`: el huevo de la
 * cabecera se enciende solo con 'done'. Sin JavaScript, o antes de pintar, no hay atributo y
 * el huevo se queda apagado (checklist.css).
 */
export function paintProgressState(pct: number) {
  document.querySelector<HTMLElement>('main.ck')?.setAttribute('data-ck-state', progressState(pct))
}

/** Cuándo se descargó la última copia de seguridad. */
const BACKUP_AT_KEY = 'ta-web:backup-at'

/** localStorage en try/catch: sin él (modo privado, bloqueado) la página sigue sin guardar. */
export const safeStorage: ProgressStorage = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    window.localStorage.setItem(key, value)
  },
}

/**
 * Donde se lee y se guarda el progreso. Leer lanza si el navegador no deja: «no se pudo leer» no
 * puede parecer «no hay nada», o la siguiente marca borraría lo guardado (`writeProgress`).
 */
export const progressStorage: ProgressStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
}

/** Un diálogo del progreso por su nombre («backup», «reset»). */
export const progressDialog = (name: string) =>
  document.querySelector<HTMLDialogElement>(`[data-ck-dialog="${name}"]`)

/** Lo que el aviso deja hacer con un botón al lado del texto («Deshacer»). */
export interface ToastAction {
  label: string
  run: () => void
}

/**
 * El aviso de abajo (`data-ck-toast`): dice algo cinco segundos (más si es largo), con un botón si lleva
 * `action` (pulsarlo lo cierra); `hide` lo cierra ya y `clear` para su reloj.
 */
export function createToast(): {
  show: (text: string, action?: ToastAction) => void
  hide: () => void
  clear: () => void
} {
  const el = document.querySelector<HTMLElement>('[data-ck-toast]')
  let timer: ReturnType<typeof setTimeout> | undefined
  const hide = () => {
    clearTimeout(timer)
    if (el) el.hidden = true
  }
  const show = (text: string, action?: ToastAction) => {
    if (!el) return
    // Con un diálogo abierto, lo de fuera queda inerte y debajo: el aviso va dentro de él, en
    // la capa de arriba, donde se ve y se anuncia.
    const host = document.querySelector('dialog[open]') ?? document.body
    if (el.parentElement !== host) host.append(el)
    el.textContent = text
    if (action) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'ck-toast__act'
      button.textContent = action.label
      button.addEventListener('click', () => {
        hide()
        action.run()
      })
      el.append(' ', button)
    }
    el.hidden = false
    clearTimeout(timer)
    timer = setTimeout(() => (el.hidden = true), Math.max(5000, text.length * 60))
  }
  return { show, hide, clear: () => clearTimeout(timer) }
}

/** La copia de seguridad: cuándo fue la última, descargarla y restaurarla. */
export function createBackup(options: {
  get: () => Progress
  /** false si no se guardó; quien guarda ya dice por qué. */
  save: (next: Progress) => boolean
  toast: (text: string) => void
}) {
  function state() {
    const el = document.querySelector<HTMLElement>('[data-ck-backup-state]')
    if (!el) return
    const at = Number(safeStorage.getItem(BACKUP_AT_KEY))
    if (!at) {
      el.textContent = s.backupNever
      el.setAttribute('data-warn', '')
      return
    }
    const days = calendarDaysBetween(new Date(at), new Date())
    el.textContent = s.backupAge(days)
    el.toggleAttribute('data-warn', days > 14)
  }

  function download() {
    const at = new Date()
    const body = backupFile(options.get(), at)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' }),
    )
    link.download = `progreso-checklists-${at.toISOString().slice(0, 10)}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    try {
      safeStorage.setItem(BACKUP_AT_KEY, String(at.getTime()))
    } catch {
      // Sin guardar la fecha: la próxima vez dirá que no hay copia
    }
    state()
    options.toast(s.downloaded)
  }

  async function restore(file: File) {
    let restored: Progress | null = null
    try {
      restored = parseBackup(await file.text())
    } catch {
      restored = null
    }
    // Una copia que no se entiende entera no escribe nada.
    if (!restored) return options.toast(s.badBackup)
    // Antes de guardar: el aviso sale dentro del diálogo abierto y se iría con él.
    progressDialog('backup')?.close()
    if (options.save(restored)) options.toast(s.restored)
  }

  return { state, download, restore }
}

/** Un clic fuera del rectángulo de un diálogo del progreso lo cierra. */
export function closeOnOutsideClick(target: Element, event: MouseEvent) {
  if (!(target instanceof HTMLDialogElement) || !target.matches('.ck-dlg')) return
  const box = target.getBoundingClientRect()
  const { clientX: x, clientY: y } = event
  if (x < box.left || x > box.right || y < box.top || y > box.bottom) target.close()
}
