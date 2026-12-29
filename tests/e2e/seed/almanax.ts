import type { Payload } from 'payload'

import { almanaxDay, shiftDay } from '../../../src/lib/almanax/day'

/** Los días que se siembran: los de la página y los de dos meses más del calendario. */
const DAYS = 90
const BONUSES = [
  { bonusType: 'Abundancia de pesca', bonus: 'Los pescadores obtienen más pescado.' },
  { bonusType: 'Botín', bonus: 'Un 50 % más de botín en la mazmorra de los jalatós.' },
  { bonusType: 'Experiencia', bonus: 'Un 50 % más de experiencia en Astrub.' },
]

/**
 * El Almanax desde ayer: las pruebas corren cualquier día, también si cambia el de París a mitad.
 * Las ofrendas son objetos de las guías sembradas (seedGuides).
 */
export async function seedAlmanax(payload: Payload): Promise<void> {
  const { docs: items } = await payload.find({ collection: 'items', sort: 'id', limit: 3 })
  await payload.delete({ collection: 'almanax-days', where: { id: { exists: true } } })
  const first = shiftDay(almanaxDay(Date.now()), -1)
  for (let index = 0; index < DAYS; index++) {
    await payload.create({
      collection: 'almanax-days',
      data: {
        date: shiftDay(first, index),
        ...BONUSES[index % BONUSES.length]!,
        item: items[index % items.length]!.id,
        quantity: 10 + index,
        kamas: 1500 + index,
      },
    })
  }
}
