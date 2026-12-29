import type { AlmanaxData } from '@/lib/almanax/types'

import { AlmanaxView } from './AlmanaxView'
import './almanax.css'

/** /almanax: el bonus y la ofrenda de hoy, los próximos días y el calendario (DESIGN.md, Almanax). */
export function AlmanaxPage({ data }: { data: AlmanaxData }) {
  return (
    <main className="ax" id="contenido">
      <AlmanaxView data={data} />
    </main>
  )
}
