import { Bone } from '@/components/ui/Skeleton'
import { UpdatedDate } from '@/components/ui/UpdatedDate'
import { Fragment, type CSSProperties } from 'react'

import {
  GAME_ICONS,
  JOB_ICONS,
  labelIcon,
  OBJECTIVE_ICONS,
  SPELL_ICONS,
  STONE_ICONS,
} from '@/components/game/game-icons'
import { CoordinatesChip } from '@/components/game/Coordinates'
import { GuideRichText } from '@/components/game/GuideRichText'
import { IconWell } from '@/components/game/IconWell'
import { CloseIcon } from '@/components/game/icons'
import { CopyName } from '@/components/game/Item'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'
import { Picture } from '@/components/ui/Picture'
import type {
  ChecklistView,
  NeedGroupView,
  NeedOptionView,
  NeedRowView,
  PrerequisiteRowView,
  QuestRowView,
  RoadStopView,
  StepView,
  TextPart,
  TotalRowView,
} from '@/lib/checklists/page'
import type { ChecklistDetails } from '@/lib/checklists/details'
import type { MentionPart } from '@/lib/checklists/mentions'
import { stepSections } from '@/lib/checklists/page'
import { questPlaces, type QuestPlaces } from '@/lib/checklists/places'
import { PREREQUISITE_PART } from '@/lib/checklists/progress/store'
import { stepOrder, stepPagePath, totalsPagePath } from '@/lib/checklists/step-url'
import { checklistPageStrings as s } from '@/lib/checklists/strings'
import { formatAmount } from '@/lib/guides/display'
import { fold } from '@/lib/text/fold'

import { checklistIslandStrings as island } from './island-strings'
import { progressStrings as p } from './progress-strings'

// checklist.css va dentro de achievement.css: una hoja menos en /<slug>.
import '../achievement/achievement.css'

export const SEARCH_ICON = (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M13 13l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
const chevron = (d: string) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      d={d}
    />
  </svg>
)

const CHECK = (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M3.5 8.5l3 3 6-7" />
  </svg>
)
export const DOTS = (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="3" cy="8" r="1.5" fill="currentColor" />
    <circle cx="8" cy="8" r="1.5" fill="currentColor" />
    <circle cx="13" cy="8" r="1.5" fill="currentColor" />
  </svg>
)

/** Los Dofus de un paso del camino, cada uno enlazando su paso: «A y B». */
function RoadNames({ stop }: { stop: RoadStopView }) {
  return stop.dofus.map((dofus, index) => (
    <Fragment key={index}>
      {index > 0 && s.road.and}
      <a href={`#paso-${stop.n}`} data-pick={stop.n}>
        {dofus.name}
      </a>
    </Fragment>
  ))
}

/**
 * El huevo del Dofus en la cabecera, sin marco, con el brillo de su color. Sin un solo Dofus
 * (el rush), el siguiente del camino: el servidor pinta el primero y la isla enseña el que toca
 * (road-ui.ts), con la línea que lo nombra.
 */
export function ChecklistHeader({
  view,
  updated,
}: {
  view: Pick<ChecklistView, 'egg' | 'title' | 'description' | 'road' | 'roadInHeader'>
  /** La fecha en que Torre cambió la checklist: «Actualizado el …» bajo su descripción. */
  updated?: string | null
}) {
  // Una checklist de un solo Dofus enseña su huevo; su camino va solo en la franja.
  const road = view.roadInHeader ? view.road : undefined
  const last = road?.at(-1)
  return (
    <header className="ck-head" {...(road && { 'data-road-hero': '' })}>
      <span className={road ? 'ck-egg ck-egg--road' : 'ck-egg'} aria-hidden="true">
        {view.egg && <Picture image={view.egg} alt="" priority />}
        {road?.map((stop, index) => (
          <span className="ck-rh" data-road-egg={index} hidden={index > 0} key={stop.stepId}>
            {stop.dofus.map((dofus, at) => (
              <span className="ck-rh__e" style={eggStyle(dofus.color)} key={at}>
                {dofus.egg && <Picture image={dofus.egg} alt="" priority={index === 0} />}
              </span>
            ))}
          </span>
        ))}
      </span>
      <div>
        <h1 className="ck-head__t">{view.title}</h1>
        <p className="ck-head__m">{view.description}</p>
        <UpdatedDate value={updated} className="ck-head__updated" />
        {road?.map((stop, index) => (
          <p className="ck-head__road" data-road-line={index} hidden={index > 0} key={stop.stepId}>
            {s.road.next}
            <RoadNames stop={stop} />
            {s.road.at(stop.n)}
          </p>
        ))}
        {last && (
          <p className="ck-head__road" data-road-line="end" hidden>
            {s.road.done}
            <RoadNames stop={last} />
            {s.road.last(last.dofus.length > 1)}
          </p>
        )}
      </div>
    </header>
  )
}

