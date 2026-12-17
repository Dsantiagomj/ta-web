import { compactHref } from '@/lib/guides/compact'

import { compactStrings } from './compact/strings'

const s = compactStrings.views

/**
 * «Guía completa / Modo compacto» bajo el título de una guía de misión (DESIGN.md, Compact
 * mode). Dos enlaces y nada más: en la guía completa (ISR, la misma para todos) no sabe quién
 * mira, así que nunca pinta un candado; /compacto decide en el servidor qué ve cada uno.
 */
export function GuideViewSwitch({ slug, current }: { slug: string; current: 'full' | 'compact' }) {
  return (
    <nav className="vsw" aria-label={s.label}>
      <a href={`/${slug}`} aria-current={current === 'full' ? 'page' : undefined}>
        {s.full}
      </a>
      <a href={compactHref(slug)} aria-current={current === 'compact' ? 'page' : undefined}>
        {s.compact} <span className="vsw__tag">{s.premium}</span>
      </a>
    </nav>
  )
}
