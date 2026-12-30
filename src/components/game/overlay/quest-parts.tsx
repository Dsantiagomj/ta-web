'use client'

import { useEffect, useRef, useState } from 'react'

import { loadQuestGuide, type OverlayGuide } from './read-guide'
import { checklistOverlayStrings as c, overlayStrings as s } from './strings'
import { StepText, type OnBig } from './window-parts'

// Lo que comparten las ventanas que van misión a misión (DESIGN.md, Game overlay): la de una
// checklist (ChecklistWindow) y la del camino de un Dofus (DofusWindow).

/** Lo que tarda en pasar a la siguiente después de «Hecha»: se ve el ✓ antes de cambiar. */
export const ADVANCE_MS = 350

type GuideLoad = OverlayGuide | 'loading' | 'error'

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

/** La guía de Torrente Arcano de una misión: su Necesitarás y sus pasos, todos seguidos. */
export function QuestGuide({
  href,
  name,
  withStart = false,
  onBig,
}: {
  href: string | null
  /** El nombre de la guía, en una misión que lleva varias. */
  name?: string
  /** Dónde empieza y quién la da, de la propia guía: la página no lo dice. */
  withStart?: boolean
  onBig: OnBig
}) {
  const guide = useQuestGuide(href)
  if (!href) return <p className="ovm__wait">{c.noGuide}</p>
  return (
    <div className="ovm__guide">
      <p className="ovm__gk">
        {name ?? c.guide} · <a href={href}>{c.openGuide}</a>
      </p>
      {guide === 'loading' ? (
        <p className="ovm__wait">{c.loading}</p>
      ) : guide === 'error' || !guide ? (
        <p className="ovm__wait">{c.guideFailed}</p>
      ) : guide.steps.length === 0 ? (
        <p className="ovm__wait">{s.noSteps}</p>
      ) : (
        <>
          {withStart && guide.start && (
            <p className="ovm__by" dangerouslySetInnerHTML={{ __html: guide.start }} />
          )}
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

/** Las misiones del paso o del logro: un punto cada una, lleno el de la hecha. */
export function QuestDots({
  label,
  quests,
  current,
  onGo,
}: {
  label: string
  quests: { id: string; name: string; done: boolean }[]
  current: number
  onGo: (index: number) => void
}) {
  return (
    <ol className="ovm__dots" role="list" aria-label={label}>
      {quests.map(({ id, name, done }, index) => (
        <li key={id}>
          <button
            type="button"
            className="ovm__dot"
            data-done={done ? '' : undefined}
            aria-current={index === current ? 'step' : undefined}
            aria-label={c.dot(name, done)}
            onClick={() => onGo(index)}
          />
        </li>
      ))}
    </ol>
  )
}
