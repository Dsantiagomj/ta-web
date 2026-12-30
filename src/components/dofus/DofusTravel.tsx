import { TRAVEL_ID } from '@/lib/dofus-guides/travel'
import { travelScript } from '@/lib/dofus-guides/travel-script'
import { inlineCss } from '@/lib/site/inline-css'

import sheet from './dofus-travel.pcss?raw'

const SHEET = inlineCss(sheet)

/**
 * El viaje entre el índice y las guías de los Dofus (travel-script.ts). Va al final de lo que tiene que
 * estar leído antes de la primera pintura: las piezas que viajan y, en el índice, las tarjetas.
 */
export const DofusTravel = () => (
  <>
    <style href="dofus-travel" precedence="medium">
      {SHEET}
    </style>
    <script id={TRAVEL_ID} dangerouslySetInnerHTML={{ __html: travelScript }} />
    <link rel="expect" href={`#${TRAVEL_ID}`} blocking="render" />
  </>
)
