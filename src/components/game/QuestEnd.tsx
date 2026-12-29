import { ArrowIcon } from '@/components/site/icons'
import { PREMIUM_HREF, premiumStrings } from '@/components/members/premium/PremiumLock'
import { LockIcon } from '@/components/members/row-icons'
import { Picture } from '@/components/ui/Picture'
import type { GuideEnding, NextStop } from '@/lib/guides/ending'
import { inlineCss } from '@/lib/site/inline-css'

import { AchievementChain } from './AchievementChain'
import { NextQuestMeta } from './NextQuestMeta'
import { questDoneStrings } from './quest-done-strings'
import sheet from './quest-end.pcss?raw'
import { QuestDoneControl } from './QuestDone'
import { gameStrings } from './strings'

const s = gameStrings.end

// Dentro del HTML y no en game.css: solo la usan las guías de misión (docs/agents/nextjs.md).
const SHEET = inlineCss(sheet)

// El paisaje llena la sección, que en el móvil es más alta que ancha.
const SCENE_SIZES = '(max-width: 47.99rem) 60rem, 100vw'

/** Toda la pieza es un enlace: el título grande y, debajo, el botón que dice adónde lleva. */
function Next({ next }: { next: NextStop }) {
  const quest = next.kind === 'quest'
  return (
    <a
      className="fin__next"
      href={quest ? next.card.href : next.href}
      data-next-quest={quest ? '' : undefined}
    >
      <span className="fin__kicker">{quest ? gameStrings.next.eyebrow : s.nextAchievement}</span>
      <span className="fin__title">{quest ? next.card.title : next.title}</span>
      {quest ? (
        <NextQuestMeta card={next.card} className="fin__meta" />
      ) : (
        (next.levels || next.zone) && (
          <span className="fin__meta">
            {[next.levels && `${next.levels}.`, next.zone && s.startsIn(next.zone)]
              .filter(Boolean)
              .join(' ')}
          </span>
        )
      )}
      <span className="fin__go">
        {quest ? s.goQuest : s.goAchievement}
        <ArrowIcon />
      </span>
    </a>
  )
}

/**
 * El final de la guía (DESIGN.md, Guide ending): «¿Terminaste la misión?» con el botón de marcarla,
 * la misión siguiente como una escena, con su paisaje y quien la da, y la cadena del logro, que
 * avanza al marcarla. Es el mismo para todo el mundo (ISR): quien no tiene Premium ve, en lugar del
 * botón, un solo mensaje con «Ver Premium». La escena es siempre oscura, como el paisaje.
 */
export function QuestEnd({
  id,
  shared,
  ending: { next, scene, giver, chain } = {},
  anchor = 'fin',
}: {
  /** La misión de DofusDB; sin ella no hay nada que marcar. */
  id?: number | null
  /** Todas las que explica la guía, si el juego pide varias juntas. */
  shared?: readonly number[]
  ending?: GuideEnding
  /** Adónde bajan «Ir al final» y «Hecha»; otro solo en /sistema, que lo repite por tema. */
  anchor?: string
}) {
  if (id == null && !next && !chain) return null
  return (
    <section id={anchor} className="fin" aria-label={s.label} data-theme="amakna" data-mode="dark">
      <style href="quest-end" precedence="medium">
        {SHEET}
      </style>
      <div className="fin__land" aria-hidden="true">
        {scene && <Picture image={scene} alt="" sizes={SCENE_SIZES} />}
      </div>
      {id != null && (
        <div className="fin__done">
          <h2 className="fin__ask">{questDoneStrings.endTitle}</h2>
          <div className="qfin__prem">
            <QuestDoneControl id={id} shared={shared} />
            <div className="qfin__note" data-notes-add hidden />
          </div>
          <div className="qfin__lock">
            <span className="qd-lock__i">
              <LockIcon />
            </span>
            <p>{questDoneStrings.endLock}</p>
            <a className="qfin__btn" href={PREMIUM_HREF}>
              {premiumStrings.seePremium}
            </a>
          </div>
        </div>
      )}
      {next && <Next next={next} />}
      {giver && (
        <div className="fin__giver" aria-hidden="true">
          <Picture image={giver} alt="" sizes="16rem" />
        </div>
      )}
      {chain && <AchievementChain {...chain} />}
    </section>
  )
}
