import { useMinimize } from '@/components/game/overlay/minimize'
import type { OverlayKind } from '@/components/game/overlay/open-window'
import { overlayStrings } from '@/components/game/overlay/strings'
import { useSettingsPanel, useWindowTools } from '@/components/game/overlay/window-parts'

import { DayIcon } from './DayIcon'
import { AmountControls, DaysChoice } from './ListControls'
import { offerWhen } from './offer-when'
import { plannerStrings as s } from './planner-strings'
import { almanaxStrings, number } from './strings'
import type { ShoppingList } from './use-shopping-list'

/**
 * La lista de ofrendas encima del juego (DESIGN.md, Game overlay): cuántas de cada día y, en cada
 * fila, el objeto y el total. Pulsar una fila copia el nombre. Los días, en los ajustes.
 */
export function AlmanaxWindow({
  win,
  kind,
  list,
}: {
  win: Window
  kind: OverlayKind
  list: ShoppingList
}) {
  const { plan, teams, signedIn, today, dates, times, offerings, pending } = list
  const tools = useWindowTools(win, s.window)
  const settings = useSettingsPanel(win, false, <DaysChoice plan={plan} />)
  const minimize = useMinimize(win)
  return (
    <div
      className="ov ax-win"
      data-size={tools.size}
      data-min={minimize.isMin ? '' : undefined}
      onClick={tools.onClick}
    >
      <header className="ov__top" inert={settings.isOpen}>
        <div className="ov__head">
          <p className="ov__title">{s.window}</p>
          <p className="ov__where" aria-live="polite">
            {dates.length > 0 ? s.summary(dates.length, times) : s.title}
          </p>
        </div>
        <div className="ov__tools">
          {!minimize.isMin && settings.button}
          {minimize.button}
        </div>
      </header>
      <div className="ax-win__in" inert={settings.isOpen}>
        <AmountControls plan={plan} teams={teams} signedIn={signedIn} />
        {dates.length === 0 && <p className="ax-win__say">{s.empty}</p>}
        <ul className="ax-items" role="list">
          {offerings.map((one) => (
            <li key={one.item}>
              <button
                type="button"
                data-copy={one.item}
                title={`${almanaxStrings.copy} ${one.item}`}
              >
                <DayIcon day={one} />
                <span className="ax-items__name">
                  <b>{one.item}</b>
                  <small>{offerWhen(one, today)}</small>
                </span>
                <strong>{s.total(number(one.total))}</strong>
                <span className="ax-copy" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {pending && <p className="ax-win__say">{pending === 'loading' ? s.loading : s.failed}</p>}
      </div>
      {kind === 'popup' && <p className="ov__warn">{overlayStrings.notOnTop}</p>}
      {settings.panel}
    </div>
  )
}
