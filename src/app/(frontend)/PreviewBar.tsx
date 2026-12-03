import { Button } from '@/components/ui/Button'
import { guideStrings } from '@/lib/guides/strings'

const s = guideStrings.page.preview

/**
 * Aviso de la vista previa, justo debajo de la cabecera (DESIGN.md, Quest guide: Draft
 * preview), con el botón fantasma para salir a la página pública del mismo slug. Lo pinta el
 * servidor en /vista-previa/<slug>, la única página que lo lleva: el layout es de todas las
 * páginas y no puede saber en cuál está sin leer la petición ni cargar JavaScript en todas.
 */
export function PreviewBar({ slug }: { slug: string }) {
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
