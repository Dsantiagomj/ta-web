import { type CSSProperties, type Key, type ReactNode, useId } from 'react'

import { IconWell } from '@/components/game/IconWell'
import { CopyName } from '@/components/game/Item'
import { QuestListLock } from '@/components/game/QuestDone'
import { questMarkAttr } from '@/lib/checklists/progress/quest-mark'
import { gameStrings } from '@/components/game/strings'
import {
  hasRewards,
  LinkedText,
  PrerequisiteRows,
  RewardRows,
  type QuestFactsData,
} from '@/components/game/QuestFacts'
import { Card } from '@/components/ui/Card'
import { cx } from '@/components/ui/cx'
import { Disclosure } from '@/components/ui/Disclosure'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import type {
  AchievementNeeds as Needs,
  AchievementObjectives as Objectives,
  AchievementPageView,
  CountsFor,
  GroupItem,
  QuestCard,
  QuestPath,
} from '@/lib/achievements/page'
import { UpdatedDate } from '@/components/ui/UpdatedDate'
import { formatAmount } from '@/lib/guides/display'
import { achievementPageStrings as s } from '@/lib/achievements/strings'

import '@/components/game/game.css'
import './achievement.css'

/** El icono del logro en su hueco, como en el juego. Decorativo: el nombre va al lado. */
function AchievementIcon({ icon, className }: { icon?: ImageAsset; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {icon && <Picture image={icon} alt="" priority={className === 'lhead__icon'} />}
    </span>
  )
}

/** La etiqueta de lo que Torre aún prepara: callada, en palabras, no en color. */
function PreparingTag() {
  return <span className="ztag">{s.preparing}</span>
}

/**
 * La cabecera del logro (DESIGN.md, Achievement page): el icono del logro en su hueco, el
 * título y el subtítulo «3 misiones - Niveles 15 a 25 - 10 puntos». Prerrequisitos,
 * Recompensas y «Necesitarás en total» van en la ficha (AchievementSheet).
 */
export function AchievementHeader({
  title,
  icon,
  meta,
  updated,
}: {
  title: string
  icon?: ImageAsset
  meta: string[]
  /** La fecha en que Torre cambió la página: «Actualizado el …» bajo el subtítulo. */
  updated?: string | null
}) {
  return (
    <header className="qhead lhead lhead--logro">
      <AchievementIcon icon={icon} className="lhead__icon" />
      <h1 className="qhead__title">{title}</h1>
      {meta.length > 0 && <p className="qhead__meta">{meta.join(s.metaSeparator)}</p>}
      <UpdatedDate value={updated} />
    </header>
  )
}

type SheetFacts = Pick<QuestFactsData, 'prerequisites' | 'rewards'>

const hasNeeds = ({ items, tasks, others, kamas }: Needs) =>
  items.length > 0 || tasks.length > 0 || others.length > 0 || kamas !== undefined

/** «Necesitarás en total» de cada vía, para el selector de la ficha. */
type PathNeedsData = Pick<QuestPath, 'name' | 'needs'>

/** Si «Necesitarás en total» tiene algo: con vías, si lo pide alguna de ellas. */
const showsNeeds = (needs: Needs, paths: PathNeedsData[]) =>
  paths.length > 0 ? paths.some((path) => hasNeeds(path.needs)) : hasNeeds(needs)

/** Si la ficha tiene algo que enseñar. Sin ella, la página es una sola columna. */
export const hasSheet = (facts: SheetFacts, needs: Needs, paths: PathNeedsData[] = []) =>
  facts.prerequisites.length > 0 || hasRewards(facts.rewards) || showsNeeds(needs, paths)

/**
 * Una parte plegable de la ficha: su título es el resumen de un <details>, con el chevron.
 * Cerrada en el HTML: en el móvil y la tableta se abre al pulsarla; desde 64rem el CSS ya la
 * enseña abierta y la isla de la página la abre y no deja cerrarla. La guía de Dofus pinta su
 * ficha con ella.
 */
