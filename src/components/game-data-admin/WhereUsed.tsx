'use client'

import { useConfig, useDocumentInfo, useLocale } from '@payloadcms/ui'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import {
  USAGE_SOURCES,
  buildUsageQuery,
  shapeUsage,
  type UsageGroup,
} from '@/lib/game-data/quest-admin'
import { gameDataStrings } from '@/lib/game-data/strings'

const t = gameDataStrings.usage

type Loaded = { id: number | string; groups: UsageGroup[] | null }

/**
 * «Dónde se usa» (odd/tasks/panel-escritura.md, S8): las checklists, guías de misión y páginas de
 * logro que usan esta misión, cada una con un enlace a su edición. Una petición por tipo y por
 * documento a la API REST de Payload; va como campo `ui` del lateral y no guarda nada.
 */
export function WhereUsed() {
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const { code: locale } = useLocale()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const apiUrl = `${config.serverURL}${config.routes.api}`
  const adminUrl = `${config.serverURL}${config.routes.admin}`

  // API REST de Payload: los documentos que nombran esta misión, con el borrador más reciente.
  useEffect(() => {
    if (id === undefined || id === null) return
    const controller = new AbortController()
    Promise.all(
      USAGE_SOURCES.map((source) =>
        fetch(`${apiUrl}/${source.collection}?${buildUsageQuery(source, id, locale)}`, {
          credentials: 'include',
          signal: controller.signal,
        })
          .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
          .then((body) => shapeUsage(source, body, adminUrl)),
      ),
    )
      .then((groups) => setLoaded({ id, groups }))
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') setLoaded({ id, groups: null })
      })
    return () => controller.abort()
  }, [adminUrl, apiUrl, id, locale])

  if (id === undefined || id === null) return null
  const current = loaded?.id === id ? loaded : null
  const used = current?.groups?.filter((group) => group.total > 0) ?? []

  return (
    <section className="ta-where-used" aria-label={t.title}>
      <h3 className="ta-where-used__title">{t.title}</h3>
      <p className="ta-where-used__help">{t.help}</p>
      {!current && <p role="status">{t.loading}</p>}
      {current?.groups === null && <p role="alert">{t.error}</p>}
      {current?.groups && used.length === 0 && <p>{t.none}</p>}
      {used.map((group) => (
        <div key={group.collection} className="ta-where-used__group">
          <h4>{t.groups[group.collection]}</h4>
          <ul>
            {group.items.map((item) => (
              <li key={item.id}>
                <Link href={item.href}>{item.title}</Link>
              </li>
            ))}
          </ul>
          {group.more > 0 && <p className="ta-where-used__more">{t.more(group.more)}</p>}
        </div>
      ))}
    </section>
  )
}
