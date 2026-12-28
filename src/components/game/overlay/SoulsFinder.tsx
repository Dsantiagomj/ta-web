'use client'

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

import type { SoulsBy } from '@/lib/checklists/souls-nav'
import { soulMatches, soulQuery } from '@/lib/checklists/souls-search'
import { typeMatches } from '@/lib/checklists/souls-nav'
import { soulsStrings as o } from '@/lib/checklists/strings'
import { fold } from '@/lib/text/fold'

import type { OverlaySoul, SoulsPage } from './read-souls'
import { soulsWindowStrings as w } from './souls-strings'
import { CloseIcon, SearchIcon } from './window-parts'

// La lupa de la ventana del Ocre (DESIGN.md, Game overlay, Ocre): busca en las almas que la ventana
// ya leyó de la página, como el buscador de la página (souls-search.ts), y lleva a la elegida.

/** Lo que tarda en irse el panel: `--duration-exit`. */
const LEAVE_MS = 150
/** Las que se enseñan; con más, «sigue escribiendo». */
const SHOWN = 20

/** El nombre con la primera palabra buscada que aparece en él, resaltada. */
function Name({ name, query }: { name: string; query: string }) {
  const folded = fold(name)
  for (const word of fold(query).split(/\s+/).filter(Boolean)) {
    const at = folded.indexOf(word)
    if (at < 0) continue
    return (
      <>
        {name.slice(0, at)}
        <mark>{name.slice(at, at + word.length)}</mark>
        {name.slice(at + word.length)}
      </>
    )
  }
  return name
}

function SoulsFinder({
  page,
  by,
  leaving,
  onClose,
  onPick,
}: {
  page: SoulsPage
  by: SoulsBy
  leaving: boolean
  onClose: () => void
  onPick: (soul: OverlaySoul) => void
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  // El foco entra al campo al abrir.
  useEffect(() => input.current?.focus(), [])

  const parsed = soulQuery(query)
  const found =
    parsed === null
      ? []
      : [...page.souls.values()].filter(
          (soul) => typeMatches(page.type, soul.type) && soulMatches(parsed, soul),
        )
  const shown = found.slice(0, SHOWN)
  const current = Math.min(active, Math.max(0, shown.length - 1))
  const stageLabels = new Map(page.stages.map((stage) => [stage.key, stage.label]))
  const status =
    parsed === null
      ? null
      : found.length === 0
        ? w.none(query.trim())
        : found.length > SHOWN
          ? w.many
          : null
  const optionId = (index: number) => `${id}-o${index}`

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    // Otra ventana, otro HTMLElement: instanceof no sirve aquí.
    if (!(event.target as Element).matches?.('input')) return
    if (shown.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const delta = event.key === 'ArrowDown' ? 1 : -1
      setActive((current + delta + shown.length) % shown.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      onPick(shown[current]!)
    }
  }

  return (
    <section
      className="ovset ovs"
      role="dialog"
      aria-label={w.search}
      data-leaving={leaving ? '' : undefined}
      inert={leaving}
      onKeyDown={onKeyDown}
    >
      <header className="ovset__top ovs__top">
        <label className="ovs__field">
          <SearchIcon />
          <span className="sr-only">{w.search}</span>
          <input
            ref={input}
            type="search"
            enterKeyHint="go"
            autoComplete="off"
            spellCheck={false}
            placeholder={w.placeholder}
            role="combobox"
            aria-expanded={shown.length > 0}
            aria-controls={`${id}-l`}
            aria-activedescendant={shown.length > 0 ? optionId(current) : undefined}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
          />
        </label>
        <button type="button" className="ov__tool" aria-label={w.searchClose} onClick={onClose}>
          <CloseIcon />
        </button>
      </header>
      <div className="ovset__body ovs__body">
        {parsed === null && <p className="ovset__hint ovs__hint">{w.hint}</p>}
        {shown.length > 0 && (
          <ul className="ovs__list" role="listbox" id={`${id}-l`} aria-label={w.results}>
            {shown.map((soul, index) => {
              const where = by === 'region' ? soul.region : (stageLabels.get(soul.stage) ?? '')
              return (
                <li
                  key={soul.id}
                  id={optionId(index)}
                  className="ovo-hit"
                  role="option"
                  aria-selected={index === current}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => onPick(soul)}
                >
                  {soul.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- la imagen que la página ya cargó
                    <img src={soul.image} alt="" loading="lazy" />
                  ) : (
                    <span className="ovo-noimg" aria-hidden="true" />
                  )}
                  <span className="ovo-hit__n">
                    <span className="ovs__name">
                      <Name name={soul.name} query={query} />
                    </span>
                    {soul.owned && (
                      <span className="ovo-hit__own">
                        <span aria-hidden="true"> ✓</span>
                        <span className="sr-only">, {w.owned}</span>
                      </span>
                    )}
                  </span>
                  <SoulMeta soul={soul} lead={where} className="ovs__meta" />
                </li>
              )
            })}
          </ul>
        )}
        {status && (
          <p className="ovs__status" role="status">
            {status}
          </p>
        )}
      </div>
    </section>
  )
}

/**
 * La lupa de la cabecera y su panel, como useSearchPanel en las otras ventanas. Escape o cerrar lo
 * pliegan con su salida y el foco vuelve a la lupa; elegir un alma lo quita al momento, porque el
 * foco va a esa alma.
 */
export function useSoulsFinder(page: SoulsPage, by: SoulsBy, onPick: (soul: OverlaySoul) => void) {
  const [state, setState] = useState<'closed' | 'open' | 'leaving'>('closed')
  const magnifier = useRef<HTMLButtonElement>(null)
  const isOpen = state === 'open'
  const close = useCallback(() => setState((now) => (now === 'open' ? 'leaving' : now)), [])
  // La salida animada, y el foco de vuelta a la lupa.
  useEffect(() => {
    if (state !== 'leaving') return
    magnifier.current?.focus()
    const timer = setTimeout(() => setState('closed'), LEAVE_MS)
    return () => clearTimeout(timer)
  }, [state])
  return {
    isOpen,
    button: (
      <button
        type="button"
        className="ov__tool"
        aria-label={w.search}
        title={w.search}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        ref={magnifier}
        onClick={() => setState('open')}
      >
        <SearchIcon />
      </button>
    ),
    panel: state !== 'closed' && (
      <SoulsFinder
        page={page}
        by={by}
        leaving={!isOpen}
        onClose={close}
        onPick={(soul) => {
          setState('closed')
          onPick(soul)
        }}
      />
    ),
  }
}

// «zona · Nv. N» de la página, con la zona cortada con «…» y el nivel siempre a la vista: en una
// ventana estrecha es lo que más se mira. `lead` va delante (la etapa o la región del resultado).
export function SoulMeta({
  soul,
  lead,
  className,
}: {
  soul: OverlaySoul
  lead?: string
  className: string
}) {
  const full = [lead, soul.meta].filter(Boolean).join(' · ')
  const level = soul.level === null ? '' : o.level(soul.level)
  if (!level || !full.endsWith(level))
    return (
      <span className={className} title={full}>
        {full}
      </span>
    )
  const place = full.slice(0, -level.length)
  const zone = place.replace(/[\s\u00b7]+$/u, '')
  return (
    <span className={className} title={full}>
      <span className="ovo-zone">{zone}</span>
      <span className="ovo-lvl">{place.slice(zone.length) + level}</span>
    </span>
  )
}
