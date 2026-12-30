import { GuideSections } from '@/components/game/GuideBody'
import { GuideRichText } from '@/components/game/GuideRichText'
import { SiteOrWebLink } from '@/components/site/NewTab'
import type { ImageAsset } from '@/components/ui/types'
import type { DofusGuideView } from '@/lib/dofus-guides/page'
import type { PathQuest, PathStop } from '@/lib/dofus-guides/path-view'
import { dofusPageStrings as s } from '@/lib/dofus-guides/strings'
import type { GuideContent, RichTextState } from '@/lib/guides/page'

import { DofusQuests, marksQuest } from './DofusQuests'

/** Los paisajes del camino, una vez cada uno: las misiones llevan su número y la isla los pinta. */
export function pathScenes(stops: readonly PathStop[]): ImageAsset[] {
  const seen = new Map<string, ImageAsset>()
  for (const { scene } of stops.flatMap((stop) => stop.quests))
    if (scene) seen.set(scene.src, scene)
  return [...seen.values()]
}

const Note = ({ text }: { text: RichTextState }) => (
  <div className="dstop__note guide-body">
    <GuideRichText content={text} />
  </div>
)

/** «Logro 2 de 5» y, debajo, sus niveles; con uno solo, «Un solo logro». */
function StopFacts({ stop, alone }: { stop: PathStop; alone: boolean }) {
  const { order, levels, quests, name } = stop
  if (order) {
    return (
      <p className="dstop__m">
        {alone ? s.onlyAchievement : s.achievementOf(order.number, order.total)}
        {levels && <span>{levels}</span>}
      </p>
    )
  }
  return name && quests.length > 0 ? <p className="dstop__m">{s.quests(quests.length)}</p> : null
}

/** Con más letras, el nombre dejaría una palabra por línea en su columna: va más pequeño. */
const LONG_TITLE = 24

/** Una parada: su nombre, que acompaña al bajar, y lo que se hace en ella. */
function Stop({
  stop,
  alone,
  body,
  outro,
  sceneOf,
}: {
  stop: PathStop
  alone: boolean
  body: GuideContent
  outro?: RichTextState | null
  sceneOf: (quest: PathQuest) => number | undefined
}) {
  const { id, name, href, group, preparing, note, quests, lead, notes } = stop
  const title = name ?? (stop.body ? s.body : quests.length === 1 ? s.onlyQuest : s.path)
  return (
    <section className="dstop" id={id} aria-labelledby={`${id}-t`}>
      <div className="dstop__head">
        {group && <p className="dstop__group">{group}</p>}
        <h2
          className="dstop__t"
          id={`${id}-t`}
          data-long={title.length > LONG_TITLE ? '' : undefined}
        >
          {href ? <SiteOrWebLink href={href}>{title}</SiteOrWebLink> : title}
        </h2>
        <StopFacts stop={stop} alone={alone} />
        {preparing && <p className="dstop__soon">{s.preparing}</p>}
        {note && <p className="dstop__m">{note}</p>}
        {/* Con Premium, cuántas llevas (path-progress.ts). */}
        {quests.some(marksQuest) && <p className="dstop__pc" />}
      </div>
      <div className="dstop__body">
        {lead.map((text, index) => (
          <Note key={index} text={text} />
        ))}
        {quests.length > 0 && <DofusQuests quests={quests} sceneOf={sceneOf} />}
        {stop.body && (
          <div className="dstop__steps">
            <GuideSections content={body} headingLevel={3} />
          </div>
        )}
        {notes.map((text, index) => (
          <Note key={index} text={text} />
        ))}
        {outro && <Note text={outro} />}
      </div>
    </section>
  )
}

/** El camino (DESIGN.md, Dofus guide page): las paradas que ordenó Torre, hasta el huevo. */
export function DofusPath({
  view,
  scenes,
}: {
  view: Pick<DofusGuideView, 'stops' | 'body' | 'outro'>
  scenes: readonly ImageAsset[]
}) {
  const { stops, body, outro } = view
  const numbers = new Map(scenes.map((scene, index) => [scene.src, index]))
  const sceneOf = ({ scene }: PathQuest) => scene && numbers.get(scene.src)
  if (stops.length === 0) return outro ? <Note text={outro} /> : null
  return (
    <div className="dpath">
      {stops.map((stop, index) => (
        <Stop
          key={stop.id}
          stop={stop}
          alone={stops.length === 1 || stop.order?.total === 1}
          body={body}
          outro={index === stops.length - 1 ? outro : null}
          sceneOf={sceneOf}
        />
      ))}
    </div>
  )
}
