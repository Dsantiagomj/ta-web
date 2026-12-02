'use client'

import { useField, useForm, useFormFields } from '@payloadcms/ui'
import type { ArrayFieldClientComponent } from 'payload'
import { Fragment, useEffect, useMemo, useState } from 'react'

import {
  CloseIcon,
  DownIcon,
  InfoIcon,
  PlusIcon,
  SwapIcon,
  UpIcon,
} from '@/components/admin/quest-picker/icons'
import { QuestPicker } from '@/components/admin/quest-picker/QuestPicker'
import { validatePaths } from '@/lib/achievements/paths'
import {
  addAltRow,
  addPath,
  addQuestRow,
  addSplitRow,
  addToRow,
  fillSlot,
  moveRow,
  planPathChanges,
  planRowChanges,
  readRouteFields,
  removeFromRow,
  removePath,
  removeRow,
  renamePath,
  routeSummary,
  setRowName,
  storedRows,
  swapRow,
  togglePaths,
  viewRoute,
  withSlots,
  type RouteItem,
  type RouteState,
} from '@/lib/achievements/route-model'
import { achievementStrings } from '@/lib/achievements/strings'

import { PathsEditor } from './PathsEditor'
import { QuestCard, questName } from './QuestCard'
import { useGuideInfo, useQuestInfo, useRoutes } from './route-data'

const t = achievementStrings.editor

type Slots = Record<string, (number | null)[]>

/** A qué responde el selector abierto: añadir una misión, rellenar un hueco de vía… */
type Target =
  | { mode: 'single' }
  | { mode: 'alt' }
  | { mode: 'more'; index: number }
  | { mode: 'fill'; index: number; lane: number }

const newRowId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')

const laneStyle = (lane: number) => ({ ['--lane' as string]: `var(--ta-lane-${lane + 1})` })

/**
 * El editor de las misiones de un logro y de sus vías (reemplaza la lista de «Misiones» y la
 * de «Vías»). Lee y escribe el formulario del documento con las mismas filas de siempre
 * (`quests` y `paths`), así que borradores, autoguardado y cambios sin guardar siguen igual.
 */
