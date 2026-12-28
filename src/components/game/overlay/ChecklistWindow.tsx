'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import { readCharacters } from '@/lib/checklists/progress/character'

import { useMinimize } from './minimize'
import type { OverlayKind } from './open-window'
import {
  nextInStep,
  nextStep,
  readChecklist,
  readPct,
  readStepHtml,
  reloadAt,
  requestStep,
  settle,
  startAt,
  type ChecklistNeed,
  type ChecklistQuest,
  type ChecklistStep,
  type OverlayPosition,
} from './read-checklist'
import { guideUrl, trailOf, useGuideStack, type OpenedGuide } from './guide-stack'
import { OverlayWindow } from './OverlayWindow'
import { loadQuestGuide, savedStep, saveStep, type OverlayGuide } from './read-guide'
import { useSearchPanel } from './SearchPanel'
import { overlaySearchStrings as f } from './search-strings'
import { useOverlaySettings } from './settings'
import { checklistOverlayStrings as c, overlayStrings as s } from './strings'
import {
  Chevron,
  StepText,
  useArrowKeys,
  useSettingsPanel,
  useWindowTools,
  WindowLayers,
  type OnBig,
} from './window-parts'

/** Lo que tarda en pasar a la siguiente después de «Hecha»: se ve el ✓ antes de cambiar. */
const ADVANCE_MS = 350

type GuideLoad = OverlayGuide | 'loading' | 'error'

/** El ✓ de una misión en la página: la ventana marca con él, como si se pulsara allí. */
const pageHit = (n: number, id: string) =>
  document.querySelector<HTMLButtonElement>(
    `.ck-q[data-q-step="${n}"][data-q="${id}"] [data-q-hit]`,
  )

/** El paso elegido en la página, para abrir la ventana en él. */
function openStep() {
  const row = document.querySelector<HTMLElement>('.ck-row[aria-current="true"]')
  return row ? Number(row.dataset.n) : null
}

/** El índice de la misión; en un paso que no llegó, el primero. */
const questIndex = (at: OverlayPosition) => (typeof at.quest === 'number' ? at.quest : 0)

const questAt = (step: ChecklistStep | undefined, at: OverlayPosition) =>
  step?.quests[questIndex(at)]

/** El personaje con el que se juega ahora; vacío sin personajes. */
const playing = () => readCharacters(safeStorage)?.active ?? ''

const detourIO = {
  load: (slug: string) => loadQuestGuide(guideUrl(slug)),
  saved: (slug: string, total: number) => savedStep(localStore, slug, playing(), total),
  save: (slug: string, step: number) => saveStep(localStore, slug, playing(), step),
}

/**
 * Las guías buscadas encima de la checklist (encima-buscar): la ventana de una guía, con
 * «Volver a la checklist» arriba. La checklist se queda debajo, en su paso y su misión; «Anterior»
 * en el primer paso de la primera también vuelve a ella.
 */
function useDetour(win: Window, kind: OverlayKind) {
  const stack = useGuideStack(detourIO)
  const { place, shown, step } = stack
  const close = () => stack.reset(null)
  const onOpen = (guide: OpenedGuide) =>
    stack.open(guide, { failed: s.openFailed, noSteps: s.noSteps })
  const search = {
    current: shown?.slug ?? '',
    trail: trailOf(place),
    hint: f.checklistHint,
    onOpen,
  }
  const layer = shown && (
    <OverlayWindow
      win={win}
      kind={kind}
      key={shown.slug}
      title={shown.title}
      guide={shown.guide}
      step={step}
      own={false}
      first={false}
      onGo={(to) => (to < 0 && !stack.back() ? close() : stack.go(to))}
      onNext={() => {
        const next = shown.guide.next
        if (!next) return Promise.resolve(s.nextFailed)
        return stack.open(next, { failed: s.nextFailed, noSteps: s.nextNoSteps })
      }}
      search={search}
      returnTo={{ label: f.returnTo, onReturn: close }}
    />
  )
  return { search, layer }
}

/**
 * La checklist y la posición de la ventana, y lo que hace con la página: la vuelve a leer cada
 * vez que la isla la pinta, marca en ella dónde está la ventana y pulsa sus botones.
 */
