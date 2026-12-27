import type { CollectionConfig } from 'payload'

import { panelStrings } from '../lib/admin/strings'
import { withTorreCorrection } from './torre-correction'

// Todo el catálogo de monstruos de DofusDB: los que piden las misiones y los que nombran
// los combates de las guías.
export const Monsters: CollectionConfig = withTorreCorrection(
  {
    slug: 'monsters',
    labels: { singular: 'Monstruo de DofusDB', plural: 'Monstruos de DofusDB' },
    admin: {
      useAsTitle: 'name',
      group: panelStrings.groups.gameData,
      hideAPIURL: true,
      defaultColumns: ['name', 'dofusId'],
    },
    fields: [
      {
        name: 'dofusId',
        label: 'ID en DofusDB',
        type: 'number',
        required: true,
        unique: true,
        index: true,
      },
      { name: 'name', label: 'Nombre', type: 'text', required: true, localized: true },
      {
        name: 'iconId',
        label: 'ID de la imagen',
        type: 'number',
        admin: {
          // DofusDB lo llama gfxId. Nada se carga de DofusDB ni de Ankama al servir la web.
          description: 'ID de la imagen en el juego (gfxId).',
        },
      },
      {
        name: 'image',
        label: 'Imagen',
        type: 'upload',
        relationTo: 'media',
        admin: {
          description: 'Importada una vez de dofusdude a Media al refrescar los datos del juego.',
        },
      },
      {
        name: 'levels',
        label: 'Niveles de sus grados',
        type: 'number',
        hasMany: true,
        admin: { description: 'El nivel de cada grado, en el orden de DofusDB.' },
      },
      { name: 'boss', label: 'Jefe', type: 'checkbox' },
      { name: 'archmonster', label: 'Archimonstruo', type: 'checkbox' },
      {
        name: 'subAreaId',
        label: 'ID de su subzona en DofusDB',
        type: 'number',
        admin: { description: 'La primera subzona donde vive; su nombre y su área, en subareas.' },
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
