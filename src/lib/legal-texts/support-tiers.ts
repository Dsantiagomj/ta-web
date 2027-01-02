// Lo que da cada importe de una donación de Ko-fi, en los términos (docs/legal/), tal como lo escribe la
// migración 20270102_170000_legal_texts_support_tiers. Congelado con ella: parte de lo que dejó
// ./support-minimum.ts.
import type { LegalTexts } from './types'

export const SUPPORT_TIERS_TERMS: LegalTexts = {
  pages: [
    {
      slug: 'terminos',
      tables: [],
      paragraphs: [
        {
          section: 'Premium por donar en Ko-fi',
          before:
            'Qué da Premium. Una donación en Ko-fi de 4 euros o más da 30 días de Premium. Las cuotas de una membresía de Ko-fi cuentan igual. Las donaciones más pequeñas se agradecen igual, pero no dan Premium ni se suman entre sí.',
          find: 'Una donación en Ko-fi de 4 euros o más da 30 días de Premium.',
          replace:
            'Una donación en Ko-fi da Premium según su importe: 30 días desde 4 euros, 3 meses (90 días) desde 10, 6 meses (180 días) desde 18 y 12 meses (365 días) desde 32. Si lo que sobra llega a otro de esos importes, también suma: 14 euros dan 120 días.',
        },
        {
          section: 'Premium por donar en Ko-fi',
          before:
            'Cómo se cuentan los días. Cada donación suma 30 días a los que te quedan, sea cual sea el importe. Premium no se renueva solo desde esta web: cuando se acaban los días, tu cuenta vuelve a ser gratis y conservas tu progreso.',
          find: 'Cada donación suma 30 días a los que te quedan, sea cual sea el importe.',
          replace: 'Los días de cada donación se suman a los que te quedan.',
        },
      ],
    },
  ],
}
