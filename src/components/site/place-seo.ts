// Lo que enseñan los buscadores y la vista previa al compartir de las páginas de las cuentas que
// cuentan qué son sin sesión. Aparte de los textos de cada página, que los baja el navegador.
import type { IndexSeo } from '@/lib/site-copy/defaults'

export const placeSeo = {
  tablero: {
    title: 'Tablero: encuentra grupo en Dofus',
    description:
      'Encuentra gente para una mazmorra, una misión o un paso de Dofus. Escríbanse aquí aunque no jueguen a la misma hora.',
  },
  intercambios: {
    title: 'Intercambio de almas de Dofus',
    description:
      'Cambia los archimonstruos y jefes de Dofus que te sobran por los que te faltan, con gente de tu servidor.',
  },
  planificador: {
    title: 'Planificador de Dofus',
    description:
      'Elige los Dofus que quieres y te armamos la ruta: solo las misiones que le faltan a tu personaje, en el orden en que se pueden hacer y juntas por zona.',
  },
} satisfies Record<string, IndexSeo>
