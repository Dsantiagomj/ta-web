// Hasta cuándo comparte sus checklists quien mira (apart.ts): lo hecho en una sale en las demás solo
// con Premium. Sin él, lo marcado hasta que se le acabó sigue en todas, y lo de después, no.
//
// Lo dice /api/me; aquí se lee lo que dejó `applyPremium` (picker-ui.ts), porque la checklist se
// pinta antes de que responda y también sin red: `data-premium` en <html> y la fecha del último fin.
import { SHARED_UNTIL_KEY } from '@/lib/browser-storage/keys'
import { localStore, readText } from '@/lib/browser-storage/storage'

/**
 * Hasta esta fecha las checklists compartían para todo el mundo, y lo marcado entonces no se quita a
 * nadie. Tiene que ser el día siguiente al release que lleva el cambio, o después: lo que se marque
 * entre esta fecha y el release desaparecería de las demás checklists
 * (tests/unit/shared-until.test.ts lo comprueba con CHANGELOG.md).
 */
export const SHARED_FOR_ALL_UNTIL = Date.UTC(2027, 0, 1)

/**
 * Si lo que una checklist quitó en `off` sigue quitado en ella, con la compartida marcada en `at`. Lo que
 * quitó antes de su último Premium ya no cuenta. Sin Premium después de la fecha de corte cuenta todo,
 * también lo quitado entre el release y ese día; un milisegundo de diferencia es lo que deja juntarla
 * (join.ts), no alguien que la quitó.
 */
export const staysOff = (off: number, at: number, until: number): boolean =>
  off >= at && (off > until || (until <= SHARED_FOR_ALL_UNTIL && off > at + 1))

export const sharedUntil = (): number =>
  document.documentElement.hasAttribute('data-premium')
    ? Infinity
    : Math.max(SHARED_FOR_ALL_UNTIL, Number(readText(localStore(), SHARED_UNTIL_KEY)) || 0)
