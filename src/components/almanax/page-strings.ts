// Los textos del Almanax que solo pinta el servidor: así no pesan en el JavaScript de la página.
import type { IndexSeo } from '@/lib/site-copy/defaults'

export const almanaxSeo: IndexSeo = {
  title: 'Almanax de Dofus: bonus y ofrenda de hoy',
  description:
    'El bonus del Almanax de Dofus de hoy y la ofrenda que pide Ontoral Zo, con los próximos días y el calendario de todo el año en español.',
}

/** Lo de la cabecera que es igual todos los días. */
export const todayStrings = {
  where: 'Desde el nivel 20, llévasela a Ontoral Zo al santuario del Almanax:',
  copyPlace: (place: string, command: string) => `${place}, copiar ${command}`,
  missing: {
    title: 'El Almanax de hoy no está disponible ahora mismo.',
    text: 'Vuelve en un rato: lo traemos del juego.',
  },
} as const

/** Lo que se cuenta del buscador de bonus y de la lista de ofrendas a quien no tiene Premium. */
export const invitationText =
  'Con Premium, escribe una mazmorra, un oficio o un objeto y te decimos qué días toca, en todo el año. Además, marca los días que quieras y te sumamos sus ofrendas para todos tus personajes, con la lista encima del juego.'
