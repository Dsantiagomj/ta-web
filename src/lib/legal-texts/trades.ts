// Los textos legales del intercambio de almas que aprobó el dueño el 2026-12-23 (docs/legal/), tal como
// los escribe la migración 20261224_001500_legal_texts_trades. Congelados con ella, igual que
// ./board.ts: parten de lo que publicó esa, y aquí va solo lo que cambia. Sin fecha publicada: la de
// la privacidad depende de cuándo salga lo de ./board-reports.ts.
import { BOARD_TEXTS } from './board'
import { tableHash } from './plan'
import type { LegalTexts, TableChange } from './types'

type Row = readonly string[]

/** Una tabla del tablero con filas nuevas detrás de otra y filas que cambian, por su primera celda. */
function tableWith(
  slug: string,
  section: string,
  { after, rows, changed = [] }: { after: string; rows: readonly Row[]; changed?: [string, Row][] },
): TableChange {
  const board = BOARD_TEXTS.pages
    .find((page) => page.slug === slug)!
    .tables.find((table) => table.section === section)!.after
  const at = (name: string) => {
    const found = board.findIndex(([first]) => first === name)
    if (found < 0) throw new Error(`No hay una fila «${name}» en «${section}»`)
    return found
  }
  const next: Row[] = [...board]
  for (const [name, row] of changed) next[at(name)] = row
  next.splice(at(after) + 1, 0, ...rows)
  return { section, before: tableHash(board), after: next }
}

const PRIVACY = 'politica-de-privacidad'
const COOKIES = 'politica-de-cookies'

