// Cómo se llama la imagen de un mapa o de un monstruo. Solo en el servidor y en el script que las
// prepara (scripts/build-game-images.ts).
import { createHash } from 'node:crypto'

export type GameImageKind = 'mapa' | 'monstruo' | 'pixeles'

const FOLDERS: Record<GameImageKind, string> = {
  mapa: 'mapas',
  monstruo: 'monstruos',
  pixeles: 'pixeles',
}

/**
 * El nombre de una imagen en el almacenamiento, bajo `juegos/` y sin extensión. No lleva el ID de
 * DofusDB, que daría la respuesta a quien mire su dirección.
 */
export const gameImage = (kind: GameImageKind, id: number) =>
  `${FOLDERS[kind]}/${createHash('sha256').update(`juegos:${kind}:${id}`).digest('hex').slice(0, 20)}`
