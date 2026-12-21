'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

import type { OverlayKind } from './open-window'
import {
  firstPending,
  loadQuestGuide,
  nextInStep,
  nextStep,
  readChecklist,
  readPct,
  readStepHtml,
  startAt,
  type ChecklistQuest,
  type ChecklistStep,
  type OverlayPosition,
} from './read-checklist'
import type { OverlayStep } from './read-guide'
import { checklistOverlayStrings as c, overlayStrings as s } from './strings'
import { Chevron, StepText, useArrowKeys, useWindowTools, WindowLayers } from './window-parts'

/** Lo que tarda en pasar a la siguiente después de «Hecha»: se ve el ✓ antes de cambiar. */
const ADVANCE_MS = 350

type GuideLoad = OverlayStep[] | 'loading' | 'error'

/** El ✓ de una misión en la página: la ventana marca con él, como si se pulsara allí. */
const pageHit = (n: number, id: string) =>
  document.querySelector<HTMLButtonElement>(
    `.ck-q[data-q-step="${n}"][data-q="${id}"] [data-q-hit]`,
  )

/** El paso abierto en la página, para abrir la ventana en él. */
function openStep() {
  const open = document.querySelector<HTMLElement>('.ck-step[data-open]')
  return open ? Number(open.dataset.step) : null
}

/**
 * La checklist y la posición de la ventana, y lo que hace con la página: la vuelve a leer cada
 * vez que la isla la pinta, marca en ella dónde está la ventana y pulsa sus botones.
 */
function useChecklist(say: (text: string) => void) {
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

  // Lo que la isla pinta (misiones hechas, candados, el PNJ, el porcentaje) llega a la ventana.
  useEffect(() => {
    const reread = () => {
      setSteps(readChecklist(document))
      setPct(readPct(document))
    }
    const watch = new MutationObserver(reread)
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-state', 'aria-pressed', 'disabled', 'hidden', 'aria-valuenow'],
    })
    return () => watch.disconnect()
  }, [])

  // Dónde está la ventana, marcado en la página: el paso en la lista y la misión en su paso.
  useEffect(() => {
    const step = steps[at.step]
    const quest = step?.quests[at.quest]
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
    place(next)
  }

  /** A la misión de al lado; de la última de un paso, a la primera del siguiente. */
  function move(delta: 1 | -1) {
    const count = Math.max(1, steps[at.step]?.quests.length ?? 1)
    const quest = at.quest + delta
    if (quest >= 0 && quest < count) return go({ step: at.step, quest })
    const step = at.step + delta
    if (!steps[step]) return
    go({ step, quest: delta < 0 ? Math.max(0, steps[step].quests.length - 1) : 0 })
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
    const next = nextStep(read, from.step)
    if (next < 0) return say(c.allDone)
    say(c.stepDone(n, read[next]!.n))
    place({ step: next, quest: firstPending(read[next]!) })
  }

  /** A la siguiente pendiente del paso o, si ya no queda ninguna por marcar, al próximo paso. */
  function advance(from: OverlayPosition) {
    const read = readChecklist(document)
    const step = read[from.step]
    if (!step) return
    const quest = nextInStep(step, from.quest)
    if (quest < 0) return finishStep(from)
    setSteps(read)
    place({ step: from.step, quest })
  }

  /** El botón grande: marca o desmarca, sigue sin marcar, o completa el paso sin misiones. */
  function act() {
    const step = steps[at.step]
    if (!step) return
    const quest = step.quests[at.quest]
    if (!quest) return finishStep(at)
    if (quest.mark !== 'quest') return advance(at)
    const hit = pageHit(step.n, quest.id)
    if (!hit || hit.disabled) return
    const was = quest.state === 'done'
    hit.click()
    const read = readChecklist(document)
    setSteps(read)
    const now = read[at.step]?.quests[at.quest]
    // La página no la marcó: un personaje de solo lectura, o lo guardado no se pudo cambiar.
    if (!now || (now.state === 'done') === was) return say(c.notMarked)
    if (was) return
    const from = at
    setTimeout(() => {
      if (atRef.current === from) advance(from)
    }, ADVANCE_MS)
  }

  return { steps, at, pct, go, move, act }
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
      (steps) => setGuides((all) => ({ ...all, [href]: steps })),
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
  const label = !quest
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
      disabled={quest ? quest.locked : step.done}
      onClick={onAct}
    >
      {label}
    </button>
  )
}

