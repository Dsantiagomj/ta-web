// El mínimo de una donación de Ko-fi que da Premium, corregido a 4 euros, en los términos (docs/legal/), tal
// como lo escribe la migración 20261230_200000_legal_texts_support_minimum. Congelado con ella: parte de
// lo que publicó ./support.ts.
import type { LegalTexts } from './types'

export const SUPPORT_MINIMUM_TERMS: LegalTexts = {
  pages: [
    {
      slug: 'terminos',
      tables: [],
      paragraphs: [
        {
          section: 'Premium por donar en Ko-fi',
          before:
            'Qué da Premium. Una donación en Ko-fi de 3,99 dólares o euros, o más, da 30 días de Premium. Las cuotas de una membresía de Ko-fi cuentan igual. Las donaciones más pequeñas se agradecen igual, pero no dan Premium ni se suman entre sí.',
          find: 'de 3,99 dólares o euros, o más, da',
          replace: 'de 4 euros o más da',
        },
      ],
    },
  ],
}
