import { Picture } from '@/components/ui/Picture'

import { figureArt, type CastMember } from './cast'

/**
 * El personaje de una checklist, a `rem` de alto (`narrow`, por debajo de 75rem): el suyo o el PNJ
 * que subió Torre. `priority`, si puede ser lo más grande de la pantalla al cargar.
 */
export function Who({
  member,
  rem,
  narrow = rem,
  priority = false,
}: {
  member: CastMember
  rem: number
  narrow?: number
  priority?: boolean
}) {
  if (!member.who) {
    const { npc } = member.entry
    const sizes = `${Math.round(rem * 0.7)}rem`
    return npc ? <Picture image={npc} alt="" sizes={sizes} priority={priority} /> : null
  }
  const { src, srcSet, width, height } = figureArt(member.who)
  // Su ancho a esa altura: la figura no se deforma.
  const wide = (high: number) => `${Math.round((width / height) * high)}rem`
  const sizes = `(min-width: 75rem) ${wide(rem)}, ${wide(narrow)}`
  return (
    // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF
    <img
      alt=""
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      width={width}
      height={height}
      decoding="async"
      {...(priority ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
    />
  )
}
