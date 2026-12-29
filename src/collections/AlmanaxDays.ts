import type { CollectionConfig } from 'payload'

import { panelStrings } from '../lib/admin/strings'
import { gameDataAccess } from './game-data-access'

// Los días del Almanax, un año por delante: el bonus y la ofrenda de cada uno. Los escribe el
// refresco de los datos del juego (src/lib/dofusdb/refresh-almanax.ts); en el panel se consultan.
export const AlmanaxDays: CollectionConfig = {
  slug: 'almanax-days',
  labels: { singular: 'Día del Almanax', plural: 'Días del Almanax' },
  admin: {
    useAsTitle: 'date',
    group: panelStrings.groups.gameData,
    hideAPIURL: true,
    defaultColumns: ['date', 'bonusType', 'item', 'quantity'],
    listSearchableFields: ['date', 'bonusType', 'bonus'],
  },
  defaultSort: 'date',
  access: gameDataAccess,
  fields: [
    {
      name: 'date',
      label: 'Día',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { description: 'Año, mes y día. Empieza a medianoche en París.' },
    },
    { name: 'bonusType', label: 'Bonus', type: 'text', required: true, localized: true },
    { name: 'bonus', label: 'Qué da', type: 'textarea', required: true, localized: true },
    // Sin objeto si se borró a mano; el siguiente refresco lo vuelve a enlazar.
    { name: 'item', label: 'Ofrenda', type: 'relationship', relationTo: 'items' },
    { name: 'quantity', label: 'Cantidad', type: 'number', required: true },
    { name: 'kamas', label: 'Kamas que da', type: 'number', required: true },
    {
      name: 'refreshedAt',
      label: 'Actualizado el',
      type: 'date',
      admin: { description: 'La pone el script de refresco.' },
    },
  ],
}
