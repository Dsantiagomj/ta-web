'use client'

import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { checklistStrings } from '@/lib/checklists/strings'
import type { StepGuideNeeds as QuestNeeds } from '@/lib/checklists/step-guide-needs'

import { useApiUrl } from '../quest-guide-admin/linked-quest'
import { doneQuestIds } from './step-quests'

const t = checklistStrings.panel.guideNeeds

type Loaded = { key: string; quests: QuestNeeds[] | null }

/**
 * «Lo que piden las guías» en la pestaña «Necesitarás» de un paso: los objetos que la página saca
 * solos de las guías de sus misiones (src/lib/checklists/guide-needs.ts), para que Torre sepa qué
 * no tiene que escribir. Es un campo `ui`: no guarda nada.
 */
export function StepGuideNeeds({ path }: { path: string }) {
  // Las misiones del paso como texto: el componente solo se pinta cuando cambian.
  const key = useFormFields(([fields]) => doneQuestIds(fields, path).join(','))
  // Las checklists de antes todavía guardan la lista entera (src/collections/Checklists.ts).
  const automatic = useFormFields(([fields]) => fields.needsFromGuides?.value === true)
  const apiUrl = useApiUrl()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)

  // Sincroniza con la API, fuera de React: lo que piden esas misiones, al abrir y si cambian.
  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    fetch(`${apiUrl}/checklists/guide-needs?quests=${key}`, {
      credentials: 'include',
      signal: controller.signal,
    })
      .then((response) => (response.ok ? (response.json() as Promise<QuestNeeds[]>) : null))
      .catch(() => null)
      .then((quests) => {
        if (!controller.signal.aborted) setLoaded({ key, quests })
      })
    return () => controller.abort()
  }, [apiUrl, key, attempt])

  const current = loaded?.key === key ? loaded : null
  return (
    <div className="ta-gn">
      <p className="ta-gn__title">{t.title}</p>
      <p>{automatic ? t.automatic : t.byHand}</p>
      <div role="status">
        {!key ? (
          <p>{t.noQuests}</p>
        ) : !current ? (
          <p>{t.loading}</p>
        ) : !current.quests ? (
          <p>{t.failed}</p>
        ) : (
          <ul className="ta-gn__list">
            {current.quests.map(({ quest, name, items }) => (
              <li key={quest}>
                <span className="ta-gn__quest">{name}</span>
                <span>
                  {!items
                    ? t.noGuide
                    : items.length === 0
                      ? t.nothing
                      : items
                          .map((item) => t.item(item.quantity, item.name, item.held))
                          .join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {current && !current.quests ? (
        <button
          type="button"
          className="btn btn--style-secondary btn--size-small"
          onClick={() => {
            setLoaded(null)
            setAttempt((n) => n + 1)
          }}
        >
          {t.retry}
        </button>
      ) : null}
    </div>
  )
}