function QuestGuide({ quest, onBig }: { quest: ChecklistQuest; onBig: (src: string) => void }) {
  const guide = useQuestGuide(quest.href)
  if (!quest.href) return <p className="ovm__wait">{c.noGuide}</p>
  return (
    <div className="ovm__guide">
      <p className="ovm__gk">
        {c.guide} · <a href={quest.href}>{c.openGuide}</a>
      </p>
      {guide === 'loading' ? (
        <p className="ovm__wait">{c.loading}</p>
      ) : guide === 'error' || !guide?.length ? (
        <p className="ovm__wait">{c.guideFailed}</p>
      ) : (
        <ol className="ovg" role="list">
          {guide.map((one, index) => (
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
      )}
    </div>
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
  onBig: (src: string) => void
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
  const tools = useWindowTools(win)
  const checklist = useChecklist(tools.say)
  useArrowKeys(win, checklist.move)
  const { steps, at, pct } = checklist
  // Hacia dónde se movió, para la entrada de la misión: se compara con la anterior al cambiar.
  const [shown, setShown] = useState(at)
  const [back, setBack] = useState(false)
  if (at !== shown) {
    setShown(at)
    setBack(at.step < shown.step || (at.step === shown.step && at.quest < shown.quest))
  }
  const bodyRef = useRef<HTMLDivElement>(null)

  // Otra misión empieza arriba de su scroll.
  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: 0 })
  }, [at])

  const step = steps[at.step]
  // El texto del paso solo cambia con el paso: se lee al cambiar de paso, no con cada cambio.
  const stepN = step?.n
  const stepHtml = useMemo(() => (stepN ? readStepHtml(document, stepN) : ''), [stepN])
  if (!step) return null
  const quest = step.quests[at.quest]
  const first = at.step === 0 && at.quest === 0
  const end = at.step === steps.length - 1 && at.quest >= step.quests.length - 1

  return (
    <div className="ov ovm-doc" data-size={tools.size} onClick={tools.onClick}>
      <header className="ov__top">
        <div className="ov__head">
          <p className="ov__title">{title}</p>
          <p className="ov__where">{c.where(step.n, steps.length)}</p>
        </div>
        <button
          type="button"
          className="ov__tool"
          aria-label={s.textSize}
          onClick={tools.changeSize}
        >
          Aa
        </button>
        <div className="ov__bar" aria-hidden="true">
          <i style={{ '--p': pct / 100 } as CSSProperties} />
        </div>
      </header>
      <div className="ov__steps" ref={bodyRef}>
        <details className="ovm__step">
          <summary>
            <Chevron dir="down" />
            {/* Cortado con «…» en una línea: el nombre entero va en el title. */}
            <span title={`${c.stepN(step.n)} · ${step.label}`}>
              <b>{c.stepN(step.n)}</b> · {step.label}
            </span>
            {step.zone && <small>{step.zone}</small>}
          </summary>
          <div className="ovm__text" dangerouslySetInnerHTML={{ __html: stepHtml }} />
        </details>
        {step.quests.length > 0 ? (
          <>
            <ol className="ovm__dots" role="list" aria-label={c.dots}>
              {step.quests.map((one, index) => (
                <li key={one.id}>
                  <button
                    type="button"
                    className="ovm__dot"
                    data-done={one.state === 'done' ? '' : undefined}
                    aria-current={index === at.quest ? 'step' : undefined}
                    aria-label={c.dot(one.name, one.state === 'done')}
                    onClick={() => checklist.go({ step: at.step, quest: index })}
                  />
                </li>
              ))}
            </ol>
            {quest && (
              <QuestCard
                key={`${step.n}:${quest.id}`}
                quest={quest}
                index={at.quest}
                total={step.quests.length}
                back={back}
                onBig={tools.setBig}
              />
            )}
          </>
        ) : (
          <p className="ovm__none">{c.noQuests}</p>
        )}
      </div>
      <footer className="ov__nav ovm__nav">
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
      <WindowLayers toast={tools.toast} big={tools.big} onCloseBig={() => tools.setBig(null)} />
    </div>
  )
}