export function SheetFold({
  id,
  label,
  className = 'lsheet__p',
  children,
}: {
  id: string
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <section className={className} aria-labelledby={id}>
      <Disclosure
        className="lsheet__d"
        data-sheet=""
        summaryClassName="lsheet__s"
        summary={
          <h2 className="lsheet__k" id={id}>
            {label}
          </h2>
        }
      >
        <div className="lsheet__body">{children}</div>
      </Disclosure>
    </section>
  )
}

/** Un grupo de «Necesitarás en total»: su título y su lista, nombrada por él. */
function NeedsGroup({
  id,
  label,
  className,
  modifier,
  children,
}: {
  id: string
  label: string
  className: string
  modifier?: string
  children: ReactNode
}) {
  return (
    <div className={modifier ? `lneeds__g ${modifier}` : 'lneeds__g'}>
      <h3 className="lneeds__k" id={id}>
        {label}
      </h3>
      <ul role="list" className={`lneeds__list ${className}`} aria-labelledby={id}>
        {children}
      </ul>
    </div>
  )
}

/**
 * «3 ×» en negrita delante del texto, en la misma línea: si el texto no cabe, sigue debajo
 * de la cifra, no en una columna estrecha a su lado. Sin cifra, nada.
 */
const Quantity = ({ value }: { value?: number }) =>
  value == null ? null : (
    <>
      <b>{formatAmount(value)} ×</b>{' '}
    </>
  )

/**
 * Los grupos de «Necesitarás en total» (DESIGN.md, Achievement page): los objetos (icono,
 * cantidad y el nombre, que se copia) y los combates y mazmorras, cada uno con su título y
 * su hueco de icono a la altura de la primera línea del texto; una mazmorra casada, con su
 * jefe. Debajo, Otros: lo demás que escribió Torre, tal cual, en una sola línea de prosa
 * tras su título, sin huecos. Un grupo vacío no se pinta.
 */
function NeedsGroups({ id, needs }: { id: string; needs: Needs }) {
  const { items, tasks, others, kamas } = needs
  return (
    <div className="lneeds__groups">
      {items.length > 0 && (
        <NeedsGroup id={`${id}-objetos`} label={s.needsGroups.items} className="lneeds__items">
          {items.map(({ item, quantity, detail, quest }) => (
            <li key={item.name} className={quest ? 'row' : 'row copyhost'}>
              <IconWell image={item.icon} />
              <span className="lneeds__t">
                <Quantity value={quantity} />
                {quest ? item.name : <CopyName name={item.name} />}
                {detail && <span className="lneeds__detail">({detail})</span>}
              </span>
            </li>
          ))}
        </NeedsGroup>
      )}
      {tasks.length > 0 && (
        <NeedsGroup id={`${id}-tareas`} label={s.needsGroups.tasks} className="lneeds__tasks">
          {tasks.map(({ quantity, label, kind, boss }) => (
            <li key={label} className="row">
              {boss ? (
                <IconWell image={boss} kind="dungeon" />
              ) : (
                <IconWell icon={kind === 'dungeon' ? 'dungeon' : 'combat'} />
              )}
              <span className="lneeds__t">
                <Quantity value={quantity} />
                {label}
              </span>
            </li>
          ))}
        </NeedsGroup>
      )}
      {(others.length > 0 || kamas) && (
        <NeedsGroup
          id={`${id}-otros`}
          label={s.needsGroups.others}
          className="lneeds__others"
          modifier="lneeds__g--others"
        >
          {kamas && (
            <li className="row">
              <span className="lneeds__t">
                {formatAmount(kamas.quantity)} {gameStrings.header.kamas}
              </span>
            </li>
          )}
          {others.map(({ quantity, label, href, segments }) => (
            <li key={label} className="row">
              <span className="lneeds__t">
                <Quantity value={quantity} />
                <LinkedText label={label} href={href} segments={segments} />
              </span>
            </li>
          ))}
        </NeedsGroup>
      )}
    </div>
  )
}

/**
 * «Necesitarás en total» de un logro con vías: un botón de opción por vía, el primero
 * marcado, y el total de cada una (las misiones comunes más las suyas). Solo se ve el de la
 * vía marcada, por CSS (achievement.css), sin JavaScript.
 */
