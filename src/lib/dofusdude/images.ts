// Los iconos del juego que publica dofusdude: PNG de 128px para objetos y monstruos y de unos
// 58px para logros. El refresco los saca de los archivos de una versión, todos los que faltan en
// una descarga; el panel, que solo trae un objeto cada vez, de su API.
import type { FetchGameImages } from '../dofusdb/game-images'
import type { DofusdudeClient } from './release'

/** Los iconos de una versión. Se busca solo si hace falta alguno. */
export const releaseImages =
  (client: DofusdudeClient, version?: string): FetchGameImages =>
  async (kind, imageIds) =>
    client.images(version ?? (await client.latestVersion()), kind, imageIds)

/** El icono de un objeto suelto. La API no tiene los de monstruos ni los de logros. */
export const itemIconUrl = (iconId: number) =>
  `https://api.dofusdu.de/dofus3/v1/img/item/${iconId}-128.png`

/**
 * Los iconos de unos pocos objetos, de uno en uno; `download` lanza si no llega una imagen. Si
 * uno falla, no se trae ninguno: quien lo pide lo reintenta la próxima vez.
 */
export const itemIcons =
  (download: (url: string) => Promise<Buffer>): FetchGameImages =>
  async (kind, imageIds) => {
    if (kind !== 'item') throw new Error(`La API de dofusdude no tiene imágenes de ${kind}`)
    const icons = new Map<number, Buffer>()
    for (const id of imageIds) icons.set(id, await download(itemIconUrl(id)))
    return icons
  }
