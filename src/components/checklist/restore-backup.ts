// Restaurar una copia de seguridad desde su diálogo, en una checklist de pasos y en una de almas.
import { parseBackup, restoreTo } from '@/lib/checklists/progress/backup'
import type { Progress } from '@/lib/checklists/progress/store'

import { progressDialog, type MenuPage } from './progress-shared'

const strings = {
  restored: 'Copia restaurada.',
  bad: 'Ese archivo no es una copia del progreso de las checklists.',
}

/** `finish`: lo que la página completa en la copia antes de guardarla. */
export async function restoreBackup(
  file: File,
  page: MenuPage,
  finish = (restored: Progress, _now: number) => restored,
) {
  const restored = await file.text().then(parseBackup, () => null)
  if (page.stopped()) return
  // Una copia que no se entiende entera no escribe nada.
  if (!restored) return page.toast(strings.bad)
  // Antes de guardar: el aviso sale dentro del diálogo abierto y se iría con él.
  progressDialog('backup')?.close()
  if (page.save((current, now) => restoreTo(current, finish(restored, now), now))) {
    page.toast(strings.restored)
  }
}
