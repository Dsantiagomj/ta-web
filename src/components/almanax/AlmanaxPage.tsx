import { pageSection } from '@/components/site/nav'
import { plannerOpen } from '@/components/site/own-pages'
import { monthOf } from '@/lib/almanax/day'
import { exampleSearch } from '@/lib/almanax/search'
import type { AlmanaxData } from '@/lib/almanax/types'

import { AlmanaxView } from './AlmanaxView'
import { CalendarMonth } from './CalendarMonth'
import { Invitation } from './Invitation'
import { TodayArt } from './TodayArt'
import { FinderAccess, Missing, Where } from './TodayParts'
import './almanax.css'

/** /almanax: el bonus y la ofrenda de hoy, los próximos días, el buscador y el calendario (DESIGN.md, Almanax). */
export function AlmanaxPage({ data }: { data: AlmanaxData }) {
  const { today, last, days } = data
  const byDate = new Map(days.map((day) => [day.date, day]))
  return (
    <main className="ax" id="contenido" {...pageSection('almanax')}>
      <AlmanaxView
        data={data}
        parts={{ art: <TodayArt />, where: <Where />, missing: <Missing /> }}
        finder={
          plannerOpen(process.env)
            ? {
                access: <FinderAccess />,
                invitation: <Invitation />,
                example: exampleSearch(days),
              }
            : null
        }
        calendar={
          last && (
            <CalendarMonth
              month={monthOf(today)}
              today={today}
              last={last}
              get={(date) => byDate.get(date)}
            />
          )
        }
      />
    </main>
  )
}
