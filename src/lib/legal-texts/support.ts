// Las donaciones de Ko-fi que dan Premium, en los textos legales (docs/legal/), tal como los escribe
// la migración 20261230_150000_legal_texts_support. Congelados con ella, igual que ./shared-until.ts:
// parten de lo último que se publicó en cada tabla. Los términos van aparte: es otra página, y que no
// se pueda cambiar no debe parar a la de privacidad.
import { LEGAL_TEXTS } from './content'
import { GAMES_TEXTS } from './games'
import { tableHash } from './plan'
import type { LegalTexts, TableChange } from './types'

type Row = readonly string[]

const PRIVACY = 'politica-de-privacidad'

/** La tabla que publicaron esos textos, con filas nuevas detrás de otra (por su primera celda). */
function tableWith(texts: LegalTexts, section: string, after: string, ...rows: Row[]): TableChange {
  const published = texts.pages
    .find((page) => page.slug === PRIVACY)!
    .tables.find((table) => table.section === section)!.after
  const at = published.findIndex(([first]) => first === after)
  if (at < 0) throw new Error(`No hay una fila «${after}» en «${section}»`)
  const next = [...published.slice(0, at + 1), ...rows, ...published.slice(at + 1)]
  return { section, before: tableHash(published), after: next }
}

export const SUPPORT_TEXTS: LegalTexts = {
  pages: [
    {
      slug: PRIVACY,
      paragraphs: [],
      insertions: [
        {
          after:
            'Si no quieres salir en ella, juega solo partidas libres. Tampoco sales si no tienes un personaje con clase o si un moderador te bloqueó.',
          before: 'Panel de administración',
          heading: 'Si donas a Torre en Ko-fi',
          paragraphs: [
            [
              'Pagas en Ko-fi, nunca aquí: no recibimos los datos de tu tarjeta. Ko-fi nos avisa de cada donación, ',
              { bold: 'también si no tienes cuenta en esta web' },
              ', para dar Premium a quien donó.',
            ],
            [
              'De cada donación recibimos tu nombre, tu correo, el mensaje, el importe y la fecha. El mensaje solo se usa para buscar en él tu código. Ni el mensaje ni el correo se guardan.',
            ],
            [
              'Si sabemos de qué cuenta es, le damos el Premium y borramos el nombre. Si no, guardamos un tiempo el nombre, el importe, la fecha y una huella cifrada del correo, por si esa cuenta aparece (ver el apartado 6). Los administradores pueden ver ese nombre, el importe y la fecha.',
            ],
          ],
        },
      ],
      tables: [
        tableWith(
          GAMES_TEXTS,
          'Si creas una cuenta',
          'Estado de Premium: origen, plan, estado y fin del periodo',
          [
            'Donaciones en Ko-fi que te dieron Premium: su identificador, la fecha, el importe y una huella cifrada del correo con el que donaste',
            'Darte los días de Premium de cada una, una sola vez',
          ],
          ['Tu código para las donaciones de Ko-fi', 'Saber qué donaciones son tuyas'],
        ),
        tableWith(
          GAMES_TEXTS,
          '3. Para qué usamos los datos y con qué base legal',
          'Guardar tus retos diarios de los juegos y mostrar tu puesto en la clasificación',
          [
            'Darte Premium por una donación en Ko-fi',
            'Ejecución del servicio que pides (art. 6.1.b)',
          ],
          [
            'Guardar un tiempo las donaciones que no sabemos de qué cuenta son',
            'Interés legítimo en dar el Premium a quien donó (art. 6.1.f)',
          ],
        ),
        tableWith(LEGAL_TEXTS, '4. Quién recibe tus datos', 'Discord', [
          'Ko-fi',
          'Donaciones a Torre',
          'Lo que escribes allí al donar, con tu código si lo pones. No le damos nada de tu cuenta',
        ]),
        tableWith(
          GAMES_TEXTS,
          '6. Cuánto tiempo los conservamos',
          'Retos diarios de los juegos',
          ['Donaciones que te dieron Premium y tu código para ellas', 'Mientras tengas la cuenta'],
          ['Donaciones que no sabemos de qué cuenta son', '90 días. Después se borran'],
        ),
      ],
    },
  ],
}

export const SUPPORT_TERMS: LegalTexts = {
  pages: [
    {
      slug: 'terminos',
      paragraphs: [],
      tables: [],
      insertions: [
        {
          after:
            'Hacemos lo posible por tener el sitio siempre disponible, pero no garantizamos que funcione sin interrupciones ni errores. Puede haber paradas por mantenimiento, fallos de proveedores o causas ajenas a nosotros. Las guías se basan en el juego, que cambia: pueden quedar desactualizadas, y no garantizamos que sean exactas en todo momento.',
          before: '8. Cambios en el servicio',
          heading: 'Premium por donar en Ko-fi',
          paragraphs: [
            [
              { bold: 'Qué da Premium.' },
              ' Una donación en Ko-fi de 3,99 dólares o euros, o más, da 30 días de Premium. Las cuotas de una membresía de Ko-fi cuentan igual. Las donaciones más pequeñas se agradecen igual, pero no dan Premium ni se suman entre sí.',
            ],
            [
              { bold: 'Cómo se cuentan los días.' },
              ' Cada donación suma 30 días a los que te quedan, sea cual sea el importe. Premium no se renueva solo desde esta web: cuando se acaban los días, tu cuenta vuelve a ser gratis y conservas tu progreso.',
            ],
            [
              { bold: 'De quién es cada donación.' },
              ' Lo sabemos por tu código en el mensaje o por el correo de tu cuenta. Si donaste y no te llegó Premium, escríbenos antes de 90 días a torrentearcano@gmail.com.',
            ],
            [
              { bold: 'Pagos y devoluciones.' },
              ' El pago lo gestiona Ko-fi con sus propias condiciones, y una membresía se cancela allí. Si te devuelven un pago, podemos retirar los días que dio.',
            ],
          ],
        },
      ],
    },
  ],
}
