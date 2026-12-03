import { createLocalReq, getAccessResults, type Endpoint, type Payload } from 'payload'

import type { User } from '@/payload-types'

import { adminDocHref } from '../lib/admin/dashboard'
import { searchStrings } from '../lib/admin/nav-strings'
import {
  UNGUIDED_CAP,
  SEARCH_LIMITS,
  SEARCHED,
  createShortcuts,
  describeState,
  goShortcuts,
  groupSearchResults,
  matchesWords,
  searchWords,
  unguidedQuests,
  type AchievementRows,
  type PanelSearchResponse,
  type SearchedSlug,
  type Tagged,
  type UnguidedQuest,
} from '../lib/admin/panel-search'

// La búsqueda del panel, en GET /api/panel-search?q=: logros, guías, metalogros, guías de
// Dofus, checklists, páginas, clases y mazmorras (con los borradores), las misiones sin guía y
// los atajos de «Crear». Solo para una cuenta del panel, y lee como ella: lo que su cuenta no
// puede leer no sale. Sin caché: son borradores, distintos en cada guardado.

type Doc = Record<string, unknown> & { id: number }

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

const relationId = (value: unknown): number | null => {
  const id = typeof value === 'object' && value ? (value as { id?: unknown }).id : value
  return typeof id === 'number' ? id : null
}

/** Las misiones de un logro, fila a fila: las ids de «Misiones de DofusDB» de cada una. */
function questRows(doc: Doc): { questIds: number[] }[] {
  const rows = Array.isArray(doc.quests) ? (doc.quests as Record<string, unknown>[]) : []
  return rows.map((row) => ({
    questIds: (Array.isArray(row.quests) ? row.quests : [])
      .map(relationId)
      .filter((id): id is number => id !== null),
  }))
}

/**
 * Busca en el panel como `user`: logros, guías, metalogros, guías de Dofus, checklists,
 * páginas, clases, mazmorras, las misiones sin guía y los atajos. Sin consulta, solo los
 * atajos. Un grupo que falla no tumba al resto: se registra y sale vacío.
 */