function useChecklist(say: (text: string) => void, stay: boolean) {
  const [steps, setSteps] = useState(() => readChecklist(document))
  const [at, setAt] = useState<OverlayPosition>(() => startAt(steps, openStep()))
  const [pct, setPct] = useState(() => readPct(document))
  // La posición de ahora, para el paso a la siguiente que llega tarde (ADVANCE_MS): la escribe
  // `place`, en los manejadores, junto con el estado.
  const atRef = useRef(at)
  const place = (next: OverlayPosition) => {
    atRef.current = next
    setAt(next)
  }

  // Lo que la isla pinta (misiones hechas, candados, el porcentaje) y los pasos que llegan van a
  // la ventana.
  useEffect(() => {
    const reread = () => {
      const read = readChecklist(document)
      setSteps(read)
      setPct(readPct(document))
      const settled = settle(read, atRef.current)
      if (settled === atRef.current) return
      atRef.current = settled
      setAt(settled)
    }
    const watch = new MutationObserver(reread)
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        'data-state',
        'data-done',
        'data-ck-load',
        'aria-pressed',
        'disabled',
        'data-owned',
        'hidden',
        'aria-valuenow',
      ],
    })
    return () => watch.disconnect()
  }, [])

  // Pide a la isla de la página el paso que se ve y, cuando ya está, el siguiente.
  const here = steps[at.step]
  const wanted = here?.load === 'ready' ? steps[at.step + 1]?.n : here?.n
  // También al llegar a él: si falló cuando se pidió por adelantado, se vuelve a pedir.
  useEffect(() => {
    if (wanted) requestStep(document, wanted)
  }, [wanted, at.step])

  // Dónde está la ventana, marcado en la página: el paso en la lista y la misión en su paso.
  useEffect(() => {
    const step = steps[at.step]
    const quest = questAt(step, at)
    const rows = document.querySelectorAll<HTMLElement>('.ck-row[data-n], .ck-q[data-q]')
    for (const row of rows) {
      const here = row.matches('.ck-row')
        ? Number(row.dataset.n) === step?.n
        : Number(row.dataset.qStep) === step?.n && row.dataset.q === quest?.id
      if (here) row.dataset.overlayHere = s.here
      else delete row.dataset.overlayHere
    }
    return () => {
      for (const row of rows) delete row.dataset.overlayHere
    }
  }, [steps, at])

  function go(next: OverlayPosition) {
    if (!steps[next.step]) return
    place(settle(steps, next))
  }

  /** A la misión de al lado; de la última de un paso, a la primera del siguiente. */
  function move(delta: 1 | -1) {
    const count = Math.max(1, steps[at.step]?.quests.length ?? 1)
    const quest = questIndex(at) + delta
    if (quest >= 0 && quest < count) return go({ step: at.step, quest })
    const step = at.step + delta
    if (!steps[step]) return
    go({ step, quest: delta < 0 ? 'last' : 0 })
  }

  /** Completa el paso en la página, si el motor no lo hizo ya, y sigue al próximo pendiente. */
  function finishStep(from: OverlayPosition) {
    let read = readChecklist(document)
    const n = read[from.step]?.n
    if (n === undefined) return
    if (!read[from.step]!.done) {
      document.querySelector<HTMLButtonElement>(`[data-complete="${n}"]`)?.click()
      read = readChecklist(document)
    }
    setSteps(read)
    if (!read[from.step]!.done) return say(c.notMarked)
    // Quedarse: el paso se completa igual, pero la ventana no se mueve.
    if (stay && read[from.step]!.quests.length > 0) return say(c.stepDoneStay(n))
    const next = nextStep(read, from.step)
    if (next < 0) return say(c.allDone)
    say(c.stepDone(n, read[next]!.n))
    place(settle(read, { step: next, quest: 'pending' }))
  }

  /** A la siguiente pendiente del paso o, si ya no queda ninguna por marcar, al próximo paso. */
  function advance(from: OverlayPosition) {
    const read = readChecklist(document)
    const step = read[from.step]
    if (!step) return
    const quest = nextInStep(step, questIndex(from))
    if (quest < 0) return finishStep(from)
    setSteps(read)
    place({ step: from.step, quest })
  }

  /** El botón grande: marca o desmarca, sigue sin marcar, o completa el paso sin misiones. */
  function act() {
    const step = steps[at.step]
    if (step?.load !== 'ready') return
    const quest = questAt(step, at)
    if (!quest) return finishStep(at)
    if (quest.mark !== 'quest') return advance(at)
    const hit = pageHit(step.n, quest.id)
    if (!hit || hit.disabled) return
    const was = quest.state === 'done'
    hit.click()
    const read = readChecklist(document)
    setSteps(read)
    const now = questAt(read[at.step], at)
    // La página no la marcó: un personaje de solo lectura, o lo guardado no se pudo cambiar.
    if (!now || (now.state === 'done') === was) return say(c.notMarked)
    if (was) return
    const from = at
    if (stay) {
      if (nextInStep(read[from.step]!, questIndex(from)) < 0) finishStep(from)
      return
    }
    setTimeout(() => {
      if (atRef.current === from) advance(from)
    }, ADVANCE_MS)
  }

  /** Marca en la página un objeto de Necesitarás como conseguido, o lo quita. */
  function own(id: string) {
    document.querySelector<HTMLInputElement>(`[data-own="${CSS.escape(id)}"]`)?.click()
    setSteps(readChecklist(document))
  }

  return { steps, at, pct, go, move, act, own }
}

