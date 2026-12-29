import type { AlmanaxDay } from '@/lib/almanax/types'

import { CopyButton } from './CopyButton'
import { almanaxStrings as s } from './strings'

/** Cuánto se pide de qué, y el botón que copia el nombre para buscarlo en el juego. */
export const OfferName = ({ day: { quantity, item } }: { day: AlmanaxDay }) => (
  <span className="ax-name">
    <b>{s.amount(quantity, item)}</b>
    <CopyButton className="ax-copy" text={item} label={`${s.copy} ${item}`}>
      {s.copy}
    </CopyButton>
  </span>
)
