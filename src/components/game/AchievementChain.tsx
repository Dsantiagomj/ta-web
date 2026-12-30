import type { ChainQuest } from '@/lib/achievements/chain'

import { cx } from '../ui/cx'
import { GAME_ICONS } from './game-icons'
import { gameStrings } from './strings'

const s = gameStrings.chain
const TROPHY = GAME_ICONS.achievement

/** La marca de cada misión: vacía, la de esta guía rellena y, al marcarla como hecha, un visto. */
const Mark = () => (
  <span className="chain__mark" aria-hidden="true">
    <svg viewBox="0 0 16 16">
      <path d="M3.5 8.6l3 3 6-7.2" />
    </svg>
  </span>
)

/**
 * La cadena del logro (DESIGN.md, Achievement chain): sus misiones en orden, unidas por una línea
 * que avanza al marcar la de esta guía como hecha. La de esta guía va en texto con aria-current y
 * las demás, enlazadas si tienen guía. Al final de un logro, la de los logros de su metalogro. Su CSS
 * va con el del final de la guía (quest-end.pcss).
 */
export function AchievementChain({
  name,
  href,
  quests,
  current,
  label = s.label,
}: {
  name: string
  /** La página del logro; sin publicar, sin enlace. */
  href?: string
  quests: ChainQuest[]
  /** El lugar de la misión de esta guía en quests. */
  current: number
  label?: string
}) {
  return (
    <nav className="chain" aria-label={label}>
      <p className="chain__name">
        {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en WebP */}
        <img
          src={TROPHY.src}
          width={TROPHY.size}
          height={TROPHY.size}
          alt=""
          loading="lazy"
          decoding="async"
        />
        {href ? <a href={href}>{name}</a> : name}
      </p>
      <ol className="chain__list" role="list">
        {quests.map((quest, index) => (
          <li
            key={`${index}-${quest.title}`}
            className={cx(
              index < current && 'chain__before',
              index === current && 'chain__here',
              index === current + 1 && 'chain__after',
            )}
          >
            <Mark />
            {quest.href ? (
              <a href={quest.href}>{quest.title}</a>
            ) : (
              <span aria-current={index === current ? 'page' : undefined}>{quest.title}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