/** El paso que se ve todavía no está en la página: viene de camino, o no llegó. */
function StepWait({ step, win }: { step: ChecklistStep; win: Window }) {
  if (step.load === 'loading') {
    return (
      <p className="ovm__wait" role="status">
        {c.stepLoading}
      </p>
    )
  }
  const retry = () => {
    if (step.load !== 'stale') return requestStep(document, step.n)
    // La ventana es de esta página: al recargarla, una ventana aparte se quedaría sin vida.
    win.close()
    reloadAt(step.n)
  }
  return (
    <div className="ovm__wait" role="alert">
      <p>{c.stepFailed}</p>
      <button type="button" className="ov__prev ovm__retry" onClick={retry}>
        {c.retry}
      </button>
    </div>
  )
}

/** La guía de cada misión, pedida una vez mientras la ventana está abierta. */
function useQuestGuide(href: string | null): GuideLoad | null {
  const [guides, setGuides] = useState<Record<string, GuideLoad>>({})
  const asked = useRef(new Set<string>())
  // Sincroniza con la red: pide la página de la guía de la misión, una vez por ventana.
  useEffect(() => {
    if (!href || asked.current.has(href)) return
    asked.current.add(href)
    loadQuestGuide(href).then(
      (read) => setGuides((all) => ({ ...all, [href]: read })),
      () => setGuides((all) => ({ ...all, [href]: 'error' })),
    )
  }, [href])
  return href ? (guides[href] ?? 'loading') : null
}

function MainButton({
  step,
  quest,
  onAct,
}: {
  step: ChecklistStep
  quest: ChecklistQuest | undefined
  onAct: () => void
}) {
  const done = quest?.mark === 'quest' && quest.state === 'done'
  // El candado solo apaga lo que marcaría la misión: en las demás el botón pasa a la siguiente.
  const held = quest?.mark === 'quest' && quest.locked
  const label =
    step.load !== 'ready'
      ? c.markDone
      : !quest
        ? c.completeStep(step.n)
        : quest.mark === 'stop'
          ? c.reached
          : quest.mark === 'take'
            ? c.nextQuest
            : done
              ? c.undo
              : c.markDone
  return (
    <button
      type="button"
      className="ov__next ovm__main"
      data-done={done ? '' : undefined}
      aria-pressed={quest?.mark === 'quest' ? done : undefined}
      disabled={step.load !== 'ready' || (quest ? held : step.done)}
      onClick={onAct}
    >
      {label}
    </button>
  )
}