export const QuestRoute: ArrayFieldClientComponent = ({ path }) => {
  const { customComponents } = useField({ path })
  const { dispatchFields, getFields, setModified } = useForm()
  const { adminUrl } = useRoutes()

  const json = useFormFields(([fields]) => JSON.stringify(readRouteFields(fields)))
  const read = useMemo(() => JSON.parse(json) as RouteState, [json])

  // Los huecos de un paso dividido a medias no se guardan: viven aquí hasta que se llenan.
  const [slots, setSlots] = useState<Slots>({})
  const state = useMemo(() => ({ ...read, rows: withSlots(read.rows, slots) }), [read, slots])
  const [savedPaths, setSavedPaths] = useState<string[]>([])
  const [picker, setPicker] = useState<Target | null>(null)
  // El último selector abierto: su título se queda mientras el diálogo se cierra.
  const [shown, setShown] = useState<Target | null>(null)
  const [renaming, setRenaming] = useState<Set<string>>(new Set())
  const [notice, setNotice] = useState('')

  // Temporizador del navegador: el aviso se borra solo a los cinco segundos.
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const questIds = useMemo(() => [...new Set(state.rows.flatMap((row) => row.quests))], [state])
  const info = useQuestInfo(questIds)
  const { guides, ready } = useGuideInfo(questIds)
  const view = useMemo(() => viewRoute(state), [state])
  const summary = useMemo(() => routeSummary(state, guides), [state, guides])

  const fresh = (): RouteState => {
    const now = readRouteFields(getFields())
    return { ...now, rows: withSlots(now.rows, slots) }
  }

  /** Lleva el formulario del documento al estado nuevo con los mismos pasos que daría el panel. */
  const commit = (next: RouteState) => {
    const prev = fresh()
    setSlots(
      Object.fromEntries(
        next.rows.flatMap((row) => (row.slots ? [[row.id, row.slots] as const] : [])),
      ),
    )
    const field = (value: unknown) => ({ value, initialValue: value, valid: true })
    for (const op of planRowChanges(storedRows(prev), storedRows(next))) {
      if (op.op === 'remove') {
        dispatchFields({ type: 'REMOVE_ROW', path: 'quests', rowIndex: op.index })
      } else if (op.op === 'move') {
        dispatchFields({
          type: 'MOVE_ROW',
          path: 'quests',
          moveFromIndex: op.from,
          moveToIndex: op.to,
        })
      } else if (op.op === 'add') {
        dispatchFields({
          type: 'ADD_ROW',
          path: 'quests',
          rowIndex: op.index,
          subFieldState: {
            id: field(op.row.id),
            name: field(op.row.name),
            quests: field(op.row.quests),
          },
        })
      } else {
        if (op.name !== undefined) {
          dispatchFields({ type: 'UPDATE', path: `quests.${op.index}.name`, value: op.name })
        }
        if (op.quests) {
          dispatchFields({ type: 'UPDATE', path: `quests.${op.index}.quests`, value: op.quests })
        }
      }
    }
    for (const op of planPathChanges(prev.paths, next.paths)) {
      if (op.op === 'remove') {
        dispatchFields({ type: 'REMOVE_ROW', path: 'paths', rowIndex: op.index })
      } else if (op.op === 'add') {
        dispatchFields({
          type: 'ADD_ROW',
          path: 'paths',
          rowIndex: op.index,
          subFieldState: { id: field(newRowId()), name: field(op.name) },
        })
      } else {
        dispatchFields({ type: 'UPDATE', path: `paths.${op.index}.name`, value: op.name })
      }
    }
    setModified(true)
  }
  const change = (update: (current: RouteState) => RouteState) => commit(update(fresh()))

  const openPicker = (target: Target) => {
    setShown(target)
    setPicker(target)
  }

  const pick = (questId: number) => {
    const target = picker
    setPicker(null)
    if (!target) return
    if (target.mode === 'single') {
      change((current) => addQuestRow(current, newRowId(), questId))
    } else if (target.mode === 'alt') {
      const index = fresh().rows.length
      change((current) => addAltRow(current, newRowId(), [questId]))
      // La otra alternativa, cuando se cierra este selector.
      window.setTimeout(() => openPicker({ mode: 'more', index }), 220)
    } else if (target.mode === 'more') {
      change((current) => addToRow(current, target.index, questId))
    } else {
      change((current) => fillSlot(current, target.index, target.lane, questId))
    }
  }

  const problem = state.paths.length ? validatePaths(state.paths.map((name) => ({ name }))) : true
  const pickerText = shown && pickerStrings(shown, state.paths)
  const last = state.rows.length - 1
  const lanes = state.paths.length

  const tools = (index: number) => (
    <>
      <button
        aria-label={t.up}
        className="ta-icon-btn"
        disabled={index === 0}
        onClick={() => change((current) => moveRow(current, index, index - 1))}
        type="button"
      >
        <UpIcon />
      </button>
      <button
        aria-label={t.down}
        className="ta-icon-btn"
        disabled={index === last}
        onClick={() => change((current) => moveRow(current, index, index + 1))}
        type="button"
      >
        <DownIcon />
      </button>
      <button
        aria-label={t.remove}
        className="ta-icon-btn"
        onClick={() => {
          change((current) => removeRow(current, index))
          setNotice(t.removed)
        }}
        type="button"
      >
        <CloseIcon />
      </button>
    </>
  )

  const card = (id: number, onRemove?: () => void) => (
    <QuestCard
      adminUrl={adminUrl}
      doc={info.get(id)}
      guide={guides.get(id)}
      guidesReady={ready}
      id={id}
      onRemove={onRemove}
    />
  )

  const renameField = (index: number, always: boolean) => {
    const row = state.rows[index]!
    if (!always && !row.name && !renaming.has(row.id)) return null
    return (
      <label className="ta-row-name">
        <span>{t.rowName}</span>
        <input
          onChange={(event) => change((current) => setRowName(current, index, event.target.value))}
          placeholder={t.rowNameHelp}
          type="text"
          value={row.name}
        />
      </label>
    )
  }

  const renameButton = (index: number) => {
    const row = state.rows[index]!
    if (row.name || renaming.has(row.id)) return null
    return (
      <button
        className="ta-btn ta-btn--ghost"
        onClick={() => setRenaming((set) => new Set(set).add(row.id))}
        type="button"
      >
        {t.renameRow}
      </button>
    )
  }

  const renderItem = (item: RouteItem) => {
    const row = state.rows[item.index]!
    const shared = item.phase === 'shared'
    if (item.kind === 'split') {
      const cells = item.lanes!
      return (
        <li className="ta-step ta-split-row" key={row.id}>
          <span className="ta-step__n">{item.step}</span>
          <div>
            <div className="ta-split-row__cells" style={{ ['--lanes' as string]: lanes }}>
              {cells.map((id, lane) =>
                id !== null ? (
                  <div
                    className="ta-split-row__cell"
                    key={`${row.id}-${lane}`}
                    style={laneStyle(lane)}
                  >
                    {card(id, () => change((current) => removeFromRow(current, item.index, id)))}
                  </div>
                ) : (
                  <button
                    className="ta-slot"
                    key={`${row.id}-${lane}`}
                    onClick={() => openPicker({ mode: 'fill', index: item.index, lane })}
                    style={laneStyle(lane)}
                    type="button"
                  >
                    <PlusIcon size={14} />
                    {t.slot(state.paths[lane] || t.unnamedPath)}
                  </button>
                ),
              )}
              {lanes === 2 ? (
                <button
                  aria-label={t.swap}
                  className="ta-swap"
                  onClick={() => change((current) => swapRow(current, item.index))}
                  title={t.swapTitle}
                  type="button"
                >
                  <SwapIcon size={15} />
                </button>
              ) : null}
            </div>
            {row.slots ? <p className="ta-step__note">{t.partialSplit}</p> : null}
            <div className="ta-row-tools">
              {lanes > 2 ? (
                <button
                  className="ta-btn ta-btn--ghost"
                  onClick={() => change((current) => swapRow(current, item.index))}
                  type="button"
                >
                  <SwapIcon size={14} />
                  {t.rotate}
                </button>
              ) : null}
              {tools(item.index)}
            </div>
          </div>
        </li>
      )
    }
    if (item.kind === 'alt') {
      return (
        <li className="ta-step" key={row.id}>
          <span className="ta-step__n">{item.step}</span>
          <div className="ta-alt">
            <div className="ta-alt__k">
              <span>{t.altKicker}</span>
              <span className="ta-alt__tools">
                <button
                  aria-label={t.picker.titles.more}
                  className="ta-icon-btn"
                  onClick={() => openPicker({ mode: 'more', index: item.index })}
                  type="button"
                >
                  <PlusIcon />
                </button>
                {tools(item.index)}
              </span>
            </div>
            {renameField(item.index, true)}
            {item.questIds.map((id) => (
              <Fragment key={id}>
                {card(id, () => change((current) => removeFromRow(current, item.index, id)))}
              </Fragment>
            ))}
            {shared ? <small className="ta-step__shared">{t.shared}</small> : null}
          </div>
        </li>
      )
    }
    return (
      <li className="ta-step" key={row.id}>
        <span className="ta-step__n">{item.step}</span>
        <div className="ta-single">
          {item.kind === 'empty' ? (
            <div className="ta-q ta-q--empty">{t.emptyRow}</div>
          ) : (
            card(item.questIds[0]!)
          )}
          {renameField(item.index, false)}
          <div className="ta-row-tools">
            {shared ? <small className="ta-step__shared">{t.shared}</small> : null}
            {renameButton(item.index)}
            {tools(item.index)}
          </div>
        </div>
      </li>
    )
  }

  const before = view.fork < 0 ? view.items : view.items.slice(0, view.fork)
  const after = view.fork < 0 ? [] : view.items.slice(view.fork)

  return (
    <div className="ta-route">
      <div className="ta-route__intro">
        <div>
          <h2 className="ta-route__title">{t.heading}</h2>
          <p className="ta-route__help">{t.intro}</p>
        </div>
      </div>
      {customComponents?.Description}
      <PathsEditor
        onAdd={() => change((current) => addPath(current))}
        onRemove={(lane) => change((current) => removePath(current, lane))}
        onRename={(lane, name) => change((current) => renamePath(current, lane, name))}
        onToggle={(on) =>
          change((current) => {
            const result = togglePaths(current, on, savedPaths)
            setSavedPaths(result.saved)
            return result.state
          })
        }
        paths={state.paths}
        problem={problem === true ? null : problem}
      />

      {before.length ? <ol className="ta-route__list">{before.map(renderItem)}</ol> : null}
      {after.length ? (
        <>
          <div className="ta-fork">{t.fork}</div>
          <div className="ta-lanes" style={{ ['--lanes' as string]: lanes }}>
            {state.paths.map((name, lane) => (
              <div className="ta-lane-title" key={lane} style={laneStyle(lane)}>
                <b>{lane + 1}</b>
                {name || t.unnamedPath}
              </div>
            ))}
          </div>
          <ol className="ta-route__list">{after.map(renderItem)}</ol>
        </>
      ) : null}

      <div className="ta-route__add">
        <button className="ta-btn" onClick={() => openPicker({ mode: 'single' })} type="button">
          <PlusIcon size={14} />
          {t.add.quest}
        </button>
        {lanes >= 2 ? (
          <button
            className="ta-btn"
            onClick={() => change((current) => addSplitRow(current, newRowId()))}
            type="button"
          >
            <PlusIcon size={14} />
            {t.add.split}
          </button>
        ) : null}
        <button className="ta-btn" onClick={() => openPicker({ mode: 'alt' })} type="button">
          <PlusIcon size={14} />
          {t.add.alt}
        </button>
      </div>
      <p aria-live="polite" className="ta-route__notice" role="status">
        {notice}
      </p>

      <div className="ta-callout">
        <InfoIcon size={18} />
        <div>
          <strong>{lanes >= 2 ? t.help.splitLead : t.help.plainLead}</strong>{' '}
          {lanes >= 2 ? t.help.split(state.paths) : t.help.plain}
        </div>
      </div>

      <section aria-label={t.summary.heading} className="ta-summary">
        <h3>{t.summary.heading}</h3>
        {state.rows.length === 0 ? <p>{t.summary.noSteps}</p> : null}
        {state.rows.length > 0 && summary.paths.length === 0 ? (
          <p>{t.summary.steps(summary.steps)}</p>
        ) : null}
        {summary.paths.length > 0 ? (
          <>
            <p className="ta-summary__muted">{t.summary.common(summary.common)}</p>
            {summary.paths.map((entry, lane) => (
              <p key={entry.name || lane} style={laneStyle(lane)}>
                <b className="ta-summary__lane">{entry.name || t.unnamedPath}</b>:{' '}
                {entry.steps.length
                  ? entry.steps
                      .map((ids) => ids.map((id) => questName(id, info.get(id))).join(t.summary.or))
                      .join(t.summary.arrow)
                  : t.summary.pathEmpty}
              </p>
            ))}
          </>
        ) : null}
        {state.rows.length > 0 && ready ? (
          <p className="ta-summary__muted">
            {summary.withoutGuide
              ? t.summary.withoutGuide(summary.withoutGuide)
              : t.summary.allGuides}
          </p>
        ) : null}
      </section>

      <QuestPicker
        description={pickerText?.description}
        excludeIds={questIds}
        onClose={() => setPicker(null)}
        onPick={pick}
        open={picker !== null}
        title={pickerText?.title ?? ''}
      />
    </div>
  )
}

function pickerStrings(target: Target, paths: string[]) {
  const p = t.picker
  switch (target.mode) {
    case 'single':
      return { title: p.titles.single, description: p.descriptions.single }
    case 'alt':
      return { title: p.titles.alt, description: p.descriptions.alt }
    case 'more':
      return { title: p.titles.more, description: p.descriptions.more }
    case 'fill':
      return {
        title: p.titles.fill(paths[target.lane] || t.unnamedPath),
        description: p.descriptions.fill,
      }
  }
}
