// Lo que comparten el progreso de una checklist de pasos (progress-ui.ts) y el de una de almas
// (souls-ui.ts): localStorage en try/catch, el aviso de abajo, la copia de seguridad y los
// diálogos. Se carga con ellos, con import(), nunca con la isla.
import { wireDialog } from '@/components/ui/wire-dialog'
import { BACKUP_AT_KEY } from '@/lib/browser-storage/keys'
import { pageStorage, safeStorage, writeText } from '@/lib/browser-storage/storage'
import { backupFile, type Progress } from '@/lib/checklists/progress/store'
import type { ProgressChange } from '@/lib/checklists/progress/follow'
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

/** La copia de seguridad: cuándo fue la última y descargarla. Restaurarla, en restore-backup.ts. */
export function createBackup(options: { get: () => Progress; toast: (text: string) => void }) {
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

  return { state, download }
}

/** Lo que pone la isla de la página para lo que baja con el menú «⋯». */
export interface MenuPage {
  progress(): Progress
  /** `change`, escrito para lo que ve esta checklist, sobre todo lo guardado (apart.ts). */
  own(change: ProgressChange): ProgressChange
  /** false si no se guardó; quien guarda ya dice por qué. */
  save(change: ProgressChange): boolean
  /** Con un personaje de solo ver lo dice y devuelve true: no hay nada que cambiar. */
  refuse(): boolean
  /** true cuando la isla ya se soltó: quien lee salió de la página y no hay que guardar nada. */
  stopped(): boolean
  toast(text: string): void
}

const menuTools = onDemand(() => import('./menu-tools'))
/** Trae el reinicio y la restauración al abrir el menú «⋯», para que no esperen al pulsarlos. */
export const prepareMenu = menuTools.prepare

/** Usa el código del menú «⋯»; si no llega, lo dice, y si la isla ya se soltó, nada. */
export function withMenu(page: MenuPage, use: (tools: NonNullable<typeof menuTools.now>) => void) {
  menuTools.load().then(
    (tools) => {
      if (!page.stopped()) use(tools)
    },
    (error: unknown) => {
      console.error(error)
      page.toast(s.menuFailed)
    },
  )
}

/** Los diálogos del progreso, cada uno con su clic fuera y su ×. Devuelve cómo soltarlos. */
export function wireProgressDialogs(): () => void {
  const off = [...document.querySelectorAll<HTMLDialogElement>('[data-ck-dialog]')].map(wireDialog)
  return () => off.forEach((stop) => stop())
}
