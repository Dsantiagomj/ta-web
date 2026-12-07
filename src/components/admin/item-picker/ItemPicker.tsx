'use client'

import { useConfig } from '@payloadcms/ui'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { itemDetail, itemImportUrl, itemSearchUrl } from '@/lib/admin/item-picker'
import { itemPickerStrings as t } from '@/lib/admin/item-picker-strings'
import type { PickerItem } from '@/lib/dofusdb/item-picker'
import { MIN_ITEM_SEARCH_LETTERS } from '@/lib/dofusdb/item-search'

import { matchRange } from '../quest-picker/quest-search'
import { CloseIcon, SearchIcon } from '../quest-picker/icons'

/** Lo que tarda en cerrarse (CSS, `_panel-route.scss`); con movimiento reducido, nada. */
const CLOSE_MS = 180
const SEARCH_DELAY_MS = 300

export interface ItemPickerProps {
  open: boolean
  /** Se llama con el objeto ya guardado en la base: su ID en Payload y su nombre. */
  onPick: (item: { id: number; name: string }) => void
  onClose: () => void
}

/** Lo último que contestó el servidor, con la búsqueda a la que contesta. */
type Answer = { query: string; items: PickerItem[] | null; more: boolean }

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * El selector de objetos de DofusDB: busca por nombre en español (sin tildes ni mayúsculas) y
 * enseña de cada objeto su icono, su nombre, su nivel y qué es. Al elegir uno, el servidor lo
 * guarda en la base con su icono y el selector devuelve su ID. Usa el diálogo del selector de
 * misiones (`ta-picker`).
 */
export function ItemPicker(props: ItemPickerProps) {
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

function PickerDialog({ closing, onClose, onPick }: ItemPickerProps & { closing: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [answer, setAnswer] = useState<Answer | null>(null)
  // La fila que Torre eligió con el ratón o las flechas; sin elegir, la primera.
  const [chosen, setChosen] = useState(0)
  // El objeto que se está guardando (ID de DofusDB) y si falló.
  const [saving, setSaving] = useState<number | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const ids = useId()
  const { config } = useConfig()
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

  // Sin letras suficientes no se pregunta; mientras la respuesta no es de la búsqueda de ahora, carga.
  const tooShort = debounced.replace(/\s/g, '').length < MIN_ITEM_SEARCH_LETTERS
  const current = !tooShort && answer?.query === debounced ? answer : null
  const status = tooShort
    ? 'hint'
    : current === null
      ? 'loading'
      : current.items
        ? 'ready'
        : 'error'

  // Busca en el servidor desde el navegador (API de Payload, con la sesión del panel).
  useEffect(() => {
    if (tooShort) return
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(itemSearchUrl(apiUrl, debounced), {
          credentials: 'include',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(String(response.status))
        const { items, more } = (await response.json()) as { items: PickerItem[]; more?: boolean }
        setAnswer({ query: debounced, items, more: Boolean(more) })
        setChosen(0)
      } catch {
        if (!controller.signal.aborted) setAnswer({ query: debounced, items: null, more: false })
      }
    })()
    return () => controller.abort()
  }, [apiUrl, debounced, tooShort])

  const items = current?.items ?? []
  const busy = saving !== null
  // El guardado en curso: cerrar lo corta, para que un DofusDB colgado no deje el diálogo abierto.
  const importRef = useRef<AbortController | null>(null)
  useEffect(() => () => importRef.current?.abort(), [])

  const close = () => {
    if (closing) return
    importRef.current?.abort()
    onClose()
  }

  // Pide al servidor que guarde el objeto (si no estaba) y devuelve su ID en Payload.
  const pick = async (item: PickerItem | undefined) => {
    if (!item || busy) return
    const controller = new AbortController()
    importRef.current = controller
    setSaving(item.dofusId)
    setSaveFailed(false)
    try {
      const response = await fetch(itemImportUrl(apiUrl), {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dofusId: item.dofusId }),
      })
      if (!response.ok) throw new Error(String(response.status))
      const saved = (await response.json()) as { id: number; name: string }
      onPick({ id: saved.id, name: saved.name })
    } catch {
      if (!controller.signal.aborted) setSaveFailed(true)
    } finally {
      if (!controller.signal.aborted) setSaving(null)
    }
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (items.length === 0) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setChosen((chosen + step + items.length) % items.length)
    } else if (event.key === 'Enter') {
      // Dentro del formulario del documento, Enter lo enviaría.
      event.preventDefault()
      void pick(items[chosen])
    }
  }

  const message =
    status === 'hint'
      ? t.hint
      : status === 'loading'
        ? t.loading
        : status === 'error'
          ? t.error
          : items.length === 0
            ? t.empty
            : null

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
            {t.title}
          </h2>
          <p className="ta-picker__description">{t.description}</p>
        </div>
        <button aria-label={t.close} className="ta-icon-btn" onClick={close} type="button">
          <CloseIcon />
        </button>
      </div>
      <div className="ta-picker__search">
        <SearchIcon size={18} />
        <input
          aria-activedescendant={items[chosen] ? `${ids}-${items[chosen].dofusId}` : undefined}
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
      <div
        aria-busy={status === 'loading' || undefined}
        aria-label={t.results}
        className="ta-picker__list"
        id={`${ids}-list`}
        role="listbox"
      >
        {message ? (
          <p className="ta-picker__empty" role={status === 'error' ? 'alert' : undefined}>
            {message}
          </p>
        ) : null}
        {saveFailed ? (
          <p className="ta-picker__empty" role="alert">
            {t.saveError}
          </p>
        ) : null}
        {items.map((item, index) => (
          <ItemRow
            active={index === chosen}
            id={`${ids}-${item.dofusId}`}
            item={item}
            key={item.dofusId}
            onHover={() => setChosen(index)}
            onPick={() => void pick(item)}
            query={debounced}
            saving={saving === item.dofusId}
          />
        ))}
        {current?.more && items.length > 0 ? <p className="ta-picker__more">{t.more}</p> : null}
      </div>
      <div aria-hidden="true" className="ta-picker__foot">
        <span>{t.hintPick}</span>
        <span>{t.hintMove}</span>
        <span>{t.hintClose}</span>
      </div>
    </dialog>
  )
}

function ItemRow({
  active,
  id,
  item,
  onHover,
  onPick,
  query,
  saving,
}: {
  active: boolean
  id: string
  item: PickerItem
  onHover: () => void
  onPick: () => void
  query: string
  saving: boolean
}) {
  const range = matchRange(item.name, query)
  return (
    <div
      aria-selected={active}
      className="ta-picker__option"
      data-saving={saving ? 'true' : undefined}
      id={id}
      onClick={onPick}
      onMouseMove={onHover}
      role="option"
    >
      <span className="ta-picker__icon">
        {item.iconUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- icono del juego de 128 px que solo ve quien edita en el panel
          <img
            alt=""
            className="ta-picker__thumb"
            height={28}
            loading="lazy"
            src={item.iconUrl}
            width={28}
          />
        ) : null}
      </span>
      <span className="ta-picker__text">
        <strong>
          {range ? (
            <>
              {item.name.slice(0, range[0])}
              <mark>{item.name.slice(range[0], range[1])}</mark>
              {item.name.slice(range[1])}
            </>
          ) : (
            item.name
          )}
        </strong>
        <small>{itemDetail(item)}</small>
      </span>
      {saving ? (
        <span className="ta-pill ta-pill--off">{t.saving}</span>
      ) : item.id !== null ? (
        <span className="ta-pill ta-pill--ok">{t.stored}</span>
      ) : null}
    </div>
  )
}
