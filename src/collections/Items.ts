import type { CollectionConfig } from 'payload'

import { panelStrings } from '../lib/admin/strings'
import { withTorreCorrection } from './torre-correction'

// Todo el catálogo de objetos de DofusDB: los de las misiones y cualquiera que una guía pida.
export const Items: CollectionConfig = withTorreCorrection(
  {
    slug: 'items',
    labels: { singular: 'Objeto del juego', plural: 'Objetos del juego' },
    admin: {
      useAsTitle: 'name',
      group: panelStrings.groups.gameData,
      hideAPIURL: true,
      defaultColumns: ['name', 'dofusId', 'level'],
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
      { name: 'level', label: 'Nivel', type: 'number' },
      { name: 'typeId', label: 'ID de tipo en el juego', type: 'number' },
      {
        name: 'typeName',
        label: 'Tipo',
        type: 'text',
        admin: {
          description: 'Qué es: «Piel», «Sombrero». Distingue objetos con el mismo nombre.',
        },
      },
      {
        name: 'superTypeId',
        label: 'ID de supertipo en el juego',
        type: 'number',
        admin: { description: '14 son los objetos de misión.' },
      },
      {
        name: 'iconId',
        label: 'ID del icono',
        type: 'number',
        admin: {
          // Nada se carga de DofusDB ni de Ankama al servir la web: solo se guarda el ID.
          description: 'ID de la imagen en el juego; el icono importado va en Icono.',
        },
      },
      {
        name: 'image',
        label: 'Icono',
        type: 'upload',
        relationTo: 'media',
        admin: {
          description: 'La del juego, que se trae una vez al refrescar los datos.',
        },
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
