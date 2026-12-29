import type { NextQuestCardData } from '@/lib/guides/page'

import { gameStrings } from './strings'

const s = gameStrings.next

/** «Nivel **25**. Te la da Kerubim Crepin **[3,-17]** al terminar esta.», con lo que se sepa. */
export function NextQuestMeta({
  card: { level, npc, coordinates },
  className,
}: {
  card: NextQuestCardData
  className: string
}) {
  if (level == null && !npc) return null
  return (
    <span className={className}>
      {level != null && (
        <>
          {s.level} <b>{level}</b>.
        </>
      )}
      {level != null && npc && ' '}
      {npc && (
        <>
          {s.givenBy} {npc}
          {coordinates && (
            <>
              {' '}
              <b>{`[${coordinates.x},${coordinates.y}]`}</b>
            </>
          )}{' '}
          {s.afterThis}
        </>
      )}
    </span>
  )
}