function PathNeeds({ id, paths }: { id: string; paths: PathNeedsData[] }) {
  return (
    <div className="lneeds__paths">
      <div className="lneeds__seg" role="radiogroup" aria-label={s.pathLabel}>
        {paths.map((path, index) => (
          <label key={index} className="lneeds__opt">
            <input type="radio" name={`${id}-via`} value={index} defaultChecked={index === 0} />
            <span>{path.name}</span>
          </label>
        ))}
      </div>
      {paths.map((path, index) => (
        <div key={index} className="lneeds__path" data-path={index}>
          <p className="lneeds__path-n">{path.name}</p>
          {hasNeeds(path.needs) ? (
            <NeedsGroups id={`${id}-via${index}`} needs={path.needs} />
          ) : (
            <p className="lneeds__none">{s.pathNeedsNone}</p>
          )}
        </div>
      ))}
    </div>
  )
}

/**
 * La ficha del logro (DESIGN.md, Achievement page, opción C de «Logro más compacto»):
 * Prerrequisitos y «Necesitarás en total», plegables, y al final «Recompensas del logro»,
 * siempre a la vista. En el escritorio es una columna a la derecha de las misiones, abierta, que no
 * suma altura encima de ellas; en el móvil y la tableta va entre la cabecera y la página,
 * con las dos partes plegadas en una fila cada una. Una parte vacía no se pinta; sin nada,
 * no hay ficha.
 */
export function AchievementSheet({
  facts,
  needs,
  paths = [],
}: {
  facts: SheetFacts
  needs: Needs
  /** Con vías, «Necesitarás en total» de cada una, en lugar de needs. */
  paths?: PathNeedsData[]
}) {
  // Ids propios: el catálogo (/sistema) pinta la ficha en cada tema y modo.
  const id = useId()
  if (!hasSheet(facts, needs, paths)) return null
  const { prerequisites, rewards } = facts
  return (
    <div className="lsheet">
      {prerequisites.length > 0 && (
        <SheetFold id={`${id}-pre`} label={gameStrings.header.prerequisites}>
          <ul role="list" className="lsheet__pre">
            <PrerequisiteRows lines={prerequisites} />
          </ul>
        </SheetFold>
      )}
      {showsNeeds(needs, paths) && (
        <SheetFold id={`${id}-nec`} label={s.needsTotal} className="lsheet__p lneeds">
          {paths.length > 0 ? (
            <PathNeeds id={id} paths={paths} />
          ) : (
            <NeedsGroups id={id} needs={needs} />
          )}
        </SheetFold>
      )}
      {hasRewards(rewards) && (
        <section className="lsheet__p" aria-labelledby={`${id}-rec`}>
          <h2 className="lsheet__k" id={`${id}-rec`}>
            {s.rewards}
          </h2>
          <ul role="list" className="lsheet__rew">
            <RewardRows rewards={rewards} bagId={`${id}-bag`} />
          </ul>
        </section>
      )}
    </div>
  )
}

/** Una fila de la lista numerada: su número, el PNJ (o lo que va en su sitio) y su texto. */
export interface NumberedQuest {
  key: Key
  /** El número en su rombo; sin él, el rombo va vacío. */
  number?: number
  /** El enlace del título cubre la fila: toda la fila abre la guía. */
  link: boolean
  npc?: ReactNode
  /** El tono del rombo (1 a 8); sin él, el de su lugar en la lista. */
  hue?: number
  /** Sus misiones de DofusDB (QUEST-2): la isla de Premium la marca como hecha. */
  questIds?: number[]
  /** Las pide todas, no una de ellas. */
  allQuests?: boolean
  /** El título (lq__t) y lo que va debajo. */
  children: ReactNode
}

/**
 * La lista numerada de misiones (DESIGN.md, Achievement page, «Las misiones, en orden»): el
 * número en un rombo sobre la línea que las une, el PNJ que la da y el texto. Con columns, en
 * dos columnas que se leen de arriba abajo: la línea acaba al final de la primera y sigue en
 * la segunda. La guía de Dofus pinta con ella las misiones de cada logro, en una columna.
 */
