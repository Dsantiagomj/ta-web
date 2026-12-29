import { useId, useState } from 'react'

import { Choice } from '@/components/game/overlay/Choice'
import { ALMANAX_PATH } from '@/lib/almanax/path'
import { clampCount, MAX_COUNT, teamOf } from '@/lib/almanax/plan'
import { entrarHref } from '@/lib/members/client/next-path'

import { setPlan } from './plan-store'
import { plannerStrings as s } from './planner-strings'
import type { ShoppingList } from './use-shopping-list'

/** Los días que se cuentan desde hoy; ninguno marcado si se eligieron en el calendario. */
export const DaysChoice = ({ plan }: Pick<ShoppingList, 'plan'>) => (
  <Choice
    legend={s.days}
    value={typeof plan.days === 'string' ? plan.days : null}
    options={s.ranges}
    onPick={(days) => setPlan({ days })}
  />
)

/** «−», el número, que también se escribe, y «+». */
function CountField({ count }: { count: number }) {
  // Lo que se está escribiendo: puede quedar vacío un momento.
  const [draft, setDraft] = useState<string | null>(null)
  const step = (by: 1 | -1) => {
    setDraft(null)
    setPlan({ count: clampCount(count + by) })
  }
  return (
    <div className="ax-count" role="group" aria-label={s.count}>
      <button type="button" aria-label={s.less} aria-disabled={count <= 1} onClick={() => step(-1)}>
        −
      </button>
      <input
        inputMode="numeric"
        autoComplete="off"
        aria-label={s.count}
        value={draft ?? count}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          const typed = event.target.value.trim()
          if (!/^\d{0,3}$/.test(typed)) return
          setDraft(typed)
          if (Number(typed) >= 1) setPlan({ count: Number(typed) })
        }}
        onBlur={() => setDraft(null)}
      />
      <button
        type="button"
        aria-label={s.more}
        aria-disabled={count >= MAX_COUNT}
        onClick={() => step(1)}
      >
        +
      </button>
    </div>
  )
}

/** Cuántas ofrendas de cada día: para un personaje, para los de un servidor o las que se escriban. */
export function AmountControls({
  plan,
  teams,
  signedIn,
}: Pick<ShoppingList, 'plan' | 'teams' | 'signedIn'>) {
  const id = useId()
  return (
    <div className="ax-amount">
      <Choice
        legend={s.amount}
        value={plan.mode}
        options={s.modes}
        onPick={(mode) => setPlan({ mode })}
      />
      {plan.mode === 'server' &&
        (teams.length > 0 ? (
          <div className="ax-server">
            <label htmlFor={id}>{s.server}</label>
            <select
              id={id}
              value={teamOf(teams, plan.server)?.name}
              onChange={(event) => setPlan({ server: event.target.value })}
            >
              {teams.map(({ name, characters }) => (
                <option key={name} value={name}>
                  {s.team(name, characters)}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p className="ax-server">
            {signedIn ? s.noServer : s.signedOut}
            <a href={signedIn ? '/cuenta/personaje' : entrarHref(ALMANAX_PATH)}>
              {signedIn ? s.characters : s.signIn}
            </a>
            .
          </p>
        ))}
      {plan.mode === 'free' && <CountField count={plan.count} />}
    </div>
  )
}
