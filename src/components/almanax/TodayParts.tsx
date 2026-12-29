import { SearchIcon } from '@/components/site/icons'
import { SANCTUARY } from '@/lib/almanax/sanctuary'
import { formatCoordinates, travelCommand } from '@/lib/guides/coordinates'

import { CopyPlace } from './CopyPlace'
import { FINDER_ID, finderStrings } from './finder-strings'
import { todayStrings as s } from './page-strings'

// Lo de la cabecera que es igual todos los días. Lo pinta el servidor: no pesa en el JavaScript.

/** Adónde se lleva la ofrenda, con el sitio que copia su /travel. */
export function Where() {
  const place = formatCoordinates(SANCTUARY)
  const travel = travelCommand(SANCTUARY)
  return (
    <p className="ax-today__where">
      {s.where} <CopyPlace place={place} travel={travel} label={s.copyPlace(place, travel)} />
    </p>
  )
}

/** En lugar del bonus, si los datos de hoy no están. */
export const Missing = () => (
  <p className="ax-today__bonus">
    <b>{s.missing.title}</b> {s.missing.text}
  </p>
)

/** Lleva al buscador de bonus sin bajar la página. */
export const FinderAccess = () => (
  <a className="ax-access" href={`#${FINDER_ID}`}>
    <SearchIcon />
    <span>{finderStrings.access}</span>
    <small>{finderStrings.premium}</small>
  </a>
)