export function NumberedQuests({
  quests,
  columns = false,
  start,
  modifier,
}: {
  quests: NumberedQuest[]
  columns?: boolean
  /** El número de la primera, si no es 1: las misiones de una vía siguen a las comunes. */
  start?: number
  modifier?: string
}) {
  const rows = columns ? Math.ceil(quests.length / 2) : quests.length
  const className = ['lq__list', columns && 'lq__list--cols', modifier].filter(Boolean).join(' ')
  return (
    <ol
      className={className}
      role="list"
      start={start && start > 1 ? start : undefined}
      style={columns ? ({ '--rows': rows } as CSSProperties) : undefined}
    >
      {quests.map((quest, index) => (
        <li
          key={quest.key}
          className="lq__item"
          style={
            quest.hue ? ({ '--v': `var(--color-hue-${quest.hue})` } as CSSProperties) : undefined
          }
          data-link={quest.link ? '' : undefined}
          data-first={index === 0 ? '' : undefined}
          data-last={index === quests.length - 1 ? '' : undefined}
          data-col-end={columns && index === rows - 1 ? '' : undefined}
          data-col-start={columns && index === rows ? '' : undefined}
          data-q={questMarkAttr(quest.questIds, quest.allQuests)}
        >
          {/* El <ol> ya dice el número a los lectores de pantalla. */}
          <span className="lq__n" aria-hidden="true">
            {quest.number}
          </span>
          <span className="lq__npc" aria-hidden="true">
            {quest.npc}
          </span>
          <div className="lq__txt">{quest.children}</div>
        </li>
      ))}
    </ol>
  )
}

/** Una misión del logro como fila de la lista numerada, con su título en el nivel dado. */
function numberedQuest(quest: QuestCard, Heading: 'h3' | 'h4'): NumberedQuest {
  return {
    key: quest.position,
    number: quest.position,
    link: Boolean(quest.href),
    ...(quest.questIds && { questIds: quest.questIds, allQuests: quest.allQuests }),
    npc: quest.giver && <Picture image={quest.giver} alt="" sizes="48px" />,
    children: (
      <>
        <Heading className="lq__t">
          {quest.href ? <a href={quest.href}>{quest.title}</a> : quest.title}
        </Heading>
        {quest.level && <p className="lq__k">{s.questLevel(quest.level)}</p>}
      </>
    ),
  }
}

/** El tono de una misión por su número, el mismo que tendría en una sola lista. */
const hueOf = (position: number) => ((position - 1) % 8) + 1

/** La división en vías: un camino que se abre en dos. Decorativo: la frase lo dice. */
function ForkIcon() {
  return (
    <svg className="lq__fork-i" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="6" cy="4" r="2" />
      <circle cx="6" cy="20" r="2" />
      <circle cx="18" cy="20" r="2" />
      <path d="M6 6v12M6 10c0 5 12 3 12 8" />
    </svg>
  )
}

/**
 * Las misiones del logro, en orden (DESIGN.md, Achievement page): una lista numerada, con
 * el número en un círculo sobre la línea que las une, el PNJ que la da, el título y «Nivel
 * 20». Con cuatro o más, en dos columnas. Toda la fila abre la guía; sin guía publicada, no
 * es un enlace. Sin progreso: ni casillas ni contadores. Con vías, las comunes y después una
 * tarjeta por vía con sus misiones, que siguen la numeración y los tonos de las comunes.
 */
