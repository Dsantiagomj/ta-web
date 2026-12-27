// El selector de objetos del panel (src/components/admin/item-picker): lo puro, sin
// React ni red. Sus textos están en item-picker-strings.ts.
import { itemPickerStrings } from './item-picker-strings'

/**
 * Lo que declara cada campo de objeto del panel para llevar «Buscar un objeto» debajo
 * (`admin.components`): un campo de relación con `items` que Torre rellena a mano. Tras
 * añadirlo en un campo nuevo, `pnpm generate:importmap`.
 */
export const itemPickerComponents = {
  afterInput: ['/components/admin/item-picker/ItemPickButton#ItemPickButton'],
}

/** Con menos letras casaría medio catálogo: no se pregunta. */
export const MIN_ITEM_SEARCH_LETTERS = 3

/** Debajo del nombre: «Nivel 60 · Piel»; solo lo que se sabe. */
export function itemDetail(item: { level: number | null; type: string | null }): string {
  return [item.level == null ? '' : itemPickerStrings.level(item.level), item.type ?? '']
    .filter(Boolean)
    .join(' · ')
}

/** La dirección de la búsqueda; `apiUrl` es la de la API de Payload (`serverURL` + `routes.api`). */
export function itemSearchUrl(apiUrl: string, query: string): string {
  return `${apiUrl}/game-items/search?${new URLSearchParams({ q: query })}`
}

/** La dirección que trae el icono del objeto elegido. */
export function itemPickUrl(apiUrl: string): string {
  return `${apiUrl}/game-items/pick`
}
