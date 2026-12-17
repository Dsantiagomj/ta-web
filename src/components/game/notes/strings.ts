// Los textos de las notas en los pasos (PREM-12; DESIGN.md, Quest notes), los del prototipo
// aprobado `tmp/prototipos-site/notas-pasos/`.
export const notesStrings = {
  add: 'Añadir nota',
  addGuide: 'Añadir una nota a la guía',
  yours: 'Tu nota',
  yoursGuide: 'Tu nota de la guía',
  hint: 'Solo la ves tú. Texto sin formato.',
  save: 'Guardar',
  cancel: 'Cancelar',
  edit: 'Editar',
  remove: 'Borrar',
  /** La línea de la cuenta gratis, antes de «Ver Premium». */
  locked: 'Con Premium te dejas notas en cada paso, solo para ti.',
  seePremium: 'Ver Premium',
  /** El candado de Premium terminado: solo el icono, con esta frase al pasar o al enfocar. */
  readOnly: 'Sin Premium puedes leer tus notas, pero no cambiarlas.',
  readOnlyLabel: 'Bloqueado: sin Premium puedes leer tus notas, pero no cambiarlas.',
  failed: 'No se pudo guardar la nota. Inténtalo de nuevo.',
  full: 'Este personaje ya tiene demasiadas notas. Borra alguna para añadir otra.',
  count: (used: number, max: number) => `${used} / ${max}`,
} as const
