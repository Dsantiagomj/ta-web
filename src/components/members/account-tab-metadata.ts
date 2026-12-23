import type { Metadata } from 'next'

import { membersStrings as s } from './members-strings'

type TabHref = (typeof s.tabs)[number]['href']

/**
 * El título de una pestaña de /cuenta («Personajes · Tu cuenta»): el lector de pantalla lo
 * anuncia al cambiar de pestaña y las distingue en el historial. El noindex es de
 * cuenta/layout.tsx.
 */
export function accountTabMetadata(href: TabHref): Metadata {
  const { label } = s.tabs.find((tab) => tab.href === href)!
  return { title: `${label} · ${s.accountTitle}` }
}
