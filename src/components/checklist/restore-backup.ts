// Restaurar una copia de seguridad desde su diálogo, en una checklist de pasos y en una de almas.
import { keepApart, keepShared } from '@/lib/checklists/progress/apart'
import { parseBackup, restoreTo } from '@/lib/checklists/progress/backup'
import { sharedUntil } from '@/lib/checklists/progress/shared-until'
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
  const backup = await file.text().then(parseBackup, () => null)
  // Restaurar escribe con la hora de ahora: lo que se compartía entonces ha de seguir en todas.
  const until = sharedUntil()
  const restored = backup && keepShared(backup, until)
  if (page.stopped()) return
  // Una copia que no se entiende entera no escribe nada.
  if (!restored) return page.toast(strings.bad)
  // Antes de guardar: el aviso sale dentro del diálogo abierto y se iría con él.
  progressDialog('backup')?.close()
  const change = (current: Progress, now: number) =>
    keepApart(restoreTo(current, finish(restored, now), now), restored, until)
  if (page.save(change)) {
    page.toast(strings.restored)
  }
}
