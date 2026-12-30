import { ArrowIcon } from '@/components/site/icons'
import { Picture } from '@/components/ui/Picture'
import { achievementDoneStrings } from '@/components/achievement/page/done-strings'
import { achievementPageStrings } from '@/lib/achievements/strings'
import type { GuideEnding, NextStop } from '@/lib/guides/ending'
import { inlineCss } from '@/lib/site/inline-css'

import { AchievementChain } from './AchievementChain'
import { NextQuestMeta } from './NextQuestMeta'
import { questDoneStrings } from './quest-done-strings'
import sheet from './quest-end.pcss?raw'
import { DoneControl, QuestDoneControl } from './QuestDone'
import { gameStrings } from './strings'

const s = gameStrings.end

// Dentro del HTML y no en game.css: solo la usan las guías de misión (docs/agents/nextjs.md).
const SHEET = inlineCss(sheet)

// El paisaje llena la sección, que en el móvil es más alta que ancha.
const SCENE_SIZES = '(max-width: 47.99rem) 60rem, 100vw'

/** Toda la pieza es un enlace: el título grande y, debajo, el botón que dice adónde lleva. */
function Next({ next, kicker }: { next: NextStop; kicker: string }) {
  const quest = next.kind === 'quest'
  return (
    <a
      className="fin__next"
      href={quest ? next.card.href : next.href}
      data-next-quest={quest ? '' : undefined}
    >
      <span className="fin__kicker">{quest ? gameStrings.next.eyebrow : kicker}</span>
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
 * avanza al marcarla. Es el mismo para todo el mundo (ISR): el botón solo se ve con Premium, y a los
 * demás se lo cuenta OverlayPromo, justo debajo. La escena es siempre oscura, como el paisaje. Un logro
 * acaba igual: el botón marca todas sus misiones y sigue el logro de después en su metalogro.
 */
export function QuestEnd({
  id,
  shared,
  achievement,
  ending: { next, scene, giver, chain } = {},
  anchor = 'fin',
  label = s.label,
  kicker = s.nextAchievement,
}: {
  /** La misión de DofusDB; sin ella no hay nada que marcar. */
  id?: number | null
  /** Todas las que explica la guía, si el juego pide varias juntas. */
  shared?: readonly number[]
  /** En un logro, sus misiones (joinQuestMarks) y cuántas son. */
  achievement?: { mark: string; quests: number }
  ending?: GuideEnding
  /** Adónde bajan «Ir al final» y «Hecha»; otro solo en /sistema, que lo repite por tema. */
  anchor?: string
  /** Cómo se llama la pieza, y qué se dice sobre el logro que sigue: en un logro, otra cosa. */
  label?: string
  kicker?: string
}) {
  if (id == null && !achievement && !next && !chain) return null
  return (
    <section
      id={anchor}
      className="fin"
      aria-label={label}
      data-only-done={next || chain ? undefined : ''}
      data-theme="amakna"
      data-mode="dark"
    >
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
        </div>
      )}
      {achievement && (
        <div className="fin__done">
          <h2 className="fin__ask">{achievementPageStrings.end.ask}</h2>
          <div className="qfin__prem">
            <DoneControl
              mark={achievement.mark}
              text={achievementDoneStrings.mark(achievement.quests)}
              note={achievementPageStrings.end.everywhere}
            />
          </div>
        </div>
      )}
      {next && <Next next={next} kicker={kicker} />}
      {giver && (
        <div className="fin__giver" aria-hidden="true">
          <Picture image={giver} alt="" sizes="16rem" />
        </div>
      )}
      {chain && <AchievementChain {...chain} />}
    </section>
  )
}
