import { pageSection } from '@/components/site/nav'
import { monthOf } from '@/lib/almanax/day'
import type { AlmanaxData } from '@/lib/almanax/types'

import { AlmanaxView } from './AlmanaxView'
import { CalendarMonth } from './CalendarMonth'
import { plannerStrings } from './planner-strings'
import { TodayArt } from './TodayArt'
import { FinderAccess, Missing, Where } from './TodayParts'
import './almanax.css'

/** /almanax: el bonus y la ofrenda de hoy, el calendario con la lista de ofrendas y el buscador (DESIGN.md, Almanax). */
export function AlmanaxPage({ data }: { data: AlmanaxData }) {
  const { today, last, days } = data
  const byDate = new Map(days.map((day) => [day.date, day]))
  return (
    <main className="ax" id="contenido" {...pageSection('almanax')}>
      <AlmanaxView
        data={data}
        parts={{
          art: <TodayArt />,
          where: <Where />,
          missing: <Missing />,
          access: <FinderAccess />,
        }}
        calendar={
          last && (
            <>
              <CalendarMonth
                month={monthOf(today)}
                today={today}
                last={last}
                get={(date) => byDate.get(date)}
              />
              {/* El sitio de la lista (ShoppingList.tsx), que llega con el calendario que responde. */}
              <section className="ax-list" aria-labelledby="ax-list" aria-busy="true">
                <h2 id="ax-list">{plannerStrings.title}</h2>
                <p>{plannerStrings.hint}</p>
              </section>
            </>
          )
        }
      />
    </main>
  )
}
