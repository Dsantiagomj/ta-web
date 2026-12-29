import type { ReactNode } from 'react'

import { Button } from '@/components/ui/Button'

import { CopyButton } from './CopyButton'
import { DayIcon } from './DayIcon'
import { calendarStrings } from './later-strings'
import { AmountControls, DaysChoice } from './ListControls'
import { offerWhen } from './offer-when'
import { setPlan } from './plan-store'
import { plannerStrings as s } from './planner-strings'
import { almanaxStrings, number } from './strings'
import type { ShoppingList as List } from './use-shopping-list'

/** Lo que piden los días elegidos, sumado, al lado del calendario. */
export function ShoppingList({ list, open }: { list: List; open: ReactNode }) {
  const { plan, teams, today, dates, times, offerings, pending, retry } = list
  return (
    <section className="ax-list" aria-labelledby="ax-list">
      <div className="ax-list__head">
        <h2 id="ax-list">{s.title}</h2>
        {open}
      </div>
      <DaysChoice plan={plan} />
      <AmountControls plan={plan} teams={teams} />
      {dates.length > 0 ? (
        <>
          <div className="ax-list__sum">
            <p aria-live="polite">{s.summary(dates.length, times)}</p>
            <button type="button" className="ax-link" onClick={() => setPlan({ days: [] })}>
              {s.clear}
            </button>
          </div>
          <ul className="ax-items" role="list">
            {offerings.map((one) => (
              <li key={one.item}>
                <DayIcon day={one} />
                <span className="ax-items__name">
                  <b>{one.item}</b>
                  <small>{offerWhen(one, today)}</small>
                </span>
                <strong>{s.total(number(one.total))}</strong>
                <CopyButton
                  className="ax-copy ax-copy--icon"
                  text={one.item}
                  label={`${almanaxStrings.copy} ${one.item}`}
                >
                  {null}
                </CopyButton>
              </li>
            ))}
          </ul>
          {pending && (
            <div className="ax-list__more" role="status">
              {pending === 'loading' ? s.loading : s.failed}
              {pending === 'failed' && (
                <Button variant="secondary" onClick={retry}>
                  {calendarStrings.retry}
                </Button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="ax-list__more">
          <p>{s.empty}</p>
          <Button variant="secondary" onClick={() => setPlan({ days: 'week' })}>
            {s.week}
          </Button>
        </div>
      )}
    </section>
  )
}
