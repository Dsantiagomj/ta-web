// Los textos del progreso de la checklist (la franja, las casillas, los filtros, la copia de
// seguridad y el reinicio), aparte de island-strings.ts: los usa progress-ui.ts, que la isla
// carga con import(), y la página. Así no viajan con la isla a las demás páginas de /<slug>. Los que
// solo pinta el servidor van en page-strings.ts, que no baja al navegador.

import type { StepBlock } from '@/lib/checklists/progress/engine'

/** Los días del calendario entre dos fechas, en la zona horaria de quien lee. */
export function calendarDaysBetween(from: Date, to: Date): number {
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((day(to) - day(from)) / 86_400_000)
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** «A», «A» y «B», «A», «B» y «C». */
export const names = (list: string[]) => {
  const quoted = list.map((name) => `«${name}»`)
  return quoted.length > 1 ? `${quoted.slice(0, -1).join(', ')} y ${quoted.at(-1)}` : quoted[0]
}

/**
 * «No puedes desmarcar el paso 1: sus misiones también cuentan para el paso 3. Desmarca antes el
 * paso 3.» `nameOf` da null con una misión que no sale en la página.
 */
function stepBlocked(n: number, block: StepBlock, nameOf: (id: number) => string | null): string {
  const { why, undo, single } = block
  const cause = 'need' in why ? why.need : 'any' in why ? why.any : null
  const quest = (id: number) => {
    const name = nameOf(id)
    return name ? `«${name}»` : 'otra misión'
  }
  // La terminó un paso que no lleva su fila: se dice cuál, que es el que hay que desmarcar.
  const where = 'step' in undo ? ` en el paso ${undo.step}` : ''
  const reason =
    'step' in why
      ? `${single ? 'su misión también cuenta' : 'sus misiones también cuentan'} para el paso ${why.step}`
      : 'need' in why
        ? `${quest(why.need)} ya está hecha${where} y necesita ${single ? 'la de este paso' : 'estas misiones'}`
        : `${quest(why.any)} ya está hecha${where} y cuenta para este paso`
  const target =
    'step' in undo
      ? `el paso ${undo.step}`
      : (undo.quest === cause ? 'esa misión' : quest(undo.quest)) +
        (undo.in === undefined ? ' en su guía' : undo.in === n ? '' : ` en el paso ${undo.in}`)
  const advice =
    block.then === 'undone'
      ? `Desmarca ${target} y este también se desmarcará.`
      : `Desmarca antes ${target}.`
  return `No puedes desmarcar el paso ${n}: ${reason}. ${advice}`
}

export const progressStrings = {
  barValue: (pct: string, done: number, total: number) => `${pct}, ${done} de ${total} pasos`,
  pct: (value: number) => `${value.toLocaleString('es', { maximumFractionDigits: 1 })} %`,
  filterEmpty: { todo: 'No te queda ningún paso.', done: 'Aún no has hecho ningún paso.' },
  complete: (n: number) => `Completar paso ${n}`,
  uncomplete: (n: number) => `Desmarcar paso ${n}`,
  /** Al desmarcar un paso que no se puede: por qué y qué desmarcar antes (`stepBlock` del motor). */
  stepBlocked,
  markQuest: (name: string) => `Marcar «${name}» como hecha`,
  unmarkQuest: (name: string) => `Marcar «${name}» sin hacer`,
  /** El aviso al marcar o desmarcar una misión, con su «Deshacer». */
  questMarked: (name: string, done: boolean) => `«${name}» ${done ? 'hecha' : 'sin hacer'}`,
  undo: 'Deshacer',
  lockedStep: (n: number) => `Hecha en el paso ${n}`,
  doneElsewhere: (name: string | null) =>
    name ? `Hecha en la checklist del ${name}` : 'Hecha en otra checklist',
  lockedNeed: (name: string) => `La pide “${name}”`,
  /** La terminó sola el juego al terminar otra («Bienvenido a Frigost»). */
  lockedAlone: (name: string | null) =>
    name ? `Se terminó sola con “${name}”` : 'Se terminó sola con las que la terminan',
  /** Una fila genérica hecha con una de sus misiones en otra parte. */
  lockedAny: 'Hecha con una de sus misiones',
  /** Una madre a medias que espera a sus hijas. */
  waiting: (kids: string[]) => `Espera a ${names(kids)}`,
  pendingBadge: (count: number, kind: 'pre' | 'obj') =>
    count
      ? kind === 'pre'
        ? plural(count, 'prerrequisito pendiente', 'prerrequisitos pendientes')
        : plural(count, 'objeto pendiente', 'objetos pendientes')
      : 'Todo listo',
  groupCount: (count: number) => `· ${plural(count, 'objeto', 'objetos')}`,
  itemsEmpty: (query: string) => `Ningún objeto tiene «${query}».`,
  itemsFound: (count: number) => plural(count, 'objeto', 'objetos'),
  backupNever: 'Aún no has descargado ninguna copia.',
  backupAge: (days: number) =>
    days <= 0
      ? 'Tu última copia es de hoy.'
      : days === 1
        ? 'Tu última copia es de ayer.'
        : `Tu última copia es de hace ${days} días.${days > 14 ? ' Descarga una nueva.' : ''}`,
  downloaded: 'Copia descargada.',
  restored: 'Copia restaurada.',
  badBackup: 'Ese archivo no es una copia del progreso de las checklists.',
  resetCount: (count: number) => `(${count})`,
  resetDone: 'Progreso reiniciado.',
  notSaved: 'Este navegador no deja guardar el progreso: se perderá al cerrar la página.',
  closedPending: (n: number) => `El paso ${n} sigue pendiente: le faltan misiones.`,
  /** Lo que los ajustes ocultan dentro de un paso (DESIGN.md, Checklist settings). */
  step: {
    owned: (n: number, all: boolean) =>
      all
        ? 'Ya tienes todo lo de este paso.'
        : `Ya tienes ${n} ${n === 1 ? 'objeto' : 'objetos'} más de este paso.`,
    optional: (n: number) =>
      n === 1 ? '1 misión opcional oculta.' : `${n} misiones opcionales ocultas.`,
    show: 'Mostrar',
    hide: 'Ocultar',
    objectives: 'Ver objetivos',
    hideObjectives: 'Ocultar objetivos',
    objectivesOf: (text: string, quest: string) => `${text} de «${quest}»`,
  },
  /** El personaje cuyo progreso se ve (PREM-1; DESIGN.md, Character switcher). */
  character: {
    label: 'Progreso de',
    pick: 'Cambiar de personaje',
    /** El candado junto al personaje activo sin Premium: su nombre accesible y su tooltip. */
    locked: (name: string) => `Sin Premium puedes ver el progreso de ${name}, pero no marcar nada.`,
    /** El candado de un personaje de la lista. */
    lockedRow: 'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
    /** Al tocar una casilla con un personaje de solo ver. */
    blocked: (name: string) => `Sin Premium no puedes marcar con ${name}.`,
    switchTo: (name: string) => `Cambiar a ${name}`,
    /** La sesión caducó: nadie atiende el cambio. */
    signIn: 'Entra otra vez para cambiar de personaje.',
  },
}
