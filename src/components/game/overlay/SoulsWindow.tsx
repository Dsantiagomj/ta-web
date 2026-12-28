'use client'

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'

import { counterStrings as k } from '@/components/checklist/counter-strings'
import { pickKey, type SoulsBy, type SoulsType } from '@/lib/checklists/souls-nav'
import { soulsStrings as o } from '@/lib/checklists/strings'

import { useMinimize } from './minimize'
import type { OverlayKind } from './open-window'
import {
  complete,
  placesOf,
  readSouls,
  soulsIn,
  type OverlaySoul,
  type SoulsPage,
} from './read-souls'
import { SoulMeta, useSoulsFinder } from './SoulsFinder'
import { soulsWindowStrings as w } from './souls-strings'
import { overlayStrings as s } from './strings'
import {
  Chevron,
  useArrowKeys,
  useSettingsPanel,
  useWindowTools,
  WindowLayers,
} from './window-parts'

// La ventana del Ocre (ocre-encima-region S1; DESIGN.md, Game overlay, Ocre; prototipo encima-ocre,
// opción A «Lista»): las almas de una etapa o región en filas, ‹ › entre ellas, la lupa y los
// ajustes. Es un espejo de la página: lee lo que pinta su isla (read-souls.ts) y, para marcar,
// contar o cambiar la vista, el tipo u «Ocultar las que tengo», pulsa los controles de la página.
// Así el personaje, la sincronización y lo que se guarda funcionan como en la página.

/** Lo que se queda a la vista un alma recién marcada con «Ocultar las que tengo» (souls-ui.ts). */
const LINGER_MS = 650
/** Lo que tarda en irse después (checklist.css, sl-leave). */
const LEAVE_MS = 240
/** Lo que se queda resaltada el alma elegida en la lupa. */
const PIN_MS = 1600

/** La tarjeta de un alma en la página, en la vista por etapa, que siempre está. */
const pageRow = (id: number) =>
  document.querySelector<HTMLElement>(`[data-sl-view="stage"] .sl-soul[data-soul="${id}"]`)

/** La página y lo que cambia en ella: la isla marca, cuenta, cambia de vista o trae las regiones. */
function useSoulsPage() {
  const [page, setPage] = useState(() => readSouls(document))
  // El DOM de la página, que pinta su isla: se vuelve a leer con cada cambio.
  useEffect(() => {
    const watch = new MutationObserver(() => setPage(readSouls(document)))
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        'data-owned',
        'data-sl-shown',
        'data-sl-filter',
        'data-sl-at-stage',
        'data-sl-at-region',
        'disabled',
        'hidden',
      ],
    })
    return () => watch.disconnect()
  }, [])
  /** Lo que la página pintó al pulsar uno de sus controles, ya: el observador llega después. */
  const reread = () => {
    const now = readSouls(document)
    setPage(now)
    return now
  }
  return { page, reread }
}

