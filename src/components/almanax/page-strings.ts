// Los textos del Almanax que solo pinta el servidor: así no pesan en el JavaScript de la página.
import type { IndexSeo } from '@/lib/site-copy/defaults'

export const almanaxSeo: IndexSeo = {
  title: 'Almanax de Dofus: bonus y ofrenda de hoy',
  description:
    'El bonus del Almanax de Dofus de hoy y la ofrenda que pide Ontoral Zo, con el calendario y un buscador de los bonus de todo el año en español.',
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
