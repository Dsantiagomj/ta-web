// Los textos que solo pinta el servidor en la página de una checklist, junto a los que comparte con
// la isla (progress-strings.ts). Van aparte porque progress-strings.ts baja al navegador entero, y
// las checklists van justas de su presupuesto de JavaScript: ningún módulo de la isla importa este.

import { names, progressStrings } from './progress-strings'

export const pageStrings = {
  ...progressStrings,
  barLabel: (name: string) => `Progreso del ${name}`,
  steps: 'pasos',
  next: 'Siguiente:',
  filterLabel: 'Mostrar',
  filters: { todo: 'Pendientes', done: 'Hechos', all: 'Todos' },
  stepDone: (n: number) => `Paso ${n} hecho`,
  questHowto:
    'Pulsa una misión para darla por hecha. Su nombre abre su guía de Torrente Arcano, con adónde ir y qué hacer.',
  soulCaptured: (name: string) => `Alma de ${name} capturada`,
  /** En la ruta de la madre: dónde se hacen sus hijas. */
  kidsHere: (kids: string[]) => `Aquí se hacen también ${names(kids)}.`,
  prereqAll: 'Marcar todo',
  prereqNone: 'Limpiar',
  prereqHowto: '«Marcar todo» marca todos los prerrequisitos y «Limpiar» los desmarca.',
  own: (name: string) => `Ya tengo ${name}`,
  groups: { soon: 'Tus próximos pasos', later: 'Más adelante', used: 'Ya utilizados' },
  pendingOnly: 'Solo pasos pendientes',
  itemSearch: 'Buscar objeto',
  itemSearchLabel: 'Buscar un objeto por su nombre',
  categories: 'Categoría',
  allCategories: 'Todo',
  more: 'Más opciones',
  settings: 'Ajustes de la checklist',
  backup: 'Copia de seguridad',
  backupIntro:
    'Tu progreso se guarda solo en este navegador. Si borras sus datos o cambias de equipo, se pierde. Descarga una copia de vez en cuando.',
  download: 'Descargar copia',
  restore: 'Restaurar una copia',
  reset: 'Reiniciar el progreso',
  resetIntro:
    'Elige qué borrar de esta checklist. Lo que hiciste en las demás no se toca y sigue hecho.',
  resetWhat: 'Qué borrar',
  resetSteps: 'Pasos y misiones',
  resetPrereqs: 'Prerrequisitos',
  resetOwned: 'Objetos',
  resetSouls: 'Las almas que tienes',
  resetAll: 'Borrar absolutamente todo el progreso',
  resetAllNote:
    'También el de las demás checklists, con sus objetos y almas, y las misiones que marcaste en las guías.',
  resetWarn: 'No se puede deshacer. Si dudas, descarga antes una copia de seguridad.',
  resetConfirm: 'Reiniciar',
  resetAllConfirm: 'Borrar todo',
  cancel: 'Cancelar',
  close: 'Cerrar',
}
