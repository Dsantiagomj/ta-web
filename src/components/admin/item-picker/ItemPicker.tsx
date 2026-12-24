'use client'

import { useConfig } from '@payloadcms/ui'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'

import { itemDetail, itemImportUrl, itemSearchUrl } from '@/lib/admin/item-picker'
import { itemPickerStrings as t } from '@/lib/admin/item-picker-strings'
import type { PickerItem } from '@/lib/dofusdb/item-picker'
import { MIN_ITEM_SEARCH_LETTERS } from '@/lib/dofusdb/item-search'

import { PickerDialog, PickerSearch } from '../picker/PickerDialog'
import { matchRange } from '../quest-picker/quest-search'

const SEARCH_DELAY_MS = 300

export interface ItemPickerProps {
  open: boolean
  /** Se llama con el objeto ya guardado en la base: su ID en Payload y su nombre. */
  onPick: (item: { id: number; name: string }) => void
  onClose: () => void
}

/** Lo último que contestó el servidor, con la búsqueda a la que contesta. */
type Answer = { query: string; items: PickerItem[] | null; more: boolean }

/**
 * El selector de objetos de DofusDB: busca por nombre en español (sin tildes ni mayúsculas) y
 * enseña de cada objeto su icono, su nombre, su nivel y qué es. Al elegir uno, el servidor lo
 * guarda en la base con su icono y el selector devuelve su ID.
 */
export function ItemPicker({ open, onPick, onClose }: ItemPickerProps) {
  // El guardado en curso: cerrar lo corta, para que un DofusDB colgado no deje el diálogo abierto.
  const importRef = useRef<AbortController | null>(null)
  return (
    <PickerDialog
      description={t.description}
      labels={t}
      onClose={() => {
        importRef.current?.abort()
        onClose()
      }}
      open={open}
      title={t.title}
    >
      <ItemSearch importRef={importRef} onPick={onPick} />
    </PickerDialog>
  )
}

function ItemSearch({
  importRef,
  onPick,
}: Pick<ItemPickerProps, 'onPick'> & { importRef: RefObject<AbortController | null> }) {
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
  // Petición del navegador: si el selector se desmonta a medio guardar, se corta.
  useEffect(() => () => importRef.current?.abort(), [importRef])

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
    <>
      <PickerSearch
        activeId={items[chosen] ? `${ids}-${items[chosen].dofusId}` : undefined}
        label={t.searchLabel}
        listId={`${ids}-list`}
        onChange={setQuery}
        onEnter={() => void pick(items[chosen])}
        onMove={(step) => {
          if (items.length > 0) setChosen((chosen + step + items.length) % items.length)
        }}
        placeholder={t.searchPlaceholder}
        value={query}
      />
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
    </>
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
