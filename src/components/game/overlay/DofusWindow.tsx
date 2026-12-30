'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { useDetour } from './detour'
import { dofusOverlayStrings as d } from './dofus-strings'
import { useMinimize } from './minimize'
import type { OverlayKind } from './open-window'
import { ADVANCE_MS, QuestDots, QuestGuide } from './quest-parts'
import { nextQuest, readDofus, startQuest, type PathQuest } from './read-dofus'
import { useSearchPanel } from './SearchPanel'
import { useOverlaySettings } from './settings'
import { checklistOverlayStrings as c, overlayStrings as s } from './strings'
import {
  Chevron,
  useArrowKeys,
  useSettingsPanel,
  useWindowTools,
  WindowLayers,
  type OnBig,
} from './window-parts'

/** El camino y la misión de la ventana, y lo que hace con la página: la relee y pulsa sus marcas. */
function usePath(title: string, say: (text: string) => void, stay: boolean) {
  const [path, setPath] = useState(() => readDofus(document))
  const [at, setAt] = useState(() => startQuest(path.quests))
  // La misión de ahora, para el paso a la siguiente que llega tarde (ADVANCE_MS).
  const atRef = useRef(at)
  const go = (to: number) => {
    if (!path.quests[to]) return
    atRef.current = to
    setAt(to)
  }

  // Lo hecho lo pinta en la página la isla de Premium (path-progress.ts): también al cambiar de personaje.
  useEffect(() => {
    const root = document.querySelector('.dpath')
    if (!root) return
    const watch = new MutationObserver(() => setPath(readDofus(document)))
    watch.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-done'] })
    return () => watch.disconnect()
  }, [])

  // Dónde está la ventana, dicho en la página, bajo el nombre de su misión.
  const id = path.quests[at]?.id
  useEffect(() => {
    const name = id && document.getElementById(id)?.querySelector<HTMLElement>('.dquest__t')
    if (!name) return
    name.setAttribute('data-overlay-here', s.here)
    return () => name.removeAttribute('data-overlay-here')
  }, [id])

  /** A la siguiente sin hacer; con todas, se queda y lo dice. */
  function advance(from: number, { quests, stops }: typeof path) {
    const to = nextQuest(quests, from)
    if (to < 0) return say(d.allDone(title))
    go(to)
    const { stop } = quests[to]!
    if (stop !== quests[from]!.stop) say(d.nowStop(stops[stop]!))
  }

  /** El botón grande: marca o desmarca en la página, o sigue si la misión solo se lee. */
  function act() {
    const quest = path.quests[at]
    if (!quest) return
    if (!quest.marks) return advance(at, path)
    document.getElementById(quest.id)?.querySelector<HTMLElement>('.dquest__ck')?.click()
    const read = readDofus(document)
    setPath(read)
    // La página no la marcó: un personaje de solo lectura, o su isla todavía no llegó.
    if (read.quests[at]?.done === quest.done) return say(s.notMarked)
    if (quest.done) return
    if (stay) {
      if (nextQuest(read.quests, at) < 0) say(d.allDone(title))
      return
    }
    setTimeout(() => {
      if (atRef.current === at) advance(at, read)
    }, ADVANCE_MS)
  }

  return { ...path, at, go, act }
}

/** La misión en la ventana: su sitio en el logro y sus guías de Torrente Arcano, una tras otra. */
function QuestCard({
  quest,
  place,
  back,
  onBig,
}: {
  quest: PathQuest
  /** «Misión 2 de 5» de su logro, si hay más de uno. */
  place: string | null
  back: boolean
  onBig: OnBig
}) {
  // La dirección de la entrada se fija al montar: otro render no repite la animación.
  const [fromBack] = useState(back)
  const { name, facts, guides, done } = quest
  const [only] = guides.length === 1 ? guides : []
  const parts = [place, facts].filter(Boolean).join(' · ')
  return (
    <section
      className="ovm"
      data-back={fromBack ? '' : undefined}
      data-done={done ? '' : undefined}
    >
      <p className="ovm__k">
        {parts}
        {done && (
          <>
            {parts && ' · '}
            <b>{c.isDone}</b>
          </>
        )}
      </p>
      <h2 className="ovm__t">{only ? <a href={only.href}>{name}</a> : name}</h2>
      {guides.length > 0 ? (
        guides.map((guide) => (
          <QuestGuide
            key={guide.href}
            href={guide.href}
            name={only ? undefined : guide.name}
            onBig={onBig}
            withStart
          />
        ))
      ) : (
        <QuestGuide href={null} onBig={onBig} />
      )}
    </section>
  )
}

