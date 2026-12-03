'use client'

import { useLocale } from '@payloadcms/ui'
import Link from 'next/link'
import { Fragment, useEffect, useMemo, useState } from 'react'

import { useQuestInfo, useRoutes } from '@/components/admin/achievement-route/route-data'
import { questLevelText, type QuestDocLite } from '@/components/admin/quest-picker/quest-search'
import { questPlaces, type AchievementPageLite } from '@/lib/achievements/route-model'
import { guideStrings } from '@/lib/guides/strings'

import { useSelectedQuestId } from './linked-quest'

const t = guideStrings.admin.context

const questName = (doc: QuestDocLite | null | undefined, id: number) =>
  doc?.correction?.name?.trim() || doc?.name?.trim() || `#${id}`

/** Los logros que llevan esta misión, con el borrador más reciente de cada uno. */
function pagesQuery(quest: number, locale: string | undefined): string {
  const params = new URLSearchParams({
    depth: '0',
    draft: 'true',
    limit: '4',
    'where[quests.quests][in]': String(quest),
  })
  if (locale) params.set('locale', locale)
  return params.toString()
}

type Loaded = { quest: number; pages: AchievementPageLite[] | null }

/**
 * La tarjeta de arriba de una guía de misión (S5): la misión de DofusDB con su nivel y su zona,
 * en qué paso y en qué vía de su logro va, las misiones de ese camino con esta marcada, y
 * «Abrir el logro». Sin misión elegida no enseña nada.
 */
export function QuestContext() {
  const quest = useSelectedQuestId()
  const { apiUrl, adminUrl } = useRoutes()
  const { code: locale } = useLocale()
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  // API REST de Payload: los logros cuya pestaña «Misiones» lleva esta misión.
  useEffect(() => {
    if (!quest) return
    const controller = new AbortController()
    fetch(`${apiUrl}/achievement-pages?${pagesQuery(quest, locale)}`, {
      credentials: 'include',
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((body: { docs: AchievementPageLite[] }) => setLoaded({ quest, pages: body.docs }))
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') setLoaded({ quest, pages: null })
      })
    return () => controller.abort()
  }, [apiUrl, locale, quest])

  const current = quest && loaded?.quest === quest ? loaded : null
  const places = useMemo(
    () => (quest && current?.pages ? questPlaces(current.pages, quest) : []),
    [current, quest],
  )
  const first = places[0]
  const ids = useMemo(
    () => (quest ? [...new Set([quest, ...(first?.place.trail ?? [])])] : []),
    [first, quest],
  )
  const info = useQuestInfo(ids)

  if (!quest) return null
  const own = info.get(quest)
  const level = own ? questLevelText(own) : ''
  const href = (id: number | string) => `${adminUrl}/collections/achievement-pages/${id}`

  return (
    <section className="ta-quest-context" aria-label={t.label}>
      <div className="ta-quest-context__body">
        <p className="ta-quest-context__quest">
          <strong>{t.quest(own?.dofusId)}</strong>
          {[level, own?.zone?.trim()].filter(Boolean).map((part) => (
            <span key={part}> · {part}</span>
          ))}
        </p>
        {!current && <p className="ta-quest-context__where">{t.loading}</p>}
        {current?.pages === null && <p className="ta-quest-context__where">{t.error}</p>}
        {current?.pages && !first && <p className="ta-quest-context__where">{t.none}</p>}
        {first && (
          <>
            <p className="ta-quest-context__where">
              {t.step(first.place.step)}
              <Link href={href(first.id)}>{first.name}</Link>
              {first.place.path ? (
                <>
                  {t.inPath}
                  <strong>{first.place.path}</strong>.
                </>
              ) : (
                t.common
              )}{' '}
              {first.place.splitsLater && t.splitsLater}
            </p>
            <ol className="ta-quest-context__trail" aria-label={t.trail}>
              {first.place.trail.map((id, index) => (
                <li
                  key={`${id}-${index}`}
                  className={id === quest ? 'is-current' : undefined}
                  aria-current={id === quest ? 'step' : undefined}
                >
                  {questName(info.get(id), id)}
                </li>
              ))}
            </ol>
            {places.length > 1 && (
              <p className="ta-quest-context__also">
                {t.alsoIn}{' '}
                {places.slice(1).map((page, index) => (
                  <Fragment key={page.id}>
                    {index > 0 && ', '}
                    <Link href={href(page.id)}>{page.name}</Link>
                  </Fragment>
                ))}
              </p>
            )}
          </>
        )}
      </div>
      {first && (
        <Link className="btn btn--style-secondary btn--size-small" href={href(first.id)}>
          {t.open}
        </Link>
      )}
    </section>
  )
}
