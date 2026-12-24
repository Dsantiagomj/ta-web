// Lo que guardan los juegos y lo que enseña su clasificación, en los textos legales (docs/legal/), tal
// como lo escribe la migración 20261224_181000_legal_texts_games. Congelado con ella, igual que
// ./trades.ts: parte de lo que publicó esa, y aquí va solo lo nuevo. Sin fecha publicada: depende de
// cuándo salió lo anterior.
import { tableHash } from './plan'
import { TRADES_TEXTS } from './trades'
import type { LegalTexts, TableChange } from './types'

type Row = readonly string[]

/** Una tabla ya publicada con una fila nueva detrás de otra, que se dice por su primera celda. */
function tableWith({
  slug,
  section,
  after,
  row,
}: {
  slug: string
  section: string
  after: string
  row: Row
}): TableChange {
  const published = TRADES_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const at = published.findIndex(([first]) => first === after)
  if (at < 0) throw new Error(`No hay una fila «${after}» en «${section}»`)
  const next = [...published]
  next.splice(at + 1, 0, row)
  return { section, before: tableHash(published), after: next }
}

const PRIVACY = 'politica-de-privacidad'
const COOKIES = 'politica-de-cookies'

export const GAMES_TEXTS: LegalTexts = {
  pages: [
    {
      slug: PRIVACY,
      insertions: [
        {
          after:
            'No compartas en una conversación tu contraseña ni datos personales, tuyos o de otras personas.',
          before: 'Panel de administración',
          heading: 'Si juegas al reto del día',
          paragraphs: [
            [
              'Las partidas libres no se guardan en tu cuenta. Tu mejor partida queda solo en tu navegador (ver el apartado 8).',
            ],
            [
              'El reto del día se guarda, porque suma puntos en la clasificación del mes. La clasificación es ',
              { bold: 'pública' },
              ': cualquiera puede verla, también sin cuenta. Muestra el nombre de tu personaje principal, la imagen de su clase, su servidor, tus puntos y cuántos retos jugaste ese mes. No mostramos nunca tu correo ni el nombre de tu cuenta.',
            ],
            [
              'Si no quieres salir en ella, juega solo partidas libres. Tampoco sales si no tienes un personaje con clase o si un moderador te bloqueó.',
            ],
          ],
        },
      ],
      paragraphs: [],
      tables: [
        tableWith({
          slug: PRIVACY,
          section: 'Si creas una cuenta',
          after:
            'Lo que cambió en tus almas al confirmar un intercambio: cuántas tenías y cuántas quedaron',
          row: [
            'Retos diarios de los juegos: el juego, el día, la ronda en la que vas, cuántos nombres fallaste en ella, tus puntos y cuándo viste o contestaste la última',
            'Darte los puntos, dejarte seguir un reto a medias y hacer la clasificación del mes',
          ],
        }),
        tableWith({
          slug: PRIVACY,
          section: '3. Para qué usamos los datos y con qué base legal',
          after:
            'Mostrar las almas que ofreces y las que te faltan, y hacer llegar tus ofertas y mensajes',
          row: [
            'Guardar tus retos diarios de los juegos y mostrar tu puesto en la clasificación',
            'Ejecución del servicio que pides (art. 6.1.b)',
          ],
        }),
        tableWith({
          slug: PRIVACY,
          section: '6. Cuánto tiempo los conservamos',
          after: 'Intercambios reportados',
          row: [
            'Retos diarios de los juegos',
            'Mientras tengas la cuenta. Si la borras, se borran en ese momento y dejas de salir en la clasificación',
          ],
        }),
        tableWith({
          slug: PRIVACY,
          section: '8. Cookies y almacenamiento del navegador',
          after: 'ta-web:tablero-intercambios-aviso',
          row: [
            'ta-web:juegos',
            'Almacenamiento local, solo si juegas',
            'Recordar tu mejor partida de cada juego. No te identifica',
            'Hasta que la borres',
          ],
        }),
      ],
    },
    {
      slug: COOKIES,
      paragraphs: [],
      tables: [
        tableWith({
          slug: COOKIES,
          section: 'Almacenamiento del navegador',
          after: 'ta-web:tablero-intercambios-aviso',
          row: [
            'ta-web:juegos',
            'Solo si juegas a uno de los juegos. Recuerda tu mejor partida de cada uno. No te identifica',
            'Hasta que lo borres',
          ],
        }),
      ],
    },
  ],
}