/** «Dofus del camino»: los Dofus que dan sus pasos, con su paso; la isla enciende los conseguidos. */
function RoadRow({ road }: { road: RoadStopView[] }) {
  return (
    <div className="ck-road">
      <p className="ck-road__h" id="ck-road-h">
        {s.road.title}
      </p>
      <ol className="ck-road__list" aria-labelledby="ck-road-h">
        {road.map((stop, index) => (
          <li
            className="ck-road__stop"
            data-road-stop={index}
            data-road-step={stop.stepId}
            key={stop.stepId}
          >
            <a
              className="ck-road__a hit-target"
              href={`#paso-${stop.n}`}
              data-pick={stop.n}
              aria-label={s.road.stop(
                stop.dofus.map((dofus) => dofus.name),
                stop.n,
              )}
            >
              <span className="ck-road__eggs" aria-hidden="true">
                {stop.dofus.map((dofus, at) => (
                  <span className="ck-road__egg" style={eggStyle(dofus.color)} key={at}>
                    {dofus.egg && <Picture image={dofus.egg} alt="" />}
                  </span>
                ))}
              </span>
              <span className="ck-road__n" aria-hidden="true">
                {stop.n}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  )
}

export const eggStyle = (color?: string) =>
  (color ? { '--egg': color } : undefined) as CSSProperties | undefined

/**
 * La franja del progreso: el porcentaje, la barra, los pasos hechos y «Siguiente». La pinta la
 * isla con lo guardado en el navegador; sin JavaScript no sale.
 */
export function ProgressStrip({ view }: { view: ChecklistView }) {
  return (
    <div className="ck-strip ck-js">
      <div className="ck-prog">
        <span className="ck-pct" data-ck-pct aria-hidden="true">
          {p.pct(0)}
        </span>
        <div
          className="progress ck-bar"
          role="progressbar"
          aria-label={p.barLabel(view.name)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          data-ck-bar
        >
          <span className="progress__fill" />
        </div>
        <span className="ck-prog__s">
          <b data-ck-sdone>0</b>/{view.steps.length} {p.steps}
        </span>
      </div>
      <button type="button" className="ck-btn ck-next" data-ck-next disabled data-ck-wait>
        {p.next} <span data-ck-next-n>1</span>
        {chevron('M6 3.5 10.5 8 6 12.5')}
      </button>
      {/* «Encima del juego» (checklist-encima): vacío en la página ISR; el botón de la cuenta lo
          llena solo con Premium. */}
      <span className="ck-encima" data-overlay-checklist={view.slug} />
      {view.road && <RoadRow road={view.road} />}
    </div>
  )
}

/** Las pestañas: sin JavaScript son enlaces a cada parte, que se ven una debajo de otra. */
export function ChecklistTabs({ view }: { view: ChecklistView }) {
  const tab = (id: string, label: string, badge?: number) => (
    <a className="ck-seg__b hit-target" href={`#ck-p-${id}`} data-tab={id} key={id}>
      {label}
      {badge ? <span className="ck-badge">{badge}</span> : null}
    </a>
  )
  return (
    <div className="ck-tabsrow">
      <nav className="ck-seg ck-tabs" aria-label={s.tabsLabel} data-ck-tabs>
        {tab('diario', s.tabs.diary)}
        {view.prerequisites.shown &&
          tab('pre', s.tabs.prerequisites, view.prerequisites.count || undefined)}
        {view.totalsCount > 0 && tab('obj', s.tabs.items, view.totalsCount)}
      </nav>
      <label className="ck-search ck-find">
        <span className="sr-only">{s.searchLabel}</span>
        {SEARCH_ICON}
        <input
          type="search"
          placeholder={s.search}
          autoComplete="off"
          data-ck-q
          data-short={s.searchShort}
        />
      </label>
      <div className="ck-tools ck-js">
        <button
          type="button"
          className="ck-iconbtn"
          aria-label={p.more}
          aria-expanded="false"
          aria-controls="ck-more"
          data-ck-more
          disabled
          data-ck-wait
        >
          {DOTS}
        </button>
        <div className="ck-more" id="ck-more" hidden>
          <button type="button" className="ck-ghost" data-ck-tool="backup">
            {p.backup}
          </button>
          <button type="button" className="ck-ghost" data-ck-tool="reset">
            {p.reset}
          </button>
        </div>
      </div>
    </div>
  )
}

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Lo que cierra el paso y dónde se cierra, en una línea de texto bajo su zona: «Se cierra en
 * el 94 · cierra el 82». Sin píldoras: cuatro pesaban más que el nombre del paso.
 */
function ClosesLine({ step }: { step: StepView }) {
  const parts = [
    step.closedBy && { kind: 'stop', text: s.closedIn(step.closedBy) },
    step.closes.length > 0 && { kind: 'done', text: s.closesAll(step.closes) },
  ].filter((part): part is { kind: string; text: string } => Boolean(part))
  if (!parts.length) return null
  return (
    <span className="ck-row__rel">
      {parts.map((part, index) => (
        <Fragment key={part.kind}>
          {index > 0 && ' · '}
          <span className={`ck-row__${part.kind}`}>
            {index === 0 ? capitalized(part.text) : part.text}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

/** La fila de un paso en la lista: su casilla, su número, su nombre y su zona. */
function StepRow({ step, slug, onPage }: { step: StepView } & Omit<StepListProps, 'steps'>) {
  return (
    <li
      className="ck-row"
      // El destino de #paso-N mientras ese paso no está en la página.
      {...(step.n !== onPage && { id: `paso-${step.n}` })}
      data-n={step.n}
      data-search={step.search}
    >
      <input
        type="checkbox"
        className="checkbox ck-js"
        data-step-check={step.n}
        disabled
        data-ck-wait
        aria-label={p.stepDone(step.n)}
      />
      <a className="ck-row__b" href={stepPagePath(slug, step.n)} rel="nofollow" data-pick={step.n}>
        <span className="ck-row__n">{step.n}</span>
        <span className="ck-row__x">
          <span className="ck-row__t">{step.label}</span>
          {step.zone && <span className="ck-row__z">{step.zone}</span>}
          <ClosesLine step={step} />
        </span>
      </a>
    </li>
  )
}

interface StepListProps {
  steps: StepView[]
  slug: string
  /** El paso que la página ya lleva entero: el primero, o ninguno si no se pudo leer. */
  onPage?: number | null
}

/**
 * Los pasos de la lista, en sus tramos («Nivel 1 a 20 · Incarnam»): cada tramo con su título y
 * su lista. Sin tramos, la lista de siempre. La numeración es la de toda la checklist.
 */
function StepRows({ steps, ...row }: StepListProps) {
  const rows = (list: StepView[]) =>
    list.map((step) => <StepRow key={step.stepId} step={step} {...row} />)
  return stepSections(steps).map(({ section, steps: list }) => {
    if (!section) {
      return (
        <ol key="sin-tramo" className="ck-rows" role="list" aria-label={s.stepsLabel}>
          {rows(list)}
        </ol>
      )
    }
    const id = `ck-tramo-${list[0].n}`
    return (
      <section key={id} className="ck-tramo" aria-labelledby={id}>
        <h3 className="ck-tramo__h" id={id}>
          {section.title}
        </h3>
        {section.intro && <p className="ck-tramo__intro">{section.intro}</p>}
        <ol className="ck-rows" role="list" aria-labelledby={id}>
          {rows(list)}
        </ol>
      </section>
    )
  })
}

/**
 * La lista de pasos del Diario: cada uno enlaza su página, para quien navega sin JavaScript; con
 * ella, la isla lo abre al lado.
 */
export function StepList({ steps, slug, onPage = 1 }: StepListProps) {
  return (
    <div className="ck-list">
      <div className="ck-seg ck-filter ck-js" role="group" aria-label={p.filterLabel}>
        {(['todo', 'done', 'all'] as const).map((filter) => (
          <button
            key={filter}
            type="button"
            className="ck-seg__b"
            aria-pressed={filter === 'all'}
            data-ck-f={filter}
            disabled
            data-ck-wait
          >
            {p.filters[filter]}{' '}
            <span className="ck-seg__c" data-ck-fc={filter}>
              {filter === 'done' ? 0 : steps.length}
            </span>
          </button>
        ))}
      </div>
      <p className="sr-only" role="status" data-ck-status />
      <StepRows steps={steps} slug={slug} onPage={onPage} />
      <p className="ck-empty" data-ck-empty hidden />
    </div>
  )
}

/**
 * Una misión o un logro citados: su icono y la comilla de apertura juntos (no se separan al
 * partir la línea), el nombre, enlazado si tiene página, y la de cierre. El lector de pantalla
 * oye el tipo, salvo que el texto ya lo diga delante.
 */
function Mention({ part }: { part: MentionPart }) {
  // Una página que no es misión ni logro lleva solo el nombre enlazado, sin icono.
  if (part.kind === 'page') {
    return (
      <>
        {part.open}
        {part.href ? <a href={part.href}>{part.text}</a> : part.text}
        {part.close}
      </>
    )
  }
  return (
    <>
      <span className="ck-ref">
        {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en WebP */}
        <img
          className="ck-ref__i"
          src={GAME_ICONS[part.kind].src}
          width={GAME_ICONS[part.kind].size}
          height={GAME_ICONS[part.kind].size}
          alt=""
          loading="lazy"
          decoding="async"
        />
        {!part.said && <span className="sr-only">{s.mentionKind[part.kind]} </span>}
        {part.open}
      </span>
      {part.href ? <a href={part.href}>{part.text}</a> : part.text}
      {part.close}
    </>
  )
}

function Parts({ parts }: { parts: TextPart[] }) {
  return parts.map((part, index) =>
    typeof part === 'string' ? part : <Mention key={index} part={part} />,
  )
}

/** El texto de Torre tal cual, con su rojo («detente aquí») y su verde («aquí se resuelve»). */
function GuideText({ step }: { step: StepView }) {
  return (
    <p className="ck-text">
      {step.segments.map((segment, index) => (
        <span key={index}>
          {index > 0 && ' '}
          {segment.kind === 'plain' ? (
            <Parts parts={segment.parts} />
          ) : (
            <mark className={`hl hl--${segment.kind}`}>
              <Parts parts={segment.parts} />
            </mark>
          )}
        </span>
      ))}
    </p>
  )
}

/** «Entrégale a Wello: 3 x Muestra» con la cantidad en negrita, como el juego. */
function ObjectiveText({ text }: { text: string }) {
  return text
    .split(/(\d[\d\s]*) x /)
    .map((part, index) => (index % 2 === 1 ? <b key={index}>{part} × </b> : part))
}

function GameIcon({ file, px }: { file: { src: string }; px: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en WebP
  return <img src={file.src} width={px} height={px} alt="" loading="lazy" decoding="async" />
}

/**
 * Los objetivos de la misión donde para el paso, con la línea de Torre delante del objetivo
 * donde para. Si para después del último (la etapa que DofusDB no lista), la línea va al final.
 */
function Route({
  route,
  places,
}: {
  route: NonNullable<QuestRowView['route']>
  places?: QuestPlaces['objectives']
}) {
  const { objectives, kids = [] } = route
  const end = objectives.length
  const place = (index: number) => Math.min(Math.max(index, 0), end)
  const lines = [
    ...route.lines.map((line, index) => ({
      at: place(line.at),
      row: (
        <li key={`line-${index}`} className={`ck-line ck-line--${line.kind}`}>
          {line.text}
        </li>
      ),
    })),
    ...kids.map((kid) => ({
      at: place(kid.at),
      row: (
        <li key={`kids-${kid.at}`} className="ck-line ck-line--child" role="note">
          {p.kidsHere(kid.names)}
        </li>
      ),
    })),
  ]
  const before = (index: number) =>
    lines.filter((entry) => entry.at === index).map((entry) => entry.row)
  const rows = objectives.map((objective, index) => {
    const { at, area } = places?.[index] ?? {}
    return (
      <li key={index} className="ck-o" data-i={index}>
        <span className="well ck-o__ic" aria-hidden="true">
          <GameIcon file={OBJECTIVE_ICONS[objective.kind]} px={22} />
        </span>
        <span className="ck-o__t">
          <ObjectiveText text={objective.text} />
          {/* La subzona en su línea, con «, » para quien no la ve. */}
          {area && (
            <span className="ck-o__area">
              <span className="sr-only">, </span>
              <span className="ck-o__a">{area}</span>
            </span>
          )}
        </span>
        <span data-ck-coord={index}>{at && <CoordinatesChip {...at} />}</span>
      </li>
    )
  })
  return (
    <ol className="ck-route" role="list">
      {rows.flatMap((row, index) => [...before(index), row])}
      {before(end)}
    </ol>
  )
}

function QuestRow({ quest, n, places }: { quest: QuestRowView; n: number; places?: QuestPlaces }) {
  const kind = quest.kind === 'mandatory' ? null : s.questKinds[quest.kind]
  return (
    <li
      className="ck-q"
      data-q={quest.dofusId}
      data-q-step={n}
      data-q-name={quest.name}
      {...(quest.route && { 'data-routed': '' })}
    >
      <div className="ck-q__row">
        <span className="ck-q__mark" aria-hidden="true">
          <GameIcon file={GAME_ICONS.quest} px={22} />
        </span>
        <span className="ck-q__x">
          {quest.href ? (
            // La guía en otra pestaña: la checklist se queda en su paso (decidido 2026-12-02).
            <a className="ck-q__t" href={quest.href} title={s.guideTitle} {...NEW_TAB}>
              {quest.name}
              <NewTabNote />
            </a>
          ) : (
            <span className="ck-q__t">{quest.name}</span>
          )}
          <span className="ck-q__m" data-ck-npc>
            {places?.npc}
          </span>
          {(kind || quest.anyOf) && (
            <span className="ck-q__m">
              {[kind, quest.anyOf && s.questAnyOf(quest.anyOf)].filter(Boolean).join(' · ')}
            </span>
          )}
          {/* La nota de Torre en su línea: pegada al tipo, una larga ocupaba varias líneas sin
              distinguirse de él. */}
          {quest.note && <span className="ck-q__m ck-q__note">{quest.note}</span>}
          <span className="ck-q__m ck-q__lock" data-ck-lock hidden />
        </span>
        <span className="ck-q__side">
          <span data-ck-start>{places?.start && <CoordinatesChip {...places.start} />}</span>
          {quest.level != null && <span className="ck-q__lv">{s.questLevel(quest.level)}</span>}
        </span>
        {quest.kind !== 'take' && (
          <button
            type="button"
            className="ck-q__hit ck-js"
            aria-pressed="false"
            aria-label={p.markQuest(quest.name)}
            data-q-hit
            disabled
            data-ck-wait
            data-name={quest.name}
          >
            <span className="ck-q__ck">{CHECK}</span>
          </button>
        )}
      </div>
      {quest.route && <Route route={quest.route} places={places?.objectives} />}
    </li>
  )
}

/** Las opciones de una fila, la primera y las demás: «Pandaburg o Pandapils». */
const needOptions = (row: NeedRowView): NeedOptionView[] => [row, ...(row.alternatives ?? [])]

/** El nombre de una fila con sus opciones: «Pandaburg o Pandapils». */
const needName = (row: NeedRowView) =>
  needOptions(row)
    .map((option) => option.name)
    .join(` ${s.needOr} `)

/**
 * Las opciones de una fila con su cantidad: «1 × Pandaburg o 1 × Pandapils». La cantidad se ve
 * o, en una casilla de Objetos que ya la enseña en su icono, solo la oye un lector de
 * pantalla. Con varias opciones, cada objeto es su propio `copyhost`: copiar uno no tapa al
 * otro. Con una sola, el `copyhost` es la fila entera (`soleCopyhost`).
 */
function NeedOptions({ row, amounts }: { row: NeedRowView; amounts: 'shown' | 'hidden' }) {
  const options = needOptions(row)
  return options.map((option, index) => {
    const amount =
      amounts === 'shown' ? (
        <b>{formatAmount(option.quantity)} ×</b>
      ) : (
        <span className="sr-only">{formatAmount(option.quantity)} × </span>
      )
    const name =
      option.kind === 'item' ? (
        <CopyName name={option.name} />
      ) : (
        <span className="ck-plain">{option.name}</span>
      )
    const own = options.length > 1 && option.kind === 'item'
    return (
      <span key={index} className="ck-need__o">
        {index > 0 && ` ${s.needOr} `}
        <span className={own ? 'copyhost ck-opt ck-need__q' : 'ck-need__q'}>
          {amount}
          {amounts === 'shown' && ' '}
          {name}
        </span>
      </span>
    )
  })
}

/** La fila entera copia el nombre solo si es un único objeto del juego. */
const soleCopyhost = (row: NeedRowView) => row.kind === 'item' && !row.alternatives?.length

function NeedRow({
  row,
  category,
  stepId,
}: {
  row: NeedRowView & { prerequisite?: string; prerequisiteText?: string }
  category: NeedGroupView['category']
  stepId: string
}) {
  return (
    <li className={`row ck-need${soleCopyhost(row) ? ' copyhost' : ''}`}>
      <input
        type="checkbox"
        className="checkbox ck-js"
        data-own={`${row.key}#${stepId}`}
        {...(row.prerequisite && { 'data-pre': row.prerequisite })}
        disabled
        data-ck-wait
        aria-label={p.own(needName(row))}
      />
      {row.kind === 'item' ? (
        <IconWell image={row.icon} />
      ) : (
        <IconWell file={labelIcon(row.name, category)} />
      )}
      <span className="ck-need__t">
        <NeedOptions row={row} amounts="shown" />
        {row.note && <span className="ck-item__r">{row.note}</span>}
        {row.prerequisiteText && (
          <span className="ck-item__r">{s.prerequisiteFor(row.prerequisiteText)}</span>
        )}
      </span>
    </li>
  )
}

function NeedGroups({
  groups,
  heading,
  stepId,
}: {
  groups: NeedGroupView<NeedRowView & { prerequisite?: string }>[]
  heading: number
  stepId: string
}) {
  const H = `h${heading}` as 'h4'
  return groups.map((group) => (
    <div key={group.title} className="ck-needs__g">
      <H className="ck-micro">{group.title}</H>
      <ul role="list" className="needs__items">
        {group.rows.map((row, index) => (
          <NeedRow key={index} row={row} category={group.category} stepId={stepId} />
        ))}
      </ul>
    </div>
  ))
}

/**
 * Las almas que se capturan en el paso para el Dofus Ocre: cada jefe con su piedra de alma y la
 * casilla de su alma, la misma de la checklist del Ocre (`souls` del progreso). No cuentan para
 * el paso.
 */
function Captures({ captures, id }: { captures: NonNullable<StepView['captures']>; id: string }) {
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
              <input
                type="checkbox"
                className="checkbox ck-js"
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

/**
 * El esqueleto del paso que llega del servidor al abrirlo, con su forma (DESIGN.md, Components:
 * Skeleton), y el aviso si no llega. Lo enseña la isla o, antes de que llegue ella, el CSS con
 * #paso-N en la dirección: si la isla no llega nunca, deja de latir y sale `stepLate`. Con
 * `open` va a la vista desde el servidor: la página no lleva ningún paso.
 */
export function StepPlaceholder({ open = false }: { open?: boolean }) {
  return (
    <div className="ck-hold" data-ck-placeholder {...(open && { 'data-open': '' })}>
      <p className="sr-only" role="status" data-ck-placeholder-status />
      <div className="ck-hold__bones" aria-hidden="true">
        <div className="ck-dh">
          <Bone className="ck-hold__ban" />
          <div className="ck-hold__lines">
            <Bone className="ck-hold__t" />
            <Bone className="ck-hold__p" />
            <Bone className="ck-hold__p" />
            <Bone className="ck-hold__p ck-hold__p--end" />
          </div>
        </div>
        <Bone className="ck-hold__h" />
        <Bone className="ck-hold__q" />
        <Bone className="ck-hold__q" />
        <Bone className="ck-hold__q" />
      </div>
      <p className="ck-hold__late">{s.stepLate}</p>
      <div className="ck-hold__fail">
        <p role="alert" data-ck-placeholder-alert />
        <button type="button" className="ck-btn" data-ck-retry>
          {s.retry}
        </button>
      </div>
    </div>
  )
}

/** El aviso de la página de un paso que no se pudo leer, el mismo de la isla: «Reintentar» la recarga. */
export function StepFailed({ slug, n }: { slug: string; n: number }) {
  return (
    <div className="ck-hold__fail ck-solo__fail">
      <p role="alert">{island.stepFailed(n)}</p>
      <a className="ck-btn" href={stepPagePath(slug, n)} rel="nofollow">
        {s.retry}
      </a>
    </div>
  )
}

/**
 * Un paso entero. La página lleva el primero; los demás llegan a la isla al abrirlos.
 * `details`: quién da cada misión y dónde está cada cosa. `hrefOf`: a dónde llevan sus enlaces a
 * otros pasos.
 */
export function StepDetail({
  step,
  last,
  details,
  hrefOf = (n) => `#paso-${n}`,
}: {
  step: StepView
  last: number
  details?: ChecklistDetails | null
  hrefOf?: (n: number) => string
}) {
  const id = (part: string) => `ck-${part}-${step.n}`
  const places = (quest: QuestRowView) => {
    const detail = details?.q[quest.dofusId]
    return detail && questPlaces(detail)
  }
  return (
    <article
      className="ck-step"
      id={`paso-${step.n}`}
      data-step={step.n}
      aria-labelledby={id('t')}
      {...(step.n === 1 && { 'data-open': '' })}
    >
      <div className="ck-step__scroll">
        <header className="ck-dh">
          <div className="ck-dh__ban" aria-hidden="true">
            {step.banner && (
              <span className="ck-dh__bg">
                <Picture image={step.banner} alt="" sizes="160px" />
              </span>
            )}
            <span className="ck-dh__shade" />
            <span className="ck-dh__num">{step.n}</span>
            {step.zone && <span className="ck-dh__zone">{step.zone}</span>}
            <span className="ck-dh__ground" />
            {step.figure?.image && (
              <span className="ck-dh__fig">
                <Picture image={step.figure.image} alt="" sizes="104px" />
              </span>
            )}
          </div>
          <div className="ck-dh__main">
            <div className="ck-dh__title">
              {step.icon && <IconWell image={step.icon} />}
              <h2 className="ck-dh__t" id={id('t')}>
                <span className="sr-only">{s.stepPrefix(step.n)}</span>
                {step.label}
              </h2>
            </div>
            <p className="ck-micro ck-dh__k">{s.guideText}</p>
            <GuideText step={step} />
            {(step.hasStop || step.hasResolve) && (
              <p className="ck-legend">
                {step.hasStop && <span className="l-stop">{s.legendStop}</span>}
                {step.hasResolve && <span className="l-done">{s.legendResolve}</span>}
              </p>
            )}
            {(step.closedBy ||
              step.closes.length > 0 ||
              step.updates.length > 0 ||
              step.resumedIn.length > 0) && (
              <p className="ck-dh__rel">
                {step.closedBy && (
                  <a
                    className="ck-tag ck-tag--stop hit-target"
                    href={hrefOf(step.closedBy)}
                    data-pick={step.closedBy}
                  >
                    {s.closedIn(step.closedBy)}
                  </a>
                )}
                {step.closes.map((n) => (
                  <a
                    key={n}
                    className="ck-tag ck-tag--done hit-target"
                    href={hrefOf(n)}
                    data-pick={n}
                  >
                    {s.closes(n)}
                  </a>
                ))}
                {step.updates.map((n) => (
                  <a
                    key={`u${n}`}
                    className="ck-tag ck-tag--soft hit-target"
                    href={hrefOf(n)}
                    data-pick={n}
                  >
                    {s.updates(n)}
                  </a>
                ))}
                {step.resumedIn.map((n) => (
                  <a
                    key={`r${n}`}
                    className="ck-tag ck-tag--soft hit-target"
                    href={hrefOf(n)}
                    data-pick={n}
                  >
                    {s.resumedIn(n)}
                  </a>
                ))}
              </p>
            )}
            {step.figure?.name && (
              <p className="ck-dh__fn">
                {step.figure.role && `${step.figure.role}: `}
                <b>{step.figure.name}</b>
              </p>
            )}
            {/* «Buscar gente» (C1): vacío en la página ISR; el botón de la cuenta lo llena con el
                tablero encendido. */}
            <span className="ck-dh__board" data-board-step={step.stepId} />
          </div>
        </header>
        {step.note && (
          <div className="ck-note">
            <b>{s.note}</b> <GuideRichText content={step.note} />
          </div>
        )}
        {step.needs.length > 0 && (
          <section className="ck-sec" aria-labelledby={id('ne')}>
            <h3 className="ck-h3" id={id('ne')}>
              {s.needs}
            </h3>
            <NeedGroups groups={step.needs} heading={4} stepId={step.stepId} />
          </section>
        )}
        {step.captures && <Captures captures={step.captures} id={id('al')} />}
        {step.bosses.length > 0 && (
          <section className="ck-sec" aria-labelledby={id('je')}>
            <h3 className="ck-h3" id={id('je')}>
              {s.bosses}
            </h3>
            <ul role="list" className="ck-rowlist">
              {step.bosses.map((boss) => (
                <li key={boss.name} className="row">
                  {boss.image ? <IconWell image={boss.image} /> : <IconWell icon="combat" />}
                  <span>{boss.name}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="ck-sec" aria-labelledby={id('mi')}>
          <h3 className="ck-h3" id={id('mi')}>
            {s.quests}
          </h3>
          {step.quests.length > 0 ? (
            <>
              {/* Las dos frases desde el servidor, y el CSS elige: la isla ya no cambia el texto
                  al llegar, que pasaba de una línea a dos y bajaba la lista (SA-54). */}
              <p className="ck-q__howto">
                <span className="ck-nojs">{s.questsHowto}</span>
                <span className="ck-js">{p.questHowto}</span>
              </p>
              <ol className="ck-qs" role="list">
                {step.quests.map((quest) => (
                  <QuestRow key={quest.dofusId} quest={quest} n={step.n} places={places(quest)} />
                ))}
              </ol>
            </>
          ) : (
            <p className="ck-muted">{s.noQuests}</p>
          )}
        </section>
      </div>
      <footer className="ck-foot">
        {step.n > 1 ? (
          <a className="ck-ghost hit-target" href={hrefOf(step.n - 1)} data-pick={step.n - 1}>
            {chevron('M10 3.5 5.5 8l4.5 4.5')}
            <span className="sr-only">{s.previous}: </span>
            {step.n - 1}
          </a>
        ) : (
          <span />
        )}
        <button
          type="button"
          className="ck-btn ck-complete"
          data-complete={step.n}
          disabled
          data-ck-wait
        >
          {p.complete(step.n)}
        </button>
        {step.n < last ? (
          <a className="ck-ghost hit-target" href={hrefOf(step.n + 1)} data-pick={step.n + 1}>
            <span className="sr-only">{s.next}: </span>
            {step.n + 1}
            {chevron('M6 3.5 10.5 8 6 12.5')}
          </a>
        ) : (
          <span />
        )}
      </footer>
    </article>
  )
}

/** El icono de un prerrequisito: su logro, su misión, hasta cuatro oficios o su hechizo. */
function PrerequisiteIcons({ icon }: { icon: PrerequisiteRowView['icon'] }) {
  if (icon.kind === 'achievement') {
    return icon.image ? (
      <Picture image={icon.image} alt="" />
    ) : (
      <GameIcon file={GAME_ICONS.achievement} px={28} />
    )
  }
  if (icon.kind === 'jobs') {
    return icon.jobs.slice(0, 4).map((job) => <GameIcon key={job} file={JOB_ICONS[job]} px={64} />)
  }
  if (icon.kind === 'spell') return <GameIcon file={SPELL_ICONS[icon.spell]} px={64} />
  return <GameIcon file={GAME_ICONS.quest} px={70} />
}

/**
 * Un prerrequisito como tarjeta, como en la web anterior: el icono, la zona, el título y el
 * detalle, que nombran su casilla. La casilla, invisible, cubre la tarjeta, así que pulsarla en
 * cualquier sitio lo marca; la guía va encima.
 */
function PrerequisiteCard({ row }: { row: PrerequisiteRowView }) {
  const id = `ck-pre-${row.key}`
  const icons = row.icon.kind === 'jobs' ? Math.min(row.icon.jobs.length, 4) : 1
  return (
    <li className="ck-pre" {...(row.optional && { 'data-optional': '' })}>
      <input
        type="checkbox"
        className="ck-pre__box ck-js"
        id={id}
        // Su nombre, el texto de Torre tal cual: la tarjeta lo enseña partido.
        aria-label={row.text}
        data-pre-check={row.key}
        disabled
        data-ck-wait
      />
      <label htmlFor={id} className="ck-pre__body" title={row.text} aria-hidden="true">
        <span
          className="ck-pre__ic well"
          {...(icons > 1 && { 'data-n': icons > 2 ? 4 : 2 })}
          aria-hidden="true"
        >
          <PrerequisiteIcons icon={row.icon} />
        </span>
        <span className="ck-pre__x">
          {row.zone && <span className="ck-pre__zone">{row.zone}</span>}
          <span className="ck-pre__t">{row.title}</span>
          {row.detail && <span className="ck-pre__d">{row.detail}</span>}
        </span>
      </label>
      <span className="ck-pre__side">
        {/* «Opcional» y el ✓ en la misma fila, arriba; la guía, abajo */}
        <span className="ck-pre__top">
          {row.optional && (
            <span className="ck-pre__tag" aria-hidden="true">
              {s.prerequisiteOptional}
            </span>
          )}
          <span className="ck-pre__ck ck-js" aria-hidden="true">
            {CHECK}
          </span>
        </span>
        {row.href && (
          <a className="ck-pre__guide hit-target" href={row.href} title={s.guideTitle} {...NEW_TAB}>
            {s.prerequisiteGuide}
            <span aria-hidden="true"> ↗</span>
            <NewTabNote />
          </a>
        )}
      </span>
    </li>
  )
}

/**
 * Prerrequisitos: la introducción de Torre, sus avisos y sus grupos, cada prerrequisito como
 * tarjeta con su casilla y cuántos hay hechos por grupo, y los objetos que piden.
 */
export function Prerequisites({ view }: { view: ChecklistView }) {
  const { intro, groups, notes, needs } = view.prerequisites
  return (
    <div className="ck-pad">
      <h2 className="sr-only">{s.tabs.prerequisites}</h2>
      <div className="ck-prebar ck-js">
        <p className="ck-muted">{p.prereqHowto}</p>
        <div>
          <button type="button" className="ck-btn" data-ck-pre="all" disabled data-ck-wait>
            {p.prereqAll}
          </button>{' '}
          <button type="button" className="ck-ghost" data-ck-pre="none" disabled data-ck-wait>
            {p.prereqNone}
          </button>
        </div>
      </div>
      {intro && <p className="ck-text ck-intro">{intro}</p>}
      {notes.length > 0 && (
        <section className="ck-notes" aria-labelledby="ck-notes-h">
          <h3 className="ck-micro ck-notes__h" id="ck-notes-h">
            {s.prerequisiteNotes}
          </h3>
          {notes.map((note, index) => (
            <div
              key={index}
              className="ck-notes__i"
              role="note"
              aria-labelledby={`ck-note-${index}`}
            >
              <h4 className="ck-notes__t" id={`ck-note-${index}`}>
                {note.title}
              </h4>
              <p className="ck-notes__p">{note.text}</p>
            </div>
          ))}
        </section>
      )}
      {groups.map((group, index) => (
        <section key={index} className="ck-pg" aria-labelledby={`ck-pg-${index}`}>
          <h3 className="ck-micro ck-pg__h" id={`ck-pg-${index}`}>
            {group.title}
            <span className="ck-pg__n ck-js" data-ck-pg-n aria-hidden="true" />
          </h3>
          <ul className="ck-pres" role="list">
            {group.rows.map((row) => (
              <PrerequisiteCard key={row.key} row={row} />
            ))}
          </ul>
        </section>
      ))}
      {needs.length > 0 && (
        <section className="ck-pg" aria-labelledby="ck-pg-needs">
          <h3 className="ck-micro ck-pg__h" id="ck-pg-needs">
            {s.prerequisiteNeeds}
          </h3>
          <NeedGroups groups={needs} heading={4} stepId={PREREQUISITE_PART} />
        </section>
      )}
    </div>
  )
}

function TotalSlot({ row, category }: { row: TotalRowView; category: string }) {
  const file = row.kind === 'label' ? labelIcon(row.name, category) : undefined
  return (
    <li
      className={`ck-slot${soleCopyhost(row) ? ' copyhost' : ''}`}
      data-ck-slot={row.key}
      data-steps={row.steps.join(' ')}
      {...(row.prerequisites?.length && { 'data-pre': row.prerequisites.join(' ') })}
      data-cat={category}
      data-search={fold(
        needOptions(row)
          .map((option) => option.name)
          .join(' '),
      )}
    >
      <span className="ck-slot__w copywell" aria-hidden="true">
        {row.kind === 'item' && row.icon && <Picture image={row.icon} alt="" />}
        {file && <GameIcon file={file} px={48} />}
        <span className="ck-slot__q">
          {needOptions(row)
            .map((option) => formatAmount(option.quantity))
            .join(' / ')}
        </span>
      </span>
      <input
        type="checkbox"
        className="checkbox ck-slot__chk ck-js"
        aria-label={p.own(needName(row))}
        disabled
        data-ck-wait
      />
      <span className="ck-slot__n">
        <NeedOptions row={row} amounts="hidden" />
      </span>
      {row.group && <span className="ck-slot__g">{row.group}</span>}
      <span className="ck-slot__s">{s.totalsSteps(row.steps)}</span>
    </li>
  )
}

/**
 * El hueco de Objetos en la página, hasta que la isla los trae al abrir su pestaña: en una
 * checklist larga son miles de elementos que casi nadie abre. Con la misma introducción que
 * Totals, para que al llegar nada se mueva; sin JavaScript, el enlace a su página.
 */
export function TotalsPlaceholder({ slug }: { slug: string }) {
  return (
    <div className="ck-pad" data-ck-totals>
      <h2 className="sr-only">{s.tabs.items}</h2>
      <p className="ck-text ck-intro">{s.totalsIntro}</p>
      <a className="ck-btn ck-nojs" href={totalsPagePath(slug)} rel="nofollow">
        {s.totalsOpen}
      </a>
      <div className="ck-hold ck-hold--totals">
        <p className="sr-only" role="status" data-ck-totals-status />
        <div className="ck-hold__bones" aria-hidden="true">
          <Bone className="ck-hold__find" />
          <Bone className="ck-hold__h" />
          <div className="ck-slots">
            {Array.from({ length: 12 }, (_, index) => (
              <Bone key={index} className="ck-hold__slot" />
            ))}
          </div>
        </div>
        <p className="ck-hold__late">{s.totalsLate}</p>
        <div className="ck-hold__fail">
          <p role="alert" data-ck-totals-alert />
          <button type="button" className="ck-btn" data-ck-totals-retry>
            {s.retry}
          </button>
        </div>
      </div>
    </div>
  )
}

type SlotGroup = 'soon' | 'later' | 'used'

/**
 * Objetos: todo lo que piden los pasos, sumado por objeto, en «Tus próximos pasos» (lo que
 * piden los cinco próximos pasos pendientes), «Más adelante» y «Ya utilizados» (lo de los
 * pasos hechos). Sin progreso, como lo pinta el servidor: nada utilizado. La isla mueve cada
 * objeto a su grupo y filtra por categoría.
 */
export function Totals({ view }: { view: ChecklistView }) {
  const soon = new Set(view.soonSteps)
  const rows = view.totals
    .flatMap((group) => group.rows.map((row) => ({ row, category: group.category ?? 'other' })))
    .sort((a, b) => Math.min(...a.row.steps) - Math.min(...b.row.steps))
  const inGroup = (group: SlotGroup) =>
    group === 'used'
      ? []
      : rows.filter(({ row }) => row.steps.some((n) => soon.has(n)) === (group === 'soon'))
  const groups: SlotGroup[] = ['soon', 'later', 'used']
  return (
    <div className="ck-pad" data-ck-order={stepOrder(view.steps.map((step) => step.stepId))}>
      <h2 className="sr-only">{s.tabs.items}</h2>
      <p className="ck-text ck-intro">{s.totalsIntro}</p>
      <label className="ck-search ck-find ck-isearch">
        <span className="sr-only">{p.itemSearchLabel}</span>
        {SEARCH_ICON}
        <input type="search" placeholder={p.itemSearch} autoComplete="off" data-ck-iq />
      </label>
      <p className="sr-only" role="status" data-ck-istatus />
      <div className="ck-itools ck-js">
        <div className="ck-cats" role="group" aria-label={p.categories}>
          <button
            type="button"
            className="ck-cat"
            aria-pressed="true"
            data-ck-cat=""
            disabled
            data-ck-wait
          >
            {p.allCategories}
          </button>
          {view.totals.map((group) => (
            <button
              key={group.title}
              type="button"
              className="ck-cat"
              aria-pressed="false"
              data-ck-cat={group.category ?? 'other'}
              disabled
              data-ck-wait
            >
              {group.title}
            </button>
          ))}
        </div>
        <label className="ck-switch">
          <input
            type="checkbox"
            className="checkbox"
            defaultChecked
            data-ck-pending
            disabled
            data-ck-wait
          />
          {p.pendingOnly}
        </label>
      </div>
      <div className="ck-groups">
        {groups.map((group) => {
          const slots = inGroup(group)
          return (
            <section
              key={group}
              className={`ck-group ck-group--${group}`}
              aria-labelledby={`ck-g-${group}`}
              data-ck-group={group}
              hidden={!slots.length}
            >
              <h3 className="ck-micro ck-gh" id={`ck-g-${group}`}>
                {p.groups[group]} <span data-ck-gc>{p.groupCount(slots.length)}</span>
              </h3>
              <ul className="ck-slots" role="list">
                {slots.map(({ row, category }) => (
                  <TotalSlot key={`${category}:${row.key}`} row={row} category={category} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <p className="ck-empty" data-ck-iempty hidden />
    </div>
  )
}

/**
 * La copia de seguridad, el reinicio y el aviso de abajo. Los abre la isla; sin JavaScript no
 * hacen falta, porque no hay progreso que guardar.
 */
/** Lo que se puede reiniciar de una checklist de pasos. */
const STEP_RESETS = [
  ['steps', p.resetSteps],
  ['prereqs', p.resetPrereqs],
  ['owned', p.resetOwned],
] as const

export function ProgressDialogs({
  resets = STEP_RESETS,
}: {
  /** Lo que se puede elegir al reiniciar; las de almas solo reinician sus almas. */
  resets?: readonly (readonly [string, string])[]
} = {}) {
  return (
    <>
      <dialog className="ck-dlg" aria-labelledby="ck-backup-t" data-ck-dialog="backup">
        <div className="ck-dlg__in">
          <button type="button" className="ck-x" data-ck-dialog-close aria-label={p.close}>
            <CloseIcon />
          </button>
          <h2 className="ck-dlg__t" id="ck-backup-t">
            {p.backup}
          </h2>
          <p>{p.backupIntro}</p>
          <p className="ck-dlg__state" data-ck-backup-state />
          <div className="ck-dlg__act ck-dlg__act--start">
            <button type="button" className="ck-btn" data-ck-download>
              {p.download}
            </button>
            <label className="ck-ghost ck-file">
              {p.restore}
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                data-ck-restore
              />
            </label>
          </div>
        </div>
      </dialog>
      <dialog className="ck-dlg" aria-labelledby="ck-reset-t" data-ck-dialog="reset">
        <form method="dialog" className="ck-dlg__in">
          <h2 className="ck-dlg__t" id="ck-reset-t">
            {p.reset}
          </h2>
          <p>{p.resetIntro}</p>
          <fieldset className="ck-dlg__opts">
            <legend className="sr-only">{p.resetWhat}</legend>
            {resets.map(([key, label]) => (
              <label key={key}>
                <input type="checkbox" className="checkbox" defaultChecked data-ck-reset={key} />
                <span>
                  {label} <span className="ck-muted" data-ck-reset-count={key} />
                </span>
              </label>
            ))}
          </fieldset>
          <div className="ck-dlg__act">
            <button type="submit" className="ck-ghost" value="cancel">
              {p.cancel}
            </button>
            <button type="submit" className="ck-btn ck-btn--danger" value="reset">
              {p.resetConfirm}
            </button>
          </div>
        </form>
      </dialog>
      <div className="ck-toast" role="status" data-ck-toast hidden />
    </>
  )
}

/** La hoja de abajo de los móviles, donde la isla abre cada paso. */
export function StepSheet() {
  return (
    <dialog className="ck-sheet" aria-label={s.stepsLabel} data-ck-sheet>
      <div className="ck-sheet__grab" aria-hidden="true" />
      <button type="button" className="ck-x" data-ck-close aria-label={s.close}>
        <CloseIcon />
      </button>
    </dialog>
  )
}
