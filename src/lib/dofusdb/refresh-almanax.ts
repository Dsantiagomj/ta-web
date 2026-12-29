import { isDeepStrictEqual } from 'node:util'
import type { Payload } from 'payload'

import type { AlmanaxDay } from '../../payload-types'
import { mapWithConcurrency } from '../concurrency'
import type { AlmanaxDayData } from '../dofusdude/almanax'
import {
  countStatuses,
  DEFAULT_WRITE_CONCURRENCY,
  rowGuard,
  type UpsertCounts,
} from './refresh-quests'

export interface RefreshAlmanaxOptions {
  now?: Date
  concurrency?: number
  log?: (message: string) => void
}

/** Lo que el refresco escribe en un día, salvo la fecha de refresco. */
const stored = (doc: AlmanaxDay) => ({
  date: doc.date,
  item: typeof doc.item === 'object' ? doc.item?.id : doc.item,
  quantity: doc.quantity,
  kamas: doc.kamas,
  bonusType: doc.bonusType,
  bonus: doc.bonus,
})

/**
 * Crea o actualiza los días del Almanax por su fecha, solo si cambian. Va después de los objetos:
 * enlaza la ofrenda con el que ya está guardado, y un día cuyo objeto falta se omite y se cuenta.
 * Nunca borra los días que ya pasaron.
 */
export async function refreshAlmanax(
  payload: Payload,
  days: AlmanaxDayData[],
  options: RefreshAlmanaxOptions = {},
): Promise<{ counts: UpsertCounts; missingItems: number }> {
  const refreshedAt = (options.now ?? new Date()).toISOString()
  const common = { pagination: false, depth: 0, overrideAccess: true } as const
  const [items, existing] = await Promise.all([
    payload.find({
      ...common,
      collection: 'items',
      where: { dofusId: { in: [...new Set(days.map((day) => day.itemDofusId))] } },
      select: { dofusId: true },
    }),
    payload.find({
      ...common,
      collection: 'almanax-days',
      where: { date: { in: days.map((day) => day.date) } },
    }),
  ])
  const itemIds = new Map(items.docs.map((doc) => [doc.dofusId, doc.id]))
  const byDate = new Map(existing.docs.map((doc) => [doc.date, doc]))
  let missingItems = 0

  const guard = rowGuard('Almanax', options.log ?? (() => {}))
  const statuses = await mapWithConcurrency(
    days,
    options.concurrency ?? DEFAULT_WRITE_CONCURRENCY,
    async ({ itemDofusId, ...day }) => {
      const item = itemIds.get(itemDofusId)
      if (item === undefined) {
        missingItems += 1
        return undefined
      }
      const fields = { ...day, item }
      const doc = byDate.get(day.date)
      if (doc && isDeepStrictEqual(stored(doc), { ...fields })) return 'unchanged' as const
      // La fila se nombra por su fecha: 20270108.
      return guard.run(Number(day.date.replaceAll('-', '')), async () => {
        const data = { ...fields, refreshedAt }
        const write = { data, depth: 0, overrideAccess: true } as const
        if (doc) await payload.update({ ...write, collection: 'almanax-days', id: doc.id })
        else await payload.create({ ...write, collection: 'almanax-days' })
        return doc ? ('updated' as const) : ('created' as const)
      })
    },
  )
  return {
    counts: {
      ...countStatuses(statuses.filter((status) => status !== undefined)),
      failed: guard.failed,
    },
    missingItems,
  }
}
