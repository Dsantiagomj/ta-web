// Hasta cuándo comparte sus checklists quien mira (apart.ts): lo hecho en una sale en las demás solo
// con Premium. Sin él, lo marcado hasta que se le acabó sigue en todas, y lo de después, no.
//
// Lo dice /api/me; aquí se lee lo que dejó `applyPremium` (picker-ui.ts), porque la checklist se
// pinta antes de que responda y también sin red: `data-premium` en <html> y la fecha del último fin.
import { SHARED_UNTIL_KEY } from '@/lib/browser-storage/keys'
import { localStore, readText } from '@/lib/browser-storage/storage'

/**
 * Hasta esta hora las checklists compartían para todo el mundo, y lo marcado entonces no se quita a
 * nadie. Es el día del release que lleva el cambio (v1.40.0), con la web nueva ya publicada: lo que se
 * marque entre esta hora y el release desaparecería de las demás checklists
 * (tests/unit/shared-until.test.ts comprueba el día con CHANGELOG.md).
 */
export const SHARED_FOR_ALL_UNTIL = Date.UTC(2026, 11, 30, 22)

/**
 * Si lo que una checklist quitó en `off` sigue quitado en ella, con la compartida marcada en `at`. Lo que
 * quitó antes de su último Premium ya no cuenta. Sin Premium después de la hora de corte cuenta todo,
 * también lo quitado entre el release y esa hora. Un milisegundo de diferencia es lo que deja juntarla
 * (join.ts), no alguien que la quitó: si la juntó otro aparato que aún se creía con Premium, sigue hecha.
 */
export const staysOff = (off: number, at: number, until: number): boolean =>
  off > at + 1 && (off > until || until <= SHARED_FOR_ALL_UNTIL)

/**
 * La hora de lo que se quita en una checklist ahora, para que `staysOff` lo vea con cualquier reloj: el de
 * este aparato puede ir por detrás del que marcó la compartida, o de cuando se acabó Premium.
 */
export const offAt = (now: number, at: number, until: number): number =>
  Math.max(now, at + 2, until > SHARED_FOR_ALL_UNTIL ? until + 1 : 0)

export const sharedUntil = (): number =>
  document.documentElement.hasAttribute('data-premium')
    ? Infinity
    : Math.max(SHARED_FOR_ALL_UNTIL, Number(readText(localStore(), SHARED_UNTIL_KEY)) || 0)
