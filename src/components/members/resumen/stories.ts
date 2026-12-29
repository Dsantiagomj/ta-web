import { LINEUP, LINEUP_SLUGS } from '@/components/home/lineup/cast'
import { landscape, npc, type SceneArt } from '@/components/home/scene-art'
import type { ImageAsset } from '@/components/ui/types'
import type { ChecklistEntry } from '@/lib/checklists/list'

/** Una checklist como la cuenta el Resumen de /cuenta: su nombre, su sitio y quien sale en ella. */
export type Story = {
  slug: string
  name: string
  href: string
  place?: SceneArt
  who?: SceneArt
}

/** De un archivo de Torre basta el más grande. */
const only = ({ src, width, height }: ImageAsset): SceneArt => ({ src, width, height })
/** El orden de la portada, que es el de las más visitadas; las demás, detrás. */
const order = ({ slug }: { slug: string }) =>
  (LINEUP_SLUGS.indexOf(slug as (typeof LINEUP_SLUGS)[number]) + 1 || LINEUP.length + 1) - 1

/**
 * Las que se pueden abrir, con el sitio y el personaje que las presentan en la portada. Las que no
 * salen en ella, con el dibujo que subió Torre.
 */
export function storiesOf(entries: readonly ChecklistEntry[]): Story[] {
  return entries
    .flatMap(({ slug, name, state, href, scene, npc: figure }): Story[] => {
      if (state !== 'published' || !href) return []
      const cast = LINEUP.find((one) => one.slug === slug)
      const place = cast ? landscape(cast.place) : scene && only(scene)
      const who = cast ? npc(cast.who) : figure && only(figure)
      return [{ slug, name, href, ...(place && { place }), ...(who && { who }) }]
    })
    .sort((a, b) => order(a) - order(b))
}
