import type { CollectionConfig } from 'payload'

import { panelStrings } from '../lib/admin/strings'
import { withTorreCorrection } from './torre-correction'

// Las mazmorras de DofusDB con sus jefes: «Necesitarás en total» pinta el jefe de la
// mazmorra que nombra una nota de Torre («Mazmorra Kumijo»).
export const Dungeons: CollectionConfig = withTorreCorrection(
  {
    slug: 'dungeons',
    labels: { singular: 'Mazmorra del juego', plural: 'Mazmorras del juego' },
    admin: {
      useAsTitle: 'name',
      group: panelStrings.groups.gameData,
      hideAPIURL: true,
      defaultColumns: ['name', 'bosses', 'dofusId'],
    },
    fields: [
      {
        name: 'dofusId',
        label: 'ID en el juego',
        type: 'number',
        required: true,
        unique: true,
        index: true,
      },
      { name: 'name', label: 'Nombre', type: 'text', required: true, localized: true },
      {
        name: 'bosses',
        label: 'Jefes',
        type: 'relationship',
        relationTo: 'monsters',
        hasMany: true,
        admin: { description: 'En el orden del juego; la página pinta el primero.' },
      },
      {
        name: 'level',
        label: 'Nivel',
        type: 'number',
        admin: { description: 'El nivel de la mazmorra en el juego (optimalPlayerLevel).' },
      },
      {
        name: 'refreshedAt',
        label: 'Actualizado el',
        type: 'date',
        admin: { description: 'La pone el script de refresco.' },
      },
    ],
  },
  { level: true, image: true },
)
