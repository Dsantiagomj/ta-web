import { corrected, hiddenByTorre } from '@/lib/game-data/correction'

// La imagen de la ficha de /metalogros según el formulario. Código puro: la vista pide el
// personaje a la API y esto decide qué imagen sale, igual que `art` de
// src/lib/achievements/metalogros.ts (el render derecho de un PNJ o la imagen de un monstruo,
// con la corrección de Torre encima).

export type RepresentativeKind = 'npcs' | 'monsters'
export type RepresentativeRef = { to: RepresentativeKind; id: number }

/** El personaje elegido en el formulario: un PNJ o un monstruo, o nada. */
export function representativeRef(value: unknown): RepresentativeRef | null {
  if (!value || typeof value !== 'object') return null
  const { relationTo, value: target } = value as { relationTo?: unknown; value?: unknown }
  if (relationTo !== 'npcs' && relationTo !== 'monsters') return null
  const id =
    typeof target === 'number'
      ? target
      : target && typeof target === 'object' && typeof (target as { id?: unknown }).id === 'number'
        ? (target as { id: number }).id
        : null
  return id === null ? null : { to: relationTo, id }
}

const urlOf = (media: unknown): string | null => {
  if (!media || typeof media !== 'object') return null
  const url = (media as { url?: unknown }).url
  return typeof url === 'string' && url ? url : null
}

/** La dirección de la imagen de la ficha, o null si no hay (sin archivo, sin poblar, oculto). */
export function representativeArt(kind: RepresentativeKind, doc: object): string | null {
  if (hiddenByTorre(doc)) return null
  const shown = corrected(doc as Parameters<typeof corrected>[0])
  return urlOf(kind === 'npcs' ? shown.renderRight : shown.image)
}
