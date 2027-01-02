import type { PageNavItem } from '@/lib/pages/page'

import { type NavLink, TERMS_SLUG } from '../nav'

import { legalStrings as s } from './legal-strings'

/** Las páginas legales en el orden de sus pestañas, con su nombre corto. */
const TABS = [
  { name: s.notice, slug: 'aviso-legal' },
  { name: s.terms, slug: TERMS_SLUG },
  { name: s.cookies, slug: 'politica-de-cookies' },
  { name: s.privacy, slug: 'politica-de-privacidad' },
]

export type LegalTab = NavLink & { current: boolean }

export const isLegalPage = (slug: string) => TABS.some((tab) => tab.slug === slug)

/**
 * Las pestañas de la página legal `current`: solo las que se abren aquí (loadPageNav), no las que
 * aún llevan a Squarespace. La abierta sale siempre: la vista previa puede no estar publicada.
 */
export const legalTabs = (pages: PageNavItem[], current: string): LegalTab[] =>
  TABS.filter(
    ({ slug }) =>
      slug === current || pages.some((page) => page.slug === slug && page.href && !page.legacy),
  ).map(({ name, slug }) => ({ name, href: `/${slug}`, current: slug === current }))