/** Unos radios del panel de ajustes, como los de la ventana (SettingsPanel). */
function Choice<T extends string>({
  legend,
  value,
  options,
  onPick,
}: {
  legend: string
  value: T
  options: Record<T, string>
  onPick: (value: T) => void
}) {
  const id = useId()
  return (
    <fieldset className="ovset__g">
      <legend>{legend}</legend>
      <div className="ovset__seg">
        {(Object.entries(options) as [T, string][]).map(([option, label]) => (
          <label key={option}>
            <input
              type="radio"
              name={id}
              checked={value === option}
              onChange={() => onPick(option)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Counter({
  soul,
  onStep,
}: {
  soul: OverlaySoul
  onStep: (id: number, delta: 1 | -1) => void
}) {
  return (
    <span className="ovo-cnt" role="group" aria-label={k.group(soul.name)}>
      <button
        type="button"
        aria-label={k.less(soul.name)}
        data-step="-1"
        onClick={() => onStep(soul.id, -1)}
      >
        −
      </button>
      <output aria-live="polite">{soul.count}</output>
      <button
        type="button"
        aria-label={k.more(soul.name)}
        data-step="1"
        onClick={() => onStep(soul.id, 1)}
      >
        +
      </button>
    </span>
  )
}

/**
 * La ventana del Ocre, una etapa o región a la vez. Abre en la que se ve en la página; ‹ › y las
 * flechas cambian la de la ventana, no la de la página.
 */
export function SoulsWindow({
  win,
  kind,
  title,
}: {
  win: Window
  kind: OverlayKind
  title: string
}) {
  const tools = useWindowTools(win, title)
  const { page, reread } = useSoulsPage()
  // La etapa y la región de la ventana; empiezan en las de la página.
  const [at, setAt] = useState<Record<SoulsBy, string | null>>(() => ({ ...page.at }))
  /** El alma elegida en la lupa: se ve aunque se oculte y se resalta un momento. */
  const [pin, setPin] = useState<number | null>(null)
  /** Recién marcadas con «Ocultar las que tengo»: se ven un momento y se van. */
  const [linger, setLinger] = useState<ReadonlySet<number>>(new Set())
  const [leaving, setLeaving] = useState<ReadonlySet<number>>(new Set())
  const [just, setJust] = useState<number | null>(null)
  /** Lo que tiene que llevarse el foco tras el próximo pintado, y si se pone a la vista. */
  const focusNext = useRef<{ selector: string; center: boolean } | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const later = (ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      run()
    }, ms)
    timers.current.add(timer)
  }
  // Los relojes de la ventana: se paran al cerrarla.
  useEffect(() => {
    const running = timers.current
    return () => {
      for (const timer of running) clearTimeout(timer)
    }
  }, [])

  const by: SoulsBy = page.by === 'region' && page.regions ? 'region' : 'stage'
  const places = placesOf(page, by)
  const keys = places.map((place) => place.key)
  const key = pickKey(keys, at[by])
  const index = key === null ? -1 : keys.indexOf(key)
  const place = places[index]

  // El foco tras marcar o buscar, en lo que pintó React: el DOM de la ventana.
  useEffect(() => {
    const next = focusNext.current
    if (!next) return
    focusNext.current = null
    const node = win.document.querySelector<HTMLElement>(next.selector)
    node?.focus({ preventScroll: true })
    if (next.center) node?.closest('.ovo-row')?.scrollIntoView?.({ block: 'center' })
  })

  const reduce = () => win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const rowSelector = (id: number) => `.ovo-row[data-soul="${id}"]`
  const focusOf = (soul: OverlaySoul | undefined) =>
    soul?.owned && soul.count !== null
      ? `${rowSelector(soul.id)} [data-step="1"]`
      : `${rowSelector(soul?.id ?? 0)} .ovo-chk`

  function move(delta: 1 | -1) {
    const target = keys[index + delta]
    if (target === undefined) return
    setAt((before) => ({ ...before, [by]: target }))
    setPin(null)
    listRef.current?.scrollTo?.({ top: 0 })
  }

  /** Lo que se acaba de completar con esta alma: su etapa o región, o todas. */
  function cheer(before: SoulsPage, now: SoulsPage, soul: OverlaySoul) {
    const all = (one: SoulsPage) => [...one.souls.values()].every((each) => each.owned)
    if (!all(before) && all(now)) return tools.say(o.allComplete)
    const where = by === 'region' ? soul.region : soul.stage
    if (complete(before, by, where) || !complete(now, by, where)) return
    tools.say(by === 'region' ? w.regionComplete(where) : o.stageComplete(where))
  }

  /** Con «Ocultar las que tengo», la recién marcada se ve un momento y después se va. */
  function stay(id: number) {
    const drop = (set: ReadonlySet<number>) => new Set([...set].filter((one) => one !== id))
    setLinger((before) => new Set(before).add(id))
    later(reduce() ? 0 : LINGER_MS, () => {
      setLeaving((before) => new Set(before).add(id))
      later(reduce() ? 0 : LEAVE_MS, () => {
        setLinger(drop)
        setLeaving(drop)
      })
    })
  }

  /** La casilla: pulsa la de la página y mira si cambió. */
  function tick(id: number) {
    const box = pageRow(id)?.querySelector<HTMLInputElement>('[data-sl-own]')
    const soul = page.souls.get(id)
    if (!box || box.disabled || !soul) return
    box.click()
    const now = reread()
    const after = now.souls.get(id)
    // La página no lo guardó: un personaje de solo ver.
    if (!after || after.owned === soul.owned) return tools.say(w.notMarked)
    focusNext.current = { selector: focusOf(after), center: false }
    if (!after.owned) return setJust(null)
    setJust(id)
    if (now.hide) stay(id)
    cheer(page, now, after)
  }

  /** «−» y «+»: los de la página; «−» con una desmarca. */
  function count(id: number, delta: 1 | -1) {
    const button = pageRow(id)?.querySelector<HTMLElement>(`[data-sl-step="${delta}"]`)
    if (!button || button.getAttribute('aria-disabled') === 'true') return
    const soul = page.souls.get(id)
    button.click()
    const after = reread().souls.get(id)
    if (after?.owned === soul?.owned && after?.count === soul?.count) {
      return tools.say(w.notMarked)
    }
    if (!after?.owned) focusNext.current = { selector: focusOf(after), center: false }
  }

  /** Los ajustes del Ocre: pulsan los de la página, que guarda y pinta. */
  function setBy(next: SoulsBy) {
    document.querySelector<HTMLElement>(`[data-sl-by="${next}"]`)?.click()
    reread()
  }
  function setType(next: SoulsType) {
    document.querySelector<HTMLElement>(`[data-sl-type="${next}"]`)?.click()
    reread()
  }
  function toggleHide() {
    document.querySelector<HTMLElement>('[data-sl-hide]')?.click()
    reread()
  }

  /** El alma elegida en la lupa: su etapa o región, a la vista, resaltada y con el foco. */
  function go(soul: OverlaySoul) {
    const where = by === 'region' ? soul.region : soul.stage
    setAt((before) => ({ ...before, [by]: where }))
    setPin(soul.id)
    focusNext.current = { selector: focusOf(soul), center: true }
    later(PIN_MS, () => setPin((now) => (now === soul.id ? null : now)))
  }

  const settings = useSettingsPanel(
    win,
    false,
    <>
      <Choice
        legend={w.view}
        value={by}
        options={{ stage: o.byStage, region: o.byRegion }}
        onPick={setBy}
      />
      <Choice legend={w.souls} value={page.type} options={o.types} onPick={setType} />
      <label className="ovo-tog">
        <input type="checkbox" checked={page.hide} onChange={toggleHide} />
        {o.hideDone}
      </label>
      <p className="ovset__hint">{w.sameAsPage}</p>
    </>,
  )
  const finder = useSoulsFinder(page, by, go)
  const minimize = useMinimize(win)
  const covered = settings.isOpen || finder.isOpen
  useArrowKeys(win, covered, move)

  const all = place ? soulsIn(place) : []
  const owned = all.filter((id) => page.souls.get(id)?.owned).length
  const seen = (soul: OverlaySoul | undefined): soul is OverlaySoul =>
    Boolean(soul) && (!page.hide || !soul!.owned || soul!.id === pin || linger.has(soul!.id))
  const groups = (place?.groups ?? [])
    .map((group) => ({
      ...group,
      all: group.souls.map((id) => page.souls.get(id)),
      shown: group.souls.map((id) => page.souls.get(id)).filter(seen),
    }))
    .filter((group) => group.shown.length > 0)

  return (
    <div
      className="ov ovo-doc"
      data-size={tools.size}
      data-min={minimize.isMin ? '' : undefined}
      onClick={tools.onClick}
    >
      <header className="ov__top" inert={covered}>
        <div className="ov__head">
          <p className="ov__title" title={place?.label ?? title}>
            {place?.label ?? title}
          </p>
          <p className="ov__where ovo-count">
            <b>{owned}</b> {o.of} {all.length} {o.unit}
          </p>
        </div>
        <div className="ov__tools">
          {!minimize.isMin && finder.button}
          {!minimize.isMin && settings.button}
          {minimize.button}
        </div>
        <div className="ov__bar" aria-hidden="true">
          <i style={{ '--p': all.length ? owned / all.length : 0 } as CSSProperties} />
        </div>
      </header>
      <div className="ovo-list" ref={listRef} inert={covered}>
        {groups.map((group, n) => (
          <section key={`${group.label}:${n}`} className="ovo-sec">
            {group.label && (
              <h3 className="ovo-group">
                <span>{group.label}</span>
                <span>
                  {o.groupCount(group.all.filter((soul) => soul?.owned).length, group.all.length)}
                </span>
              </h3>
            )}
            <ul className="ovo-rows" role="list">
              {group.shown.map((soul) => (
                <li
                  key={soul.id}
                  className="ovo-row"
                  data-soul={soul.id}
                  data-owned={soul.owned ? '' : undefined}
                  data-flash={pin === soul.id ? '' : undefined}
                  data-leave={leaving.has(soul.id) ? '' : undefined}
                >
                  {soul.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- la imagen que la página ya cargó
                    <img src={soul.image} alt="" loading="lazy" />
                  ) : (
                    <span className="ovo-noimg" aria-hidden="true" />
                  )}
                  <span className="ovo-txt">
                    <button
                      type="button"
                      className="ovo-name"
                      data-copy={soul.name}
                      title={o.copy(soul.name)}
                    >
                      {soul.name}
                    </button>
                    {by === 'region' ? (
                      <span className="ovo-meta">{soul.level !== null && o.level(soul.level)}</span>
                    ) : (
                      <SoulMeta soul={soul} className="ovo-meta" />
                    )}
                  </span>
                  {soul.owned && soul.count !== null ? (
                    <Counter soul={soul} onStep={count} />
                  ) : (
                    <button
                      type="button"
                      className="ovo-chk"
                      role="checkbox"
                      aria-checked={soul.owned}
                      aria-label={w.have(soul.name)}
                      data-just={just === soul.id ? '' : undefined}
                      disabled={!page.ready}
                      onClick={() => tick(soul.id)}
                    />
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {place && groups.length === 0 && page.hide && (
          <p className="ovo-empty">{by === 'stage' ? o.stageOwned(place.key) : o.regionOwned}</p>
        )}
      </div>
      <footer className="ov__nav ovo-nav" inert={covered}>
        {kind === 'popup' && <p className="ov__warn">{s.notOnTop}</p>}
        <button
          type="button"
          className="ov__prev"
          title={s.keys}
          aria-label={w.prev(by)}
          disabled={index <= 0}
          onClick={() => move(-1)}
        >
          <Chevron dir="prev" />
        </button>
        <p>
          <small>{w.where(by, index + 1, places.length)}</small>
        </p>
        <button
          type="button"
          className="ov__prev"
          title={s.keys}
          aria-label={w.next(by)}
          disabled={index < 0 || index >= places.length - 1}
          onClick={() => move(1)}
        >
          <Chevron dir="next" />
        </button>
      </footer>
      {settings.panel}
      {finder.panel}
      <WindowLayers big={tools.big} onCloseBig={tools.closeBig} />
    </div>
  )
}
