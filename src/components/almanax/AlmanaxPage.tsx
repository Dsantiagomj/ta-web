import { plannerOpen } from '@/components/site/own-pages'
import { exampleSearch } from '@/lib/almanax/search'
import type { AlmanaxData } from '@/lib/almanax/types'

import { AlmanaxView } from './AlmanaxView'
import { Invitation } from './Invitation'
import { TodayArt } from './TodayArt'
import './almanax.css'

/** /almanax: el bonus y la ofrenda de hoy, los próximos días, el buscador y el calendario (DESIGN.md, Almanax). */
export function AlmanaxPage({ data }: { data: AlmanaxData }) {
  return (
    <main className="ax" id="contenido">
      <AlmanaxView
        data={data}
        art={<TodayArt />}
        invitation={plannerOpen(process.env) && <Invitation />}
        example={exampleSearch(data.days)}
      />
    </main>
  )
}