/** Lo que pide el Dofus entero, plegado: cada objeto copia su nombre. */
const Needs = ({ rows }: { rows: string[] }) => (
  <details className="fold ov__needs ovm__stepneeds ovm__dofusneeds">
    <summary className="fold__s">
      <Chevron dir="down" className="fold__c" />
      <span>{d.needs}</span>
    </summary>
    <ul role="list">
      {rows.map((row, index) => (
        <li key={index}>
          <div className="copyhost" dangerouslySetInnerHTML={{ __html: row }} />
        </li>
      ))}
    </ul>
  </details>
)

/**
 * El camino de un Dofus dentro de la ventana, misión a misión: el logro, los puntos de sus misiones y
 * una misión con su guía. «Hecha» la marca en la página, para quien juega o para todo el equipo,
 * y pasa a la siguiente sin hacer, también del logro que sigue. Las flechas del teclado cambian de
 * misión. La página se queda en la guía: salir de ella cierra la ventana.
 */
export function DofusWindow({
  win,
  kind,
  title,
  onPlace,
}: {
  win: Window
  kind: OverlayKind
  title: string
  /** Por dónde va la ventana, para el botón de la página. */
  onPlace: (text: string) => void
}) {
  const tools = useWindowTools(win, title)
  const { after } = useOverlaySettings()
  const { quests, stops, needs, at, go, act } = usePath(title, tools.say, after === 'stay')
  const settings = useSettingsPanel(win, true)
  const detour = useDetour(win, kind, { hint: d.searchHint, returnTo: d.returnTo })
  const finder = useSearchPanel(win, detour.search)
  const minimize = useMinimize(win)
  const covered = settings.isOpen || finder.isOpen || Boolean(detour.layer)
  useArrowKeys(win, covered, (delta) => go(at + delta))
  // Hacia dónde se movió, para la entrada de la misión: se compara con la anterior al cambiar.
  const [shown, setShown] = useState(at)
  const [back, setBack] = useState(false)
  if (at !== shown) {
    setShown(at)
    setBack(at < shown)
  }

  // Otra misión empieza arriba de su scroll, y el botón de la página dice cuál es.
  const bodyRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: 0 })
    onPlace(d.openAt(at + 1, quests.length))
  }, [at, quests.length, onPlace])

  const quest = quests[at]
  if (!quest) return null
  const first = quests.findIndex(({ stop }) => stop === quest.stop)
  const own = quests.filter(({ stop }) => stop === quest.stop)
  const marked = quests.filter(({ marks }) => marks)
  const several = stops.length > 1
  const share = marked.length ? marked.filter(({ done }) => done).length / marked.length : 0
  const undo = quest.marks && quest.done

  return (
    <div
      className="ov ovm-doc"
      data-size={tools.size}
      data-min={minimize.isMin ? '' : undefined}
      onClick={tools.onClick}
    >
      <header className="ov__top" inert={covered}>
        <div className="ov__head">
          <p className="ov__title" title={title}>
            {title}
          </p>
          <p className="ov__where">{d.where(at + 1, quests.length)}</p>
        </div>
        <div className="ov__tools">
          {!minimize.isMin && finder.button}
          {!minimize.isMin && settings.button}
          {minimize.button}
        </div>
        <div className="ov__bar" aria-hidden="true">
          <i style={{ '--p': share } as CSSProperties} />
        </div>
      </header>
      <div className="ov__steps" ref={bodyRef} inert={covered}>
        {needs.length > 0 && <Needs rows={needs} />}
        {several && <p className="ovm__goal">{stops[quest.stop]}</p>}
        {own.length > 1 && (
          <QuestDots
            label={d.dots}
            quests={own}
            current={at - first}
            onGo={(index) => go(first + index)}
          />
        )}
        <QuestCard
          key={quest.id}
          quest={quest}
          place={several ? c.quest(at - first + 1, own.length) : null}
          back={back}
          onBig={tools.showBig}
        />
      </div>
      <footer className="ov__nav ovm__nav" inert={covered}>
        {kind === 'popup' && <p className="ov__warn">{s.notOnTop}</p>}
        <button
          type="button"
          className="ov__prev ovm__sq"
          title={s.keys}
          aria-label={c.prevQuest}
          disabled={at === 0}
          onClick={() => go(at - 1)}
        >
          <Chevron dir="prev" />
        </button>
        <button
          type="button"
          className="ov__next ovm__main"
          data-done={undo ? '' : undefined}
          aria-pressed={quest.marks ? quest.done : undefined}
          onClick={act}
        >
          {!quest.marks ? c.nextQuest : undo ? c.undo : c.markDone}
        </button>
        <button
          type="button"
          className="ov__prev ovm__sq"
          title={s.keys}
          aria-label={c.nextQuestLabel}
          disabled={at === quests.length - 1}
          onClick={() => go(at + 1)}
        >
          <Chevron dir="next" />
        </button>
      </footer>
      {settings.panel}
      {finder.panel}
      {detour.layer && <div className="ovd">{detour.layer}</div>}
      <WindowLayers big={tools.big} onCloseBig={tools.closeBig} />
    </div>
  )
}
