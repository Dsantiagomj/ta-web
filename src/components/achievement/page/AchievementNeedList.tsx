import type { ReactNode } from 'react'

import { IconWell } from '@/components/game/IconWell'
import { CopyName } from '@/components/game/Item'
import { LinkedText } from '@/components/game/QuestFacts'
import { gameStrings } from '@/components/game/strings'
import type { AchievementNeeds, NeedAsk, PageQuest, QuestPath } from '@/lib/achievements/page'
import { achievementPageStrings as s } from '@/lib/achievements/strings'
import { formatAmount } from '@/lib/guides/display'

import { Segments } from './Segments'

export const hasNeeds = ({ items, tasks, others, kamas }: AchievementNeeds) =>
  items.length + tasks.length + others.length > 0 || kamas !== undefined

/** «3 ×» en negrita delante del texto, en su misma línea. Sin cantidad, nada. */
const Quantity = ({ value }: { value?: number }) =>
  value == null ? null : (
    <>
      <b>{formatAmount(value)} ×</b>{' '}
    </>
  )

/**
 * Qué misiones lo piden y cuánto, «0:3 2:5», para que la isla de Premium diga lo que falta
 * (achievement-progress.ts). `data-how`: basta con tenerlo una vez, o el equipo lo hace junto.
 */
const askedBy = (by: NeedAsk[] | undefined, how?: 'held' | 'together' | false) =>
  by && {
    'data-by': by.map(({ quest, quantity }) => `${quest}:${quantity ?? 0}`).join(' '),
    ...(how && { 'data-how': how }),
  }

/** Los objetos, que copian su nombre (los de misión no: no se compran), y los kamas. */
const itemRows = ({ items, kamas }: AchievementNeeds) => [
  ...items.map(({ item, quantity, detail, quest, by, held }) => (
    <li key={item.name} className={quest ? 'row' : 'row copyhost'} {...askedBy(by, held && 'held')}>
      <IconWell image={item.icon} />
      <span>
        <Quantity value={quantity} />
        {quest ? item.name : <CopyName name={item.name} />}
        {detail && <small> ({detail})</small>}
      </span>
    </li>
  )),
  ...(kamas
    ? [
        <li key="kamas" className="row" {...askedBy(kamas.by)}>
          <IconWell icon="kamas" />
          <span>
            <b>{formatAmount(kamas.quantity)}</b> {gameStrings.header.kamas}
          </span>
        </li>,
      ]
    : []),
]

/** Los combates y las mazmorras; una casada con su mazmorra, con su jefe. */
const taskRows = ({ tasks }: AchievementNeeds) =>
  tasks.map(({ quantity, label, kind, boss, by }) => (
    <li key={label} className="row" {...askedBy(by, 'together')}>
      {boss ? <IconWell image={boss} kind="dungeon" /> : <IconWell icon={kind} />}
      <span>
        <Quantity value={quantity} />
        {label}
      </span>
    </li>
  ))

/** Lo demás que escribió Torre, tal cual. */
const otherRows = ({ others }: AchievementNeeds) =>
  others.map(({ quantity, label, href, segments, by }) => (
    <li key={label} className="row" {...askedBy(by)}>
      <span>
        <Quantity value={quantity} />
        <LinkedText label={label} href={href} segments={segments} />
      </span>
    </li>
  ))

function Group({ title, rows }: { title: string; rows: ReactNode[] }) {
  if (rows.length === 0) return null
  return (
    <div className="lo-need">
      <h3>{title}</h3>
      <ul role="list">{rows}</ul>
    </div>
  )
}

/** Todo junto, que es como se compra. */
function Together({ needs, path }: { needs: AchievementNeeds; path?: number }) {
  if (!hasNeeds(needs)) {
    return (
      <p className="lo-need__none" data-path={path}>
        {s.pathNeedsNone}
      </p>
    )
  }
  return (
    <div className="lo__all" data-path={path}>
      <Group title={s.needsGroups.items} rows={itemRows(needs)} />
      <Group title={s.needsGroups.tasks} rows={taskRows(needs)} />
      <Group title={s.needsGroups.others} rows={otherRows(needs)} />
    </div>
  )
}

/** Lo que pide una sola misión, con su nombre: dicho así, su número no parece una cantidad. */
function OfQuest({ quest }: { quest: PageQuest }) {
  const { index, needs, href, title, position, path } = quest
  if (!needs) return null
  return (
    <div className="lo-need" data-quest={index} data-path={path}>
      <h3>{href ? <a href={href}>{title}</a> : title}</h3>
      <p>{s.questKicker(position)}</p>
      <ul role="list">{[...itemRows(needs), ...taskRows(needs), ...otherRows(needs)]}</ul>
    </div>
  )
}

/** Si el logro pide algo: con vías, si lo pide alguna. */
export const asksAnything = (needs: AchievementNeeds, paths: QuestPath[]) =>
  paths.length > 0 ? paths.some((path) => hasNeeds(path.needs)) : hasNeeds(needs)

/**
 * «Necesitarás» (docs/agents/design/achievements-dofus.md, Achievement needs): lo que hay que
 * reunir para todas las misiones, todo junto o misión por misión. Con vías, lo de la elegida.
 */
export function AchievementNeedList({
  id,
  needs,
  quests,
  paths,
  idPrefix = '',
}: {
  /** El ancla: el botón de la cabecera baja aquí. */
  id: string
  needs: AchievementNeeds
  /** Todas, en el orden de la lista. */
  quests: PageQuest[]
  paths: QuestPath[]
  /** Solo en /sistema, que la repite por tema: que los ids no se repitan. */
  idPrefix?: string
}) {
  if (!asksAnything(needs, paths)) return null
  const asking = quests.filter((quest) => quest.needs)
  return (
    <section
      className="lo__sec lo__sec--needs"
      id={`${idPrefix}${id}`}
      aria-labelledby={`${idPrefix}${id}-t`}
    >
      <div className="lo__head">
        <h2 id={`${idPrefix}${id}-t`}>{s.needsHeading}</h2>
        {asking.length > 1 && (
          <Segments
            kind="ver"
            idPrefix={idPrefix}
            legend={s.needsView}
            hiddenLegend
            options={[
              { value: 'junto', label: s.needsTogether },
              { value: 'mision', label: s.needsByQuest },
            ]}
          />
        )}
      </div>
      <div className="lo__view" data-view="junto">
        {paths.length > 0 ? (
          paths.map((path, index) => <Together key={index} needs={path.needs} path={index} />)
        ) : (
          <Together needs={needs} />
        )}
      </div>
      {asking.length > 1 && (
        <div className="lo__view" data-view="mision">
          {asking.map((quest) => (
            <OfQuest key={quest.index} quest={quest} />
          ))}
        </div>
      )}
    </section>
  )
}
