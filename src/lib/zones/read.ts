// El fondo de zona de una página, en el servidor y sin DofusDB: la imagen propia de la
// página o la de la subzona de su misión (src/lib/zones/background.ts). Lo leen las guías de
// misión y las páginas de logro dentro de su caché, así que no cuesta una consulta por visita.
import * as Sentry from '@sentry/nextjs'
import type { Payload } from 'payload'

import type { ImageAsset } from '../../components/ui/types'
import type { Media } from '../../payload-types'
import { mediaImageAsset } from '../media/image-asset'
import { questSubAreaId, type ZoneQuest } from './background'

/**
 * Sin la imagen, la página sale con el fondo de su zona. Que esté borrada o no sea pública es
 * normal (404 o 403); cualquier otro fallo llega a Sentry.
 */
function missingImage(error: unknown): null {
  const status = (error as { status?: unknown } | null)?.status
  if (status !== 404 && status !== 403) Sentry.captureException(error)
  return null
}

/** Los paisajes de unas subzonas, por su ID de DofusDB, en una lectura. */
export async function readZoneScenes(
  payload: Payload,
  subAreaIds: readonly number[],
): Promise<Map<number, ImageAsset>> {
  if (subAreaIds.length === 0) return new Map()
  const { docs } = await payload.find({
    collection: 'subareas',
    where: { dofusId: { in: [...new Set(subAreaIds)] }, background: { exists: true } },
    select: { dofusId: true, background: true },
    depth: 1,
    pagination: false,
    overrideAccess: false,
  })
  return new Map(
    docs.flatMap(({ dofusId, background }) => {
      const scene = mediaImageAsset(background)
      return scene ? [[dofusId, scene] as const] : []
    }),
  )
}

export async function readZoneBackground(
  payload: Payload,
  {
    override,
    quest,
  }: {
    /** La imagen propia de la página (su campo background), poblada o su ID. */
    override?: Media | number | null
    /** La misión de la página, poblada: su subzona da el fondo. */
    quest: ZoneQuest | number | null | undefined
  },
): Promise<ImageAsset | null> {
  if (override) {
    const media =
      typeof override === 'number'
        ? await payload
            .findByID({ collection: 'media', id: override, depth: 0, overrideAccess: false })
            .catch(missingImage)
        : override
    const own = mediaImageAsset(media)
    if (own) return own
  }
  const subAreaId = questSubAreaId(quest)
  if (subAreaId === null) return null
  const { docs } = await payload.find({
    collection: 'subareas',
    where: { dofusId: { equals: subAreaId }, background: { exists: true } },
    select: { background: true },
    limit: 1,
    depth: 1,
    overrideAccess: false,
  })
  return mediaImageAsset(docs[0]?.background as Media | number | null | undefined)
}
