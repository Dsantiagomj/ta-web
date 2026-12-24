// Los textos de «Checklists en grupo» (PREM-7; DESIGN.md, Checklists en grupo): la capa que
// group-ui.ts pinta sobre la página de una checklist. Todo lo que se lee va aquí y, lo del panel, en
// group-panel-strings.ts, para que un segundo idioma sea traducir y no reescribir.

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const groupStrings = {
  button: {
    make: 'Hacer en grupo',
    group: 'Grupo',
    /** El nombre accesible del botón cuando hay grupo. */
    label: (count: number) => `Grupo de esta checklist: ${plural(count, 'persona', 'personas')}`,
  },
  member: {
    you: 'Tú',
    owner: 'Creó el grupo',
    step: (n: number) => `va por el paso ${n}`,
    finished: 'terminó la checklist',
    kick: 'Sacar',
    kickLabel: (name: string) => `Sacar a ${name} del grupo`,
    percent: (value: number) => `${value} %`,
  },
  strip: { title: 'En el grupo', percent: (value: number) => `${value} %` },
  only: 'Falta alguien del grupo',
  onlyEmpty: 'Todo el grupo hizo todos los pasos.',
  row: {
    label: (n: number, done: number, total: number, missing: string[]) =>
      `Paso ${n}: lo hicieron ${done} de ${total}${missing.length ? `; falta ${missing.join(', ')}` : ''}`,
    more: (n: number) => `+${n}`,
  },
  pop: {
    title: (n: number, label: string) => `Paso ${n} · ${label}`,
    you: '(tú)',
    did: 'Lo hizo',
    next: (n: number) => `Va por el ${n}`,
    finished: 'Terminó',
    note: 'Cada uno marca lo suyo en su cuenta.',
  },
  detail: {
    title: 'En el grupo',
    did: 'lo hizo',
    missing: ': le falta',
    all: 'Todos lo hicieron',
  },
  /** Si el panel no pudo bajar (sin red). */
  openFailed: 'No pudimos abrir el grupo. Revisa tu conexión e inténtalo otra vez.',
} as const