export function AchievementQuests({
  quests,
  paths = [],
}: {
  quests: QuestCard[]
  paths?: QuestPath[]
}) {
  const id = useId()
  return (
    <section className="lq" aria-labelledby={id}>
      <h2 className="lq__h" id={id}>
        {s.questsHeading}
      </h2>
      <QuestListLock />
      {quests.length > 0 && (
        <NumberedQuests
          columns={quests.length >= 4 && paths.length === 0}
          quests={quests.map((quest) => numberedQuest(quest, 'h3'))}
        />
      )}
      {paths.length > 0 && (
        <>
          <p className="lq__fork">
            <ForkIcon />
            {s.pathsLead(quests.length + 1)}
          </p>
          <div className="lq__paths">
            {paths.map((path, index) => (
              <section key={index} className="lq__path" aria-labelledby={`${id}-via${index}`}>
                <div className="lq__path-h">
                  <h3 className="lq__path-t" id={`${id}-via${index}`}>
                    {path.name}
                  </h3>
                  <p className="lq__path-m">{path.meta.join(s.metaSeparator)}</p>
                </div>
                <NumberedQuests
                  start={path.quests[0]?.position}
                  modifier="lq__list--path"
                  quests={path.quests.map((quest) => ({
                    ...numberedQuest(quest, 'h4'),
                    hue: hueOf(quest.position),
                  }))}
                />
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

/**
 * Lo que pide un logro sin misiones (los de Alineamiento), en el lugar de «Las misiones, en
 * orden»: la descripción del juego y sus objetivos de DofusDB («Rango 3», «Nivel 130»). Una
 * lista sin números ni enlaces: se cumplen a la vez, no son pasos.
 */
export function AchievementObjectives({ objectives }: { objectives: Objectives }) {
  const id = useId()
  return (
    <section className="lq lobj" aria-labelledby={id}>
      <h2 className="lq__h" id={id}>
        {s.objectivesHeading}
      </h2>
      {objectives.description && <p className="lobj__d">{objectives.description}</p>}
      <ul className="lobj__list" role="list">
        {objectives.items.map((item, index) => (
          <li key={`${index}-${item}`} className="lobj__item">
            {item}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** «**4** misiones.», o «**2** objetivos.» en un logro sin misiones; sin ninguno, nada. */
function NavCount({ item }: { item: GroupItem }) {
  const [count, word] = item.quests
    ? [item.quests, s.questsWord(item.quests)]
    : [item.objectives ?? 0, s.objectivesWord(item.objectives ?? 0)]
  if (!count && !item.levels) return null
  return (
    <span className="nextq__m">
      {count > 0 && (
        <>
          <b>{count}</b> {word}.
        </>
      )}
      {item.levels && `${count > 0 ? ' ' : ''}${item.levels}.`}
    </span>
  )
}

/**
 * «Cuenta para»: los logros del juego que piden este, directamente o a través de otro. Va en
 * la columna de lectura, después del cierre; sin ninguno no se pinta.
 */
export function AchievementCountsFor({ countsFor }: { countsFor: CountsFor[] }) {
  if (countsFor.length === 0) return null
  return (
    <section className="lcuenta" aria-labelledby="logro-cuenta">
      <h2 className="lcuenta__h" id="logro-cuenta">
        {s.countsFor}
      </h2>
      <ul className="metas" role="list">
        {countsFor.map((meta) => (
          <li key={meta.name} className="meta">
            {meta.icon ? <IconWell image={meta.icon} /> : <IconWell icon="achievement" />}
            <span>
              <span className="meta__n">{meta.name}</span>
              <span className="meta__m">
                {s.countsForLine(meta.achievements)}
                {meta.points != null && (
                  <>
                    {' '}
                    <b>{meta.points}</b> {s.pointsWord(meta.points)}.
                  </>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function NavCard({ item, kicker, dir }: { item: GroupItem; kicker: string; dir: 'prev' | 'next' }) {
  return (
    <Card
      variant="link"
      href={item.href}
      off={!item.href}
      className={cx('nextq lnav__card', `lnav__card--${dir}`, !item.href && 'lnav__card--off')}
    >
      <AchievementIcon icon={item.icon} className="lnav__icon" />
      <span className="nextq__txt">
        <span className="nextq__k">{kicker}</span>
        <span className="nextq__t">{item.name}</span>
        <NavCount item={item} />
        {item.disabled && <PreparingTag />}
      </span>
    </Card>
  )
}

/** El logro anterior y el siguiente del metalogro, como la tarjeta de la siguiente misión. */
export function AchievementNav({
  group,
  previous,
  next,
}: {
  group: string
  previous: AchievementPageView['previous']
  next: AchievementPageView['next']
}) {
  if (!previous && !next) return null
  return (
    <nav className="lnav" aria-label={s.navLabel(group)}>
      {previous && <NavCard item={previous} kicker={s.previous} dir="prev" />}
      {next && <NavCard item={next} kicker={s.next} dir="next" />}
    </nav>
  )
}
