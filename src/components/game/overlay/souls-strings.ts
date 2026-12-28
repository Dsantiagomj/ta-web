import type { SoulsBy } from '@/lib/checklists/souls-nav'

// Los textos de la ventana del Ocre (ocre-encima-region; DESIGN.md, Game overlay). Bajan con la
// ventana, no con OverlayPortal: ese trozo lo baja cada página con Premium.

const place = (by: SoulsBy) => (by === 'stage' ? 'Etapa' : 'Región')

export const soulsWindowStrings = {
  where: (by: SoulsBy, n: number, total: number) => `${place(by)} ${n} de ${total}`,
  prev: (by: SoulsBy) => `${place(by)} anterior`,
  next: (by: SoulsBy) => `${place(by)} siguiente`,
  have: (name: string) => `Tengo el alma de ${name}`,
  copy: 'Copiar el nombre',
  regionComplete: (label: string) => `¡${label} completa!`,
  notMarked: 'No se pudo marcar. Mira la checklist.',
  /** Los ajustes del Ocre, encima de los de la ventana. */
  view: 'Ver',
  souls: 'Almas',
  sameAsPage: 'Son los mismos ajustes que en la página de la checklist.',
  search: 'Buscar un alma',
  searchClose: 'Cerrar el buscador',
  placeholder: 'Monstruo, zona o nivel',
  hint: 'Busca por el monstruo, la mazmorra, la zona o la región. Un número busca ese nivel, y «100-150» un rango.',
  results: 'Almas',
  none: (query: string) => `Ningún alma se llama «${query}».`,
  many: 'Hay muchas más: sigue escribiendo.',
  owned: 'la tienes',
}