function QuestGuide({ quest, onBig }: { quest: ChecklistQuest; onBig: OnBig }) {
  const guide = useQuestGuide(quest.href)
  if (!quest.href) return <p className="ovm__wait">{c.noGuide}</p>
  return (
    <div className="ovm__guide">
      <p className="ovm__gk">
        {c.guide} · <a href={quest.href}>{c.openGuide}</a>
      </p>
      {guide === 'loading' ? (
        <p className="ovm__wait">{c.loading}</p>
      ) : guide === 'error' || !guide?.steps.length ? (
        <p className="ovm__wait">{c.guideFailed}</p>
      ) : (
        <>
          {guide.needs.length > 0 && (
            <div className="ovm__needs">
              <h3>{c.questNeeds}</h3>
              <ul role="list">
                {guide.needs.map((row, index) => (
                  <li key={index} className="copyhost" dangerouslySetInnerHTML={{ __html: row }} />
                ))}
              </ul>
            </div>
          )}
          <ol className="ovg" role="list">
            {guide.steps.map((one, index) => (
              <li key={index} className="ovg__step">
                <span className="ovg__n" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="ovg__body">
                  <StepText step={one} onBig={onBig} />
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}

/** Necesitarás del paso, plegado: los objetos de todas sus misiones y cuáles ya se tienen. */
function StepNeeds({ needs, onOwn }: { needs: ChecklistNeed[]; onOwn: (id: string) => void }) {
  return (
    <details className="fold ov__needs ovm__stepneeds">
      <summary className="fold__s">
        <Chevron dir="down" className="fold__c" />
        <span>{c.stepNeeds}</span>
        <small>{c.owned(needs.filter((need) => need.owned).length, needs.length)}</small>
      </summary>
      <ul role="list">
        {needs.map((need) => (
          <li key={need.id} data-owned={need.owned ? '' : undefined}>
            <input
              type="checkbox"
              className="checkbox"
              aria-label={need.label}
              checked={need.owned}
              disabled={need.locked}
              onChange={() => onOwn(need.id)}
            />
            <div className="copyhost" dangerouslySetInnerHTML={{ __html: need.html }} />
          </li>
        ))}
      </ul>
    </details>
  )
}

/** La misión en la ventana: dónde va, quién la da, hasta dónde llega aquí y su guía. */
function QuestCard({
  quest,
  index,
  total,
  back,
  onBig,
}: {
  quest: ChecklistQuest
  index: number
  total: number
  back: boolean
  onBig: OnBig
}) {
  // La dirección de la entrada se fija al montar: otro render no repite la animación.
  const [fromBack] = useState(back)
  const done = quest.state === 'done'
  return (
    <section
      className="ovm"
      data-back={fromBack ? '' : undefined}
      data-done={done ? '' : undefined}
    >
      <p className="ovm__k">
        {c.quest(index + 1, total)}
        {quest.level && ` · ${quest.level}`}
        {done && (
          <>
            {' · '}
            <b>{c.isDone}</b>
          </>
        )}
      </p>
      <h2 className="ovm__t">{quest.href ? <a href={quest.href}>{quest.name}</a> : quest.name}</h2>
      {quest.notes.length > 0 && <p className="ovm__notes">{quest.notes.join(' · ')}</p>}
      {(quest.npc || quest.start) && (
        <p className="ovm__by">
          {quest.npc && (
            <span>
              {c.givenBy} <b>{quest.npc}</b>
            </span>
          )}
          {/* Las coordenadas que pintó la isla de la página: copian su /travel. */}
          {quest.start && <span dangerouslySetInnerHTML={{ __html: quest.start }} />}
        </p>
      )}
      {quest.lock && <p className="ovm__lock">{quest.lock}</p>}
      {quest.lines.length > 0 && (
        <div className="ovm__stop">
          <p className="ovm__sk">{c.upTo}</p>
          {quest.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
      <QuestGuide quest={quest} onBig={onBig} />
    </section>
  )
}

/**
 * La checklist dentro de la ventana, misión a misión (checklist-encima, opción B): el paso
 * plegado, los puntos de sus misiones y una misión con su guía de Torrente Arcano. «Hecha» la
 * marca en la página y pasa a la siguiente pendiente; con la última, el paso se completa y
 * sigue el próximo. Las flechas del teclado cambian de misión.
 */
export function ChecklistWindow({
  win,
  kind,
  title,
}: {
  win: Window
  kind: OverlayKind
  title: string
}) {
  const tools = useWindowTools(win, title)
  const { after } = useOverlaySettings()
  const checklist = useChecklist(tools.say, after === 'stay')
  const settings = useSettingsPanel(win, true)
  const detour = useDetour(win, kind)
  const finder = useSearchPanel(win, detour.search)
  const minimize = useMinimize(win)
  const covered = settings.isOpen || finder.isOpen || Boolean(detour.layer)
  useArrowKeys(win, covered, checklist.move)
  const { steps, at, pct } = checklist
  // Hacia dónde se movió, para la entrada de la misión: se compara con la anterior al cambiar.
  const [shown, setShown] = useState(at)
  const [back, setBack] = useState(false)
  if (at !== shown) {
    setShown(at)
    // Al llegar el paso, su misión se fija: la dirección es la que traía.
    const arrived = at.step === shown.step && typeof shown.quest !== 'number'
    if (!arrived) {
      setBack(
        at.step < shown.step || (at.step === shown.step && questIndex(at) < questIndex(shown)),
      )
    }
  }
  const bodyRef = useRef<HTMLDivElement>(null)

  // Otra misión empieza arriba de su scroll.
  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: 0 })
  }, [at])

  const step = steps[at.step]
  // El texto del paso solo cambia con el paso: se lee al cambiar de paso, no con cada cambio.
  const stepN = step?.n
  const ready = step?.load === 'ready'
  const stepHtml = useMemo(
    () => (stepN && ready ? readStepHtml(document, stepN) : ''),
    [stepN, ready],
  )
  if (!step) return null
  const index = questIndex(at)
  const quest = step.quests[index]
  const first = at.step === 0 && index === 0
  const end = at.step === steps.length - 1 && index >= step.quests.length - 1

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
          <p className="ov__where">{c.where(step.n, steps.length)}</p>
        </div>
        <div className="ov__tools">
          {!minimize.isMin && finder.button}
          {!minimize.isMin && settings.button}
          {minimize.button}
        </div>
        <div className="ov__bar" aria-hidden="true">
          <i style={{ '--p': pct / 100 } as CSSProperties} />
        </div>
      </header>
      <div className="ov__steps" ref={bodyRef} inert={covered}>
        <details className="fold ovm__step">
          <summary className="fold__s">
            <Chevron dir="down" className="fold__c" />
            {/* Cortado con «…» en una línea: el nombre entero va en el title. */}
            <span title={`${c.stepN(step.n)} · ${step.label}`}>
              <b>{c.stepN(step.n)}</b> · {step.label}
            </span>
            {step.zone && <small>{step.zone}</small>}
          </summary>
          <div className="ovm__text" dangerouslySetInnerHTML={{ __html: stepHtml }} />
        </details>
        {step.needs.length > 0 && (
          <StepNeeds key={step.n} needs={step.needs} onOwn={checklist.own} />
        )}
        {!ready ? (
          <StepWait step={step} win={win} />
        ) : step.quests.length > 0 ? (
          <>
            <ol className="ovm__dots" role="list" aria-label={c.dots}>
              {step.quests.map((one, i) => (
                <li key={one.id}>
                  <button
                    type="button"
                    className="ovm__dot"
                    data-done={one.state === 'done' ? '' : undefined}
                    aria-current={i === index ? 'step' : undefined}
                    aria-label={c.dot(one.name, one.state === 'done')}
                    onClick={() => checklist.go({ step: at.step, quest: i })}
                  />
                </li>
              ))}
            </ol>
            {quest && (
              <QuestCard
                key={`${step.n}:${quest.id}`}
                quest={quest}
                index={index}
                total={step.quests.length}
                back={back}
                onBig={tools.showBig}
              />
            )}
          </>
        ) : (
          <p className="empty ovm__none">{c.noQuests}</p>
        )}
      </div>
      <footer className="ov__nav ovm__nav" inert={covered}>
        {kind === 'popup' && <p className="ov__warn">{s.notOnTop}</p>}
        <button
          type="button"
          className="ov__prev ovm__sq"
          title={s.keys}
          aria-label={c.prevQuest}
          disabled={first}
          onClick={() => checklist.move(-1)}
        >
          <Chevron dir="prev" />
        </button>
        <MainButton step={step} quest={quest} onAct={checklist.act} />
        <button
          type="button"
          className="ov__prev ovm__sq"
          title={s.keys}
          aria-label={c.nextQuestLabel}
          disabled={end}
          onClick={() => checklist.move(1)}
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