export const TRADES_TEXTS: LegalTexts = {
  pages: [
    {
      slug: PRIVACY,
      insertions: [
        {
          after:
            'No compartas en el tablero tu contraseña ni datos personales, tuyos o de otras personas: teléfono, dirección, redes o lugar de estudio o trabajo.',
          before: 'Panel de administración',
          heading: 'Si cambias almas',
          paragraphs: [
            [
              'Cambiar almas es opcional. Mientras no ofrezcas tus repetidas, no sales en la lista de nadie.',
            ],
            [
              'Si las ',
              { bold: 'ofreces' },
              ', quienes tienen cuenta y un personaje en tu mismo servidor ven el nombre, la clase y el servidor de tu personaje, qué almas repetidas das y cuántas, ',
              { bold: 'qué almas te faltan' },
              ' de las que esa persona tiene repetidas, y si entraste hoy o esta semana. No mostramos nunca tu correo ni el nombre de tu cuenta. Puedes dejar de ofrecerlas cuando quieras. Si pasas 14 días sin entrar, dejas de salir hasta que vuelvas.',
            ],
            [
              'Un ',
              { bold: 'intercambio' },
              ' y su conversación los leen solo las dos personas que lo hacen. Si ofreces un cambio a alguien, esa persona ve tu personaje y las almas que propones, aunque no publiques tus repetidas. Un mensaje enviado no se puede borrar suelto: se borra con el intercambio o con tu cuenta, o si lo borra un moderador.',
            ],
            [
              'Cuando confirmas un cambio, actualizamos las almas de tu lista del Ocre. Guardamos cuántas tenías antes para que puedas deshacerlo.',
            ],
            [
              'Los moderadores no leen las conversaciones. Si alguien reporta un mensaje, ven ese mensaje, los dos anteriores y los dos siguientes. Si reporta a una persona, ven los últimos cuatro mensajes. No les decimos quién hizo el reporte, pero en un intercambio, al ser solo dos personas, pueden deducirlo. Si bloqueas a alguien, no se lo decimos.',
            ],
            [
              'No compartas en una conversación tu contraseña ni datos personales, tuyos o de otras personas.',
            ],
          ],
        },
      ],
      paragraphs: [
        {
          section: 'Panel de administración',
          before:
            'Quienes editan el contenido tienen un usuario con nombre, correo y clave cifrada. Es un acceso aparte del de los miembros. Los moderadores de los comentarios y del tablero son usuarios del panel con ese permiso.',
          find: 'Los moderadores de los comentarios y del tablero son',
          replace: 'Los moderadores de los comentarios, del tablero y de los intercambios son',
        },
        {
          section: '9. Menores',
          before:
            'En el tablero de anuncios se escriben miembros que no se conocen, y algunos pueden ser menores. Si alguien te incomoda o te pide datos personales, repórtalo y bloquéalo desde el menú de su mensaje.',
          find: 'En el tablero de anuncios se escriben',
          replace: 'En el tablero de anuncios y en los intercambios de almas se escriben',
        },
      ],
      tables: [
        tableWith(PRIVACY, 'Si creas una cuenta', {
          after:
            'Conversaciones del tablero en las que estás y cuándo leíste cada una por última vez',
          rows: [
            [
              'Almas que ofreces para cambiar: si publicas tus repetidas, desde cuándo y cuántas te guardas',
              'Mostrarlas, con las que te faltan, a quienes tienen cuenta y un personaje en tu servidor, para que encuentres con quién cambiar',
            ],
            [
              'Intercambios de almas: con quién, qué da cada uno en cada oferta, en qué va, las fechas y cuándo lo leíste por última vez',
              'Hacer el intercambio y avisarte de lo nuevo',
            ],
            [
              'Mensajes de un intercambio: el texto, el personaje con el que escribes y la fecha',
              'Mostrarlos a la otra persona del intercambio',
            ],
            [
              'Lo que cambió en tus almas al confirmar un intercambio: cuántas tenías y cuántas quedaron',
              'Dejarte deshacerlo',
            ],
          ],
          changed: [
            [
              'Personajes: nombre y, si los eliges, clase, sexo, servidor y nivel',
              [
                'Personajes: nombre y, si los eliges, clase, sexo, servidor y nivel',
                'Organizar tu progreso y, si usas el tablero o cambias almas, decir con quién juegas',
              ],
            ],
            [
              'Personas que bloqueas en el tablero y la fecha',
              [
                'Personas que bloqueas en el tablero o en un intercambio y la fecha',
                'Que no veas lo suyo ni esa persona lo tuyo',
              ],
            ],
            [
              'Reportes que haces de un comentario, un anuncio o un mensaje: cuál, el motivo y la fecha',
              [
                'Reportes que haces de un comentario, un anuncio, un mensaje o una persona: cuál, el motivo y la fecha',
                'Moderar los comentarios, el tablero y los intercambios',
              ],
            ],
            [
              'Bloqueo para comentar y para publicar y responder en el tablero, si un moderador lo decide',
              [
                'Bloqueo para comentar, para publicar y responder en el tablero y para cambiar almas, si un moderador lo decide',
                'Impedir que vuelvas a hacerlo',
              ],
            ],
          ],
        }),
        tableWith(PRIVACY, '3. Para qué usamos los datos y con qué base legal', {
          after: 'Publicar tus anuncios del tablero y hacer llegar tus mensajes',
          rows: [
            [
              'Mostrar las almas que ofreces y las que te faltan, y hacer llegar tus ofertas y mensajes',
              'Ejecución del servicio que pides (art. 6.1.b)',
            ],
          ],
          changed: [
            [
              'Moderar los comentarios y el tablero: revisar reportes, ocultar o borrar lo reportado y bloquear cuentas',
              [
                'Moderar los comentarios, el tablero y los intercambios: revisar reportes, ocultar o borrar lo reportado y bloquear cuentas',
                'Interés legítimo en mantener un sitio respetuoso y libre de abusos (art. 6.1.f)',
              ],
            ],
          ],
        }),
        tableWith(PRIVACY, '6. Cuánto tiempo los conservamos', {
          after: 'Anuncios y mensajes del tablero reportados',
          rows: [
            [
              'Almas que ofreces para cambiar',
              'Hasta que dejes de ofrecerlas, o borres el personaje o la cuenta',
            ],
            [
              'Intercambios de almas y sus conversaciones',
              'Hay 3 días para contestar cada oferta y 7 para confirmar un cambio aceptado. Cuando termina, se puede leer 7 días más y después se borra todo',
            ],
            [
              'Intercambios reportados',
              'Hasta que un moderador los revise y, como mucho, 30 días más del plazo anterior. Durante ese tiempo solo los ven los moderadores, y no salen en la descarga de tus datos',
            ],
          ],
          changed: [
            [
              'Datos de la cuenta, personajes, imagen, progreso, planificador, notas, guías guardadas y grupos',
              [
                'Datos de la cuenta, personajes, imagen, progreso, planificador, notas, guías guardadas y grupos',
                'Mientras tengas la cuenta. Si la borras, se borran en ese momento, también tus anuncios y mensajes del tablero y tus intercambios con su conversación, aunque estén reportados',
              ],
            ],
            [
              'Personas que bloqueas en el tablero',
              [
                'Personas que bloqueas',
                'Hasta que las desbloqueas, o una de las dos cuentas se borra',
              ],
            ],
            [
              'Bloqueo para comentar y para publicar y responder en el tablero, y bloqueo de la cuenta',
              [
                'Bloqueo para comentar, para publicar y responder en el tablero y para cambiar almas, y bloqueo de la cuenta',
                'Mientras exista tu cuenta',
              ],
            ],
          ],
        }),
        tableWith(PRIVACY, '8. Cookies y almacenamiento del navegador', {
          after: 'ta-web:tablero-aviso',
          rows: [
            [
              'ta-web:tablero-intercambios-vuelta',
              'Almacenamiento de la pestaña, solo si abres los intercambios desde la lista del Ocre',
              'Recordar el sitio exacto del que venías, para volver a él',
              'Hasta que vuelves, cierras la pestaña o cierras sesión',
            ],
            [
              'ta-web:tablero-intercambios-aviso',
              'Almacenamiento local, solo si hay algo nuevo en un intercambio tuyo',
              'Recordar lo último de lo que te avisamos, para no repetir el aviso',
              'Hasta que cierras sesión',
            ],
          ],
          changed: [
            [
              'ta-web:tablero-borradores',
              [
                'ta-web:tablero-borradores',
                'Almacenamiento de la pestaña, solo si escribes en el tablero o en un intercambio',
                'Guardar lo que escribes y aún no envías',
                'Hasta que lo envías, cierras la pestaña o cierras sesión',
              ],
            ],
          ],
        }),
      ],
    },
    {
      slug: COOKIES,
      paragraphs: [],
      tables: [
        tableWith(COOKIES, 'Almacenamiento del navegador', {
          after: 'ta-web:tablero-aviso',
          rows: [
            [
              'ta-web:tablero-intercambios-vuelta (almacenamiento de la pestaña)',
              'Solo si abres los intercambios desde la lista del Ocre. Recuerda el sitio exacto del que venías, para volver a él',
              'Hasta que vuelves, cierras la pestaña o cierras sesión',
            ],
            [
              'ta-web:tablero-intercambios-aviso',
              'Solo si hay algo nuevo en un intercambio tuyo. Recuerda lo último de lo que te avisamos, para no repetir el aviso',
              'Hasta que cierras sesión',
            ],
          ],
          changed: [
            [
              'ta-web:tablero-borradores (almacenamiento de la pestaña)',
              [
                'ta-web:tablero-borradores (almacenamiento de la pestaña)',
                'Solo si escribes en el tablero de anuncios o en un intercambio. Guarda lo que escribes y aún no envías',
                'Hasta que lo envías, cierras la pestaña o cierras sesión',
              ],
            ],
          ],
        }),
      ],
    },
  ],
}
