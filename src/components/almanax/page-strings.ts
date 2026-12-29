// Los textos del Almanax que solo pinta el servidor: así no pesan en el JavaScript de la página.
import type { IndexSeo } from '@/lib/site-copy/defaults'

export const almanaxSeo: IndexSeo = {
  title: 'Almanax de Dofus: bonus y ofrenda de hoy',
  description:
    'El bonus del Almanax de Dofus de hoy y la ofrenda que pide Ontoral Zo, con los próximos días y el calendario de todo el año en español.',
}

/** Lo que se cuenta del buscador de bonus a quien no tiene Premium. */
export const invitationText =
  'Con Premium, escribe una mazmorra, un oficio o un objeto y te decimos qué días toca, en todo el año. Y los añades a tu calendario.'
