import {
  AchievementCounts,
  AchievementGoals,
  AchievementNotes,
  AchievementRewards,
} from '@/components/achievement/page/AchievementAside'
import { AchievementMap } from '@/components/achievement/page/AchievementMap'
import {
  AchievementNeedList,
  asksAnything,
} from '@/components/achievement/page/AchievementNeedList'
import { AchievementQuestList } from '@/components/achievement/page/AchievementQuestList'
import { AchievementTop } from '@/components/achievement/page/AchievementTop'
import { PageStyle } from '@/components/achievement/page/PageStyle'
import { PageEnhancements } from '@/components/game/PageEnhancements'
import { QuestEnd } from '@/components/game/QuestEnd'
import { pageSection } from '@/components/site/nav'
import { achievementPageView, type AchievementPageData } from '@/lib/achievements/page'
import { achievementPageStrings as s } from '@/lib/achievements/strings'
import { joinQuestMarks, questMarkAttr } from '@/lib/checklists/progress/quest-mark'
import { contentDate } from '@/lib/content-date/format'
import { dofusPlace } from '@/lib/dofus-guides/places'
import { guideEnding, type GuideEnding } from '@/lib/guides/ending'
import type { RichTextState } from '@/lib/guides/page'
import { mediaBaseUrl } from '@/lib/media/base-url'

import { LivePreviewRefresh } from './LivePreviewRefresh'

const NEEDS_ID = 'necesitas'

/** El logro que sigue en su metalogro y la cadena de todos ellos. */
function achievementEnding(
  data: AchievementPageData,
  chain: ReturnType<typeof achievementPageView>['chain'],
): GuideEnding {
  const { following, zoneBackground } = data
  return {
    ...guideEnding({ card: null, achievement: { next: following }, zoneBackground }),
    ...(chain && {
      chain: {
        name: chain.name,
        href: chain.href,
        quests: chain.items.map(({ name, href }) => ({ title: name, ...(href && { href }) })),
        current: chain.current,
        label: s.end.chain(chain.name),
      },
    }),
  }
}

/** El huevo del Dofus que da el logro, si da uno que tiene su guía y su dibujo. */
function rewardEgg({ rewards }: ReturnType<typeof achievementPageView>['facts']) {
  return rewards.items.flatMap(({ href }) => dofusPlace(href?.slice(1) ?? '')?.egg ?? [])[0]
}

/**
 * La página de un logro (docs/agents/design/achievements-dofus.md, Achievement page): el título y
 * con quién se empieza, al lado del mapa del juego con todas sus misiones; debajo, las misiones en
 * orden (o, sin misiones, lo que pide el logro) con lo que escribió Torre y las recompensas a su
 * lado, lo que hay que reunir y el logro que sigue. Solo la isla de la guía, para copiar y para el
 * vídeo; la de la vista previa, solo en /vista-previa/<slug>.
 */
export function AchievementView({
  data,
  preview,
}: {
  data: AchievementPageData
  preview: boolean
}) {
  const view = achievementPageView(data)
  const { quests, paths, needs, facts, objectives } = view
  const { intro, outro } = data.page as {
    intro?: RichTextState | null
    outro?: RichTextState | null
  }
  const all = [...quests, ...paths.flatMap((path) => path.quests)]
  // Con vías, las de la primera, que es la que sale elegida.
  const shown = [...quests, ...(paths[0]?.quests ?? [])]
  // De las órdenes de una ciudad basta con la tuya: no hay «Marcar todas» al final.
  const mark = paths[0]?.choice
    ? undefined
    : joinQuestMarks(shown.map(({ questIds, allQuests }) => questMarkAttr(questIds, allQuests)))
  return (
    <div className="[--color-section:var(--color-sec-logros)]">
      <PageStyle />
      <main id="contenido" className="quest lo" {...pageSection('misiones')}>
        <article>
          <header className="lo__top">
            <AchievementTop
              view={view}
              updated={contentDate(data.page).modified}
              needsId={asksAnything(needs, paths) ? NEEDS_ID : undefined}
            />
            <AchievementMap
              slug={data.page.slug}
              map={view.map}
              quests={all}
              media={mediaBaseUrl(process.env)}
              scene={data.zoneBackground}
              egg={rewardEgg(facts)}
            />
          </header>
          <div className="lo__body">
            <AchievementNotes texts={[intro, outro]} />
            <AchievementQuestList quests={quests} paths={paths} asks={view.asks} />
            {objectives && <AchievementGoals objectives={objectives} />}
            <div className="lo__aside">
              <AchievementRewards rewards={facts.rewards} />
              <AchievementCounts countsFor={view.countsFor} />
            </div>
            <AchievementNeedList id={NEEDS_ID} needs={needs} quests={all} paths={paths} />
          </div>
          <QuestEnd
            achievement={mark ? { mark, quests: shown.length } : undefined}
            ending={achievementEnding(data, view.chain)}
            label={s.end.label}
            kicker={s.end.next}
          />
        </article>
      </main>
      <PageEnhancements />
      {preview && <LivePreviewRefresh />}
    </div>
  )
}
