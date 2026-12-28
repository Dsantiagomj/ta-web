// Lo que comparten el progreso de una checklist de pasos (progress-ui.ts) y el de una de almas
// (souls-ui.ts): localStorage en try/catch, el aviso de abajo, la copia de seguridad y los
// diálogos. Se carga con ellos, con import(), nunca con la isla.
import { wireDialog } from '@/components/ui/wire-dialog'
import { BACKUP_AT_KEY } from '@/lib/browser-storage/keys'
import { pageStorage, safeStorage, writeText } from '@/lib/browser-storage/storage'
import { backupFile, parseBackup, type Progress } from '@/lib/checklists/progress/store'
import { progressState } from '@/lib/checklists/progress/state'
import { onDemand } from '@/lib/site/on-demand'

import { calendarDaysBetween, progressStrings as s } from './progress-strings'

/**
 * Escribe en la raíz de la checklist (`main.ck`) cómo va, `data-ck-state`: el huevo de la
 * cabecera se enciende solo con 'done'. Sin JavaScript, o antes de pintar, no hay atributo y
 * el huevo se queda apagado (checklist.css).
 */
export function paintProgressState(pct: number) {
  document.querySelector<HTMLElement>('main.ck')?.setAttribute('data-ck-state', progressState(pct))
}

export { pageStorage as progressStorage, safeStorage }

/** Un diálogo del progreso por su nombre («backup», «reset»). */
export const progressDialog = (name: string) =>
  document.querySelector<HTMLDialogElement>(`[data-ck-dialog="${name}"]`)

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
    // Sin guardar la fecha, la próxima vez dirá que no hay copia.
    writeText(safeStorage, BACKUP_AT_KEY, String(at.getTime()))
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

const resetPart = onDemand(() => import('./reset-ui'))
/** Trae el reinicio al abrir el menú «⋯», para que su diálogo no espere. */
export const prepareReset = resetPart.prepare

/** Abre el diálogo de reiniciar con `open`; si su código no llega, lo dice. */
export function openReset(
  open: (part: NonNullable<typeof resetPart.now>) => void,
  toast: (text: string) => void,
) {
  resetPart.load().then(open, (error: unknown) => {
    console.error(error)
    toast(s.resetFailed)
  })
}

/** Los diálogos del progreso, cada uno con su clic fuera y su ×. Devuelve cómo soltarlos. */
export function wireProgressDialogs(): () => void {
  const off = [...document.querySelectorAll<HTMLDialogElement>('[data-ck-dialog]')].map(wireDialog)
  return () => off.forEach((stop) => stop())
}
