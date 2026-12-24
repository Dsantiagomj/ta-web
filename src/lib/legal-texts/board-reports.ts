// Lo que la política de privacidad dice de los reportes del tablero, aprobado por el dueño el 2026-12-24
// (docs/legal/), tal como lo escribe la migración 20261224_000500_legal_texts_board_reports. Congelado
// con ella: sin alias y sin importar textos del código, que pueden cambiar.
import type { LegalTexts } from './types'

export const BOARD_REPORTS_TEXTS: LegalTexts = {
  publishedDate: '23 de diciembre de 2026',
  pages: [
    {
      slug: 'politica-de-privacidad',
      tables: [],
      paragraphs: [
        {
          section: 'Si usas el tablero de anuncios',
          before:
            'Los moderadores no leen las conversaciones. Solo ven lo que alguien reporta y, si es un mensaje, los dos anteriores y los dos siguientes, sin saber quién lo reportó. Tres reportes ocultan un anuncio o un mensaje hasta que un moderador lo revisa. Si bloqueas a alguien, no se lo decimos.',
          find: ', sin saber quién lo reportó.',
          replace:
            '. No les decimos quién lo reportó, pero en una conversación de dos personas pueden deducirlo.',
        },
      ],
    },
  ],
}
