'use client'

import { useConfig, useLocale } from '@payloadcms/ui'
import { useEffect, useMemo, useState } from 'react'

import {
  buildGuidesQuery,
  buildQuestsByIdQuery,
  type QuestDocLite,
} from '@/components/admin/quest-picker/quest-search'
import { guideStates, type QuestGuideDoc } from '@/lib/achievements/route-model'

// Las misiones que enseña el editor, por idioma: una petición por tanda mientras la página
// siga abierta. Una misión que la API no devuelve se recuerda como ausente (null).
const questCache = new Map<string, QuestDocLite | null>()

export interface GuideInfo {
  state: 'published' | 'draft'
  guideId: number | string
}

/** La API REST de Payload y la ruta del panel, para llamarla y enlazar desde el navegador. */
export function useRoutes() {
  const { config } = useConfig()
  return {
    apiUrl: `${config.serverURL}${config.routes.api}`,
    adminUrl: `${config.serverURL}${config.routes.admin}`,
  }
}

/** Nombre, nivel, zona y logro de las misiones del editor, según llegan de la API. */
export function useQuestInfo(ids: number[]): Map<number, QuestDocLite | null> {
  const { apiUrl } = useRoutes()
  const { code: locale } = useLocale()
  const key = ids.join(',')
  const [loaded, setLoaded] = useState(0)

  // API REST de Payload: trae las misiones que faltan en la caché (nombre, nivel, zona).
  useEffect(() => {
    const missing = key
      .split(',')
      .filter(Boolean)
      .map(Number)
      .filter((id) => !questCache.has(`${locale}:${id}`))
    if (missing.length === 0) return
    let active = true
    void (async () => {
      try {
        const response = await fetch(`${apiUrl}/quests?${buildQuestsByIdQuery(missing, locale)}`, {
          credentials: 'include',
        })
        if (!response.ok) return
        const { docs } = (await response.json()) as { docs: QuestDocLite[] }
        for (const id of missing) {
          questCache.set(`${locale}:${id}`, docs.find((doc) => doc.id === id) ?? null)
        }
        if (active) setLoaded((count) => count + 1)
      } catch {
        // Sin red la tarjeta enseña el número de la misión; se reintenta al abrir otra vez.
      }
    })()
    return () => {
      active = false
    }
  }, [apiUrl, key, locale])

  return useMemo(() => {
    void loaded
    const info = new Map<number, QuestDocLite | null>()
    for (const id of key.split(',').filter(Boolean).map(Number)) {
      const cached = questCache.get(`${locale}:${id}`)
      if (cached !== undefined) info.set(id, cached)
    }
    return info
  }, [key, loaded, locale])
}

/**
 * Si cada misión tiene guía publicada o en borrador: una petición para todas, con el borrador
 * más reciente. `ready` es falso hasta que llega la respuesta de estos ids: antes no se sabe.
 */
export function useGuideInfo(ids: number[]): { guides: Map<number, GuideInfo>; ready: boolean } {
  const { apiUrl } = useRoutes()
  const key = ids.join(',')
  const [loaded, setLoaded] = useState<{ key: string; guides: Map<number, GuideInfo> } | null>(null)

  // API REST de Payload: el estado de la guía de cada misión, borradores incluidos.
  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(
          `${apiUrl}/quest-guides?${buildGuidesQuery(key.split(',').map(Number))}`,
          { credentials: 'include', signal: controller.signal },
        )
        if (!response.ok) return
        const { docs } = (await response.json()) as { docs: QuestGuideDoc[] }
        setLoaded({ key, guides: guideStates(docs) })
      } catch {
        // Sin red no se sabe: las misiones salen sin estado hasta la próxima carga.
      }
    })()
    return () => controller.abort()
  }, [apiUrl, key])

  if (!key) return { guides: new Map(), ready: true }
  return loaded?.key === key
    ? { guides: loaded.guides, ready: true }
    : { guides: new Map(), ready: false }
}
