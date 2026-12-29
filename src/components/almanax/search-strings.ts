import type { BonusGroup } from '@/lib/almanax/bonus-groups'

// Los textos del buscador de bonus, que llegan con él.
const GROUPS: Record<BonusGroup, string> = {
  xp: 'Experiencia',
  botin: 'Botín',
  retos: 'Retos',
  recoleccion: 'Recolección',
  oficios: 'Oficios',
  misiones: 'Misiones',
  cria: 'Cría',
  koliseo: 'Koliseo',
  especial: 'Especiales',
}

export const searchStrings = {
  field: 'Buscar un bonus, una mazmorra o un objeto',
  placeholder: 'Bonta, mineros, arroz…',
  groups: 'Tipo de bonus',
  all: 'Todos',
  group: GROUPS,
  each: 'La próxima vez de cada tipo',
  found: (days: number) => (days === 1 ? 'Un día en todo el año' : `${days} días en todo el año`),
  none: 'Ningún día coincide.',
  noneHint: 'Prueba con otra palabra o quita el tipo de bonus.',
  clear: 'Quitar los filtros',
  more: 'Ver más días',
  save: 'Añadir a mi calendario',
  saved: (days: number) =>
    days === 1
      ? 'Descargado: abre el archivo para añadir el día a tu calendario.'
      : 'Descargado: abre el archivo para añadir esos días a tu calendario.',
  failed: 'No se pudo cargar el buscador.',
} as const
