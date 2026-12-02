'use client'

import { useConfig, useLocale } from '@payloadcms/ui'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { guideStates, type GuideState } from '@/lib/achievements/route-model'
import { achievementStrings } from '@/lib/achievements/strings'

import { CloseIcon, ScrollIcon, SearchIcon } from './icons'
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

/** Lo que tarda en cerrarse (CSS, `_panel-route.scss`); con movimiento reducido, nada. */
const CLOSE_MS = 180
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

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * El selector de misiones de DofusDB: busca por nombre (sin tildes) y dice de cada una su
 * nivel, su zona, su logro y si tiene guía, para no confundir dos con el mismo nombre. Lo
 * usan el editor de las misiones de un logro y la guía de una misión.
 */
export function QuestPicker(props: QuestPickerProps) {
  const { open } = props
  // Cerrado no pinta nada; al cerrar espera a que acabe la animación para desmontarse, y al
  // abrirse de nuevo empieza con la búsqueda vacía.
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>(open ? 'open' : 'closed')
  if (open && phase !== 'open') setPhase('open')
  if (!open && phase === 'open') setPhase('closing')

  // Temporizador del navegador: desmonta el diálogo cuando acaba su animación de cierre.
  useEffect(() => {
    if (phase !== 'closing') return
    const timer = window.setTimeout(() => setPhase('closed'), reducedMotion() ? 0 : CLOSE_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  if (phase === 'closed' || typeof document === 'undefined') return null
  return createPortal(<PickerDialog {...props} closing={phase === 'closing'} />, document.body)
}

function PickerDialog({
  closing,
  description,
  excludeIds,
  onClose,
  onPick,
  title,
}: QuestPickerProps & { closing: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  // La fila que Torre eligió con el ratón o las flechas; sin elegir, la primera que se puede.
  const [chosen, setChosen] = useState<number | null>(null)
  const ids = useId()
  const { config } = useConfig()
  const { code: locale } = useLocale()
  const apiUrl = `${config.serverURL}${config.routes.api}`

  // Abre el diálogo modal al montarse (foco y Esc los pone el navegador) y lo cierra al desmontarse.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    inputRef.current?.focus()
    return () => dialog.close()
  }, [])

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

  const close = () => {
    if (!closing) onClose()
  }

  const pick = (option: QuestOption | undefined) => {
    if (!option || option.disabled) return
    onPick(option.id)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setChosen(moveActive(options, active, event.key === 'ArrowDown' ? 1 : -1))
    } else if (event.key === 'Enter') {
      // Dentro del formulario del documento, Enter lo enviaría.
      event.preventDefault()
      pick(options[active])
    }
  }

  const guideOf = (id: number): GuideState =>
    loaded.status === 'ready' ? (loaded.guides.get(id) ?? 'none') : 'none'

  return (
    <dialog
      aria-labelledby={`${ids}-title`}
      className="ta-picker"
      data-closing={closing ? 'true' : undefined}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      ref={dialogRef}
    >
      <div className="ta-picker__head">
        <div>
          <h2 className="ta-picker__title" id={`${ids}-title`}>
            {title}
          </h2>
          {description ? <p className="ta-picker__description">{description}</p> : null}
        </div>
        <button aria-label={t.close} className="ta-icon-btn" onClick={close} type="button">
          <CloseIcon />
        </button>
      </div>
      <div className="ta-picker__search">
        <SearchIcon size={18} />
        <input
          aria-activedescendant={active >= 0 ? `${ids}-${options[active]?.id}` : undefined}
          aria-controls={`${ids}-list`}
          aria-expanded="true"
          aria-label={t.searchLabel}
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t.searchPlaceholder}
          ref={inputRef}
          role="combobox"
          type="text"
          value={query}
        />
      </div>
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
      <div aria-hidden="true" className="ta-picker__foot">
        <span>{t.hintPick}</span>
        <span>{t.hintMove}</span>
        <span>{t.hintClose}</span>
      </div>
    </dialog>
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
