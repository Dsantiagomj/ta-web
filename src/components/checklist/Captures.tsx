import { STONE_ICONS } from '@/components/game/game-icons'
import { IconWell } from '@/components/game/IconWell'
import { CopyName } from '@/components/game/Item'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'
import { Checkbox } from '@/components/ui/Checkbox'
import type { StepView } from '@/lib/checklists/page'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { GameIcon } from './icons'
import { progressStrings as p } from './progress-strings'

/**
 * Las almas que se capturan en el paso para el Dofus Ocre: cada jefe con su piedra de alma y la
 * casilla de su alma, la misma de la checklist del Ocre (`souls` del progreso). No cuentan para
 * el paso.
 */
export function Captures({
  captures,
  id,
}: {
  captures: NonNullable<StepView['captures']>
  id: string
}) {
  return (
    <section className="ck-sec ck-souls" aria-labelledby={id}>
      <h3 className="ck-h3" id={id}>
        {s.captures}
      </h3>
      <p className="ck-q__howto">
        {s.capturesHowto}{' '}
        {captures.href ? (
          <a href={captures.href} {...NEW_TAB}>
            {captures.name}
            <NewTabNote />
          </a>
        ) : (
          captures.name
        )}
        .
      </p>
      <div className="ck-needs__g">
        <ul role="list" className="needs__items">
          {captures.souls.map((soul) => (
            <li key={soul.id} className="row ck-need">
              <Checkbox
                className="ck-js"
                data-ck-soul={soul.id}
                disabled
                data-ck-wait
                aria-label={p.soulCaptured(soul.name)}
              />
              {soul.image ? <IconWell image={soul.image} /> : <IconWell icon="combat" />}
              <span className="ck-need__t">
                <span>{soul.name}</span>
                <span className="ck-stone">
                  <GameIcon file={STONE_ICONS[soul.stone.id]} px={22} />
                  <span className="copyhost">
                    <CopyName name={soul.stone.name} />
                  </span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