export async function readPanelSearch(
  payload: Payload,
  user: User,
  query: string,
): Promise<PanelSearchResponse> {
  const adminRoute = payload.config.routes?.admin ?? '/admin'
  const words = searchWords(query)
  const req = await createLocalReq({ user }, payload)
  const permissions = await getAccessResults({ req })
  const can = (action: 'read' | 'create', slug: string) =>
    Boolean(
      (
        permissions.collections as Record<string, Record<string, unknown> | undefined> | undefined
      )?.[slug]?.[action],
    )

  const shortcuts: Tagged[] = [
    ...createShortcuts(adminRoute, words, (slug) => can('create', slug)).map((item) => ({
      ...item,
      group: 'create',
    })),
    ...goShortcuts(adminRoute, words).map((item) => ({ ...item, group: 'go' })),
  ]
  if (words.length === 0) {
    return {
      query,
      groups: groupSearchResults(shortcuts, SEARCH_LIMITS.perGroup, {
        create: SEARCH_LIMITS.shortcuts,
      }),
    }
  }

  const asUser = { overrideAccess: false, user, depth: 0 } as const
  const find = async (slug: string, options: Record<string, unknown>): Promise<Doc[]> => {
    try {
      const found = await payload.find({
        collection: slug,
        ...asUser,
        // Todas: 0 es sin límite en Payload, aunque pagination sea false.
        limit: 0,
        pagination: false,
        ...options,
      } as Parameters<Payload['find']>[0])
      return found.docs as unknown as Doc[]
    } catch (error) {
      payload.logger.warn({ err: error, collection: slug }, 'La búsqueda del panel no pudo leer')
      return []
    }
  }

  const titleOf = (slug: SearchedSlug) => {
    const configured = payload.collections[slug]?.config.admin?.useAsTitle
    return typeof configured === 'string' ? configured : 'id'
  }

  const readable = SEARCHED.filter((entry) => can('read', entry.slug))
  const lists = await Promise.all(
    readable.map(async (entry) => {
      const title = titleOf(entry.slug)
      const docs = await find(entry.slug, {
        draft: true,
        sort: title,
        select: {
          [title]: true,
          _status: true,
          ...(entry.state ? { state: true } : {}),
          ...(entry.slug === 'achievement-pages' ? { quests: { quests: true } } : {}),
          ...(entry.slug === 'quest-guides' ? { quest: true } : {}),
        },
      })
      return { entry, title, docs }
    }),
  )
  const docsOf = (slug: SearchedSlug) => lists.find((list) => list.entry.slug === slug)?.docs ?? []

  // Dónde está cada misión: el logro y el paso de la primera fila donde sale.
  const pages: AchievementRows[] = docsOf('achievement-pages').map((doc) => ({
    id: doc.id,
    name: text(doc.name) || `#${doc.id}`,
    rows: questRows(doc),
  }))
  const placeOf = new Map<number, UnguidedQuest>()
  for (const found of unguidedQuests(pages, new Set())) placeOf.set(found.questId, found)

  const results: Tagged[] = []

  for (const { entry, title, docs } of lists) {
    const found = docs
      .map((doc) => {
        const label = text(doc[title]) || `#${doc.id}`
        const state = describeState(doc)
        const place =
          entry.slug === 'quest-guides' ? placeOf.get(relationId(doc.quest) ?? -1) : null
        const detail = place
          ? `${searchStrings.step(place.achievement, place.step)} · ${state}`
          : state
        return { doc, label, detail }
      })
      .filter((item) => matchesWords(words, [item.label, item.detail]))
      // Primero lo que coincide en el nombre; el orden de la lista, que es por título, se conserva.
      .sort(
        (a, b) => Number(!matchesWords(words, [a.label])) - Number(!matchesWords(words, [b.label])),
      )
    for (const item of found) {
      results.push({
        group: entry.slug,
        id: `${entry.slug}-${item.doc.id}`,
        label: item.label,
        detail: item.detail,
        href: adminDocHref(adminRoute, entry.slug, item.doc.id),
        icon: entry.icon,
      })
    }
  }

  // Misiones de las filas de un logro que ninguna guía (ni en borrador) tiene.
  if (can('read', 'quests') && can('read', 'quest-guides')) {
    const guided = new Set(
      docsOf('quest-guides')
        .map((doc) => relationId(doc.quest))
        .filter((id): id is number => id !== null),
    )
    const missing = unguidedQuests(pages, guided).slice(0, UNGUIDED_CAP)
    if (missing.length > 0) {
      const quests = await find('quests', {
        where: { id: { in: missing.map((item) => item.questId) } },
        select: { name: true },
      })
      const nameOf = new Map(quests.map((quest) => [quest.id, text(quest.name) || `#${quest.id}`]))
      for (const item of missing) {
        const label = nameOf.get(item.questId)
        if (!label) continue
        const detail = searchStrings.step(item.achievement, item.step)
        if (!matchesWords(words, [label, detail])) continue
        results.push({
          group: 'unguided',
          id: `unguided-${item.questId}`,
          label,
          detail,
          href: adminDocHref(adminRoute, 'achievement-pages', item.achievementId),
          icon: 'plus',
        })
      }
    }
  }

  results.push(...shortcuts)
  return {
    query,
    groups: groupSearchResults(results, SEARCH_LIMITS.perGroup, { create: SEARCH_LIMITS.create }),
  }
}

/** Hasta dónde se lee de la consulta: una frase corta, no un texto. */
export const SEARCH_MAX_LENGTH = 80

function json(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function panelSearchResponse({
  user,
  query,
  search,
}: {
  user: unknown
  query: string
  search: (query: string) => Promise<PanelSearchResponse>
}): Promise<Response> {
  if (!user) return json({ error: 'Inicia sesión en el panel.' }, 401)
  return json(await search(query.trim().slice(0, SEARCH_MAX_LENGTH)), 200)
}

export const panelSearchEndpoint: Endpoint = {
  path: '/panel-search',
  method: 'get',
  handler: async (req) => {
    const q = req.searchParams.get('q') ?? ''
    return panelSearchResponse({
      user: req.user,
      query: q,
      search: (query) => readPanelSearch(req.payload, req.user as User, query),
    })
  },
}
