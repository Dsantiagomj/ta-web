'use client'

import { usePathname } from 'next/navigation'

import { Button } from '@/components/ui/Button'
import { previewSlug } from '@/lib/guides/preview'
import { guideStrings } from '@/lib/guides/strings'

const s = guideStrings.page.preview

/**
 * Aviso de la vista previa, encima de la cabecera (DESIGN.md, Quest guide: Draft preview), con
 * el botón fantasma para salir. El layout es el mismo para todas las páginas y no puede leer
 * la petición sin dejar de guardarse en la CDN, así que el aviso mira la dirección: solo
 * /vista-previa/<slug> lo enseña. La salida es la página pública del mismo slug.
 */
export function PreviewBar() {
  const slug = previewSlug(usePathname())
  if (!slug) return null
  return (
    <aside
      aria-label={s.label}
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-raised px-4 py-2.5 text-sm text-ink"
    >
      <p>{s.note}</p>
      <form method="get" action={`/${slug}`}>
        <Button type="submit" variant="ghost">
          {s.exit}
        </Button>
      </form>
    </aside>
  )
}
