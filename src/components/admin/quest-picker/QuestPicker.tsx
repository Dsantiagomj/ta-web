'use client'

import { useConfig, useLocale } from '@payloadcms/ui'
import { useEffect, useId, useMemo, useState } from 'react'

import { guideStates, type GuideState } from '@/lib/achievements/route-model'
import { achievementStrings } from '@/lib/achievements/strings'

import { PickerDialog, PickerSearch } from '../picker/PickerDialog'
import { ScrollIcon } from './icons'
import {
  buildGuidesQuery,
  buildQuestsQuery,
  matchesQuery,
  matchRange,
  moveActive,
  toQuestOption,
  type QuestDocLite,
  type QuestOption,
} from './quest-search'

const t = achievementStrings.editor.picker

const SEARCH_DELAY_MS = 250

export interface QuestPickerProps {
  open: boolean
  title: string
  description?: string
  /** Ids de misión que no se pueden elegir (ya están en el logro): salen con «Ya está». */
  excludeIds?: number[]
  onPick: (questId: number) => void
  onClose: () => void
}

type Loaded =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; docs: QuestDocLite[]; guides: Map<number, GuideState> }

/**
 * El selector de misiones de DofusDB: busca por nombre (sin tildes) y dice de cada una su
 * nivel, su zona, su logro y si tiene guía, para no confundir dos con el mismo nombre. Lo
 * usan el editor de las misiones de un logro y la guía de una misión.
 */
export function QuestPicker({ open, title, description, onClose, ...search }: QuestPickerProps) {
  return (
    <PickerDialog description={description} labels={t} onClose={onClose} open={open} title={title}>
      <QuestSearch {...search} />
    </PickerDialog>
  )
}

function QuestSearch({ excludeIds, onPick }: Pick<QuestPickerProps, 'excludeIds' | 'onPick'>) {
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  // La fila que Torre eligió con el ratón o las flechas; sin elegir, la primera que se puede.
  const [chosen, setChosen] = useState<number | null>(null)
  const ids = useId()
  const { config } = useConfig()
  const { code: locale } = useLocale()
  const apiUrl = `${config.serverURL}${config.routes.api}`

  // Temporizador del navegador: espera a que Torre deje de escribir antes de buscar.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), SEARCH_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [query])

  // Busca en la API REST de Payload desde el navegador: misiones y, en una sola petición, sus guías.
  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(
          `${apiUrl}/quests?${buildQuestsQuery({ query: debounced, locale })}`,
          { credentials: 'include', signal: controller.signal },
        )
        if (!response.ok) throw new Error(String(response.status))
        const { docs } = (await response.json()) as { docs: QuestDocLite[] }
        let guides = new Map<number, GuideState>()
        if (docs.length) {
          const guideResponse = await fetch(
            `${apiUrl}/quest-guides?${buildGuidesQuery(docs.map((doc) => doc.id))}`,
            { credentials: 'include', signal: controller.signal },
          )
          if (guideResponse.ok) {
            const body = (await guideResponse.json()) as {
              docs: Parameters<typeof guideStates>[0]
            }
            guides = new Map(
              [...guideStates(body.docs)].map(([quest, { state }]) => [quest, state]),
            )
          }
        }
        setLoaded({ status: 'ready', docs, guides })
        setChosen(null)
      } catch {
        if (!controller.signal.aborted) setLoaded({ status: 'error' })
      }
    })()
    return () => controller.abort()
  }, [apiUrl, debounced, locale])

  const excluded = useMemo(() => new Set(excludeIds ?? []), [excludeIds])
  const options = useMemo<QuestOption[]>(() => {
    if (loaded.status !== 'ready') return []
    return loaded.docs
      .map((doc) => toQuestOption(doc, excluded))
      .filter((option) => !debounced || matchesQuery(option.name, debounced))
  }, [loaded, excluded, debounced])

  const active =
    chosen !== null && options[chosen] && !options[chosen].disabled
      ? chosen
      : moveActive(options, -1, 1)

  const pick = (option: QuestOption | undefined) => {
    if (!option || option.disabled) return
    onPick(option.id)
  }

  const guideOf = (id: number): GuideState =>
    loaded.status === 'ready' ? (loaded.guides.get(id) ?? 'none') : 'none'

  return (
    <>
      <PickerSearch
        activeId={active >= 0 ? `${ids}-${options[active]?.id}` : undefined}
        label={t.searchLabel}
        listId={`${ids}-list`}
        onChange={setQuery}
        onEnter={() => pick(options[active])}
        onMove={(step) => setChosen(moveActive(options, active, step))}
        placeholder={t.searchPlaceholder}
        value={query}
      />
      <div aria-label={t.results} className="ta-picker__list" id={`${ids}-list`} role="listbox">
        {loaded.status === 'loading' ? <p className="ta-picker__empty">{t.loading}</p> : null}
        {loaded.status === 'error' ? <p className="ta-picker__empty">{t.error}</p> : null}
        {loaded.status === 'ready' && options.length === 0 ? (
          <p className="ta-picker__empty">{t.empty}</p>
        ) : null}
        {options.map((option, index) => (
          <QuestOptionRow
            active={index === active}
            guide={guideOf(option.id)}
            id={`${ids}-${option.id}`}
            key={option.id}
            onHover={() => !option.disabled && setChosen(index)}
            onPick={() => pick(option)}
            option={option}
            query={debounced}
          />
        ))}
      </div>
    </>
  )
}

function QuestOptionRow({
  active,
  guide,
  id,
  onHover,
  onPick,
  option,
  query,
}: {
  active: boolean
  guide: GuideState
  id: string
  onHover: () => void
  onPick: () => void
  option: QuestOption
  query: string
}) {
  const range = matchRange(option.name, query)
  const pill = option.disabled
    ? { text: t.already, tone: 'off' }
    : guide === 'published'
      ? { text: t.withGuide, tone: 'ok' }
      : guide === 'draft'
        ? { text: t.draft, tone: 'draft' }
        : { text: t.withoutGuide, tone: 'off' }
  return (
    <div
      aria-disabled={option.disabled || undefined}
      aria-selected={active}
      className="ta-picker__option"
      id={id}
      onClick={onPick}
      onMouseMove={onHover}
      role="option"
    >
      <span className="ta-picker__icon">
        <ScrollIcon size={15} />
      </span>
      <span className="ta-picker__text">
        <strong>
          {range ? (
            <>
              {option.name.slice(0, range[0])}
              <mark>{option.name.slice(range[0], range[1])}</mark>
              {option.name.slice(range[1])}
            </>
          ) : (
            option.name
          )}
        </strong>
        <small>
          {option.detail}
          {option.dofusId ? ` · #${option.dofusId}` : ''}
        </small>
      </span>
      <span className={`ta-pill ta-pill--${pill.tone}`}>{pill.text}</span>
    </div>
  )
}
