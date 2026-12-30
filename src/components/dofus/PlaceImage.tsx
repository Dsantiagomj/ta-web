import type { DofusPlace } from '@/lib/dofus-guides/places'

/** Lo que ocupa un paisaje: la ventana, de borde a borde. */
export const FULL_WIDTH = '100vw'

/** El lugar del juego de un Dofus, a sangre. La primera imagen de la página va con `first`. */
export function PlaceImage({
  place,
  first = false,
  lazy = false,
}: {
  place: DofusPlace
  first?: boolean
  lazy?: boolean
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF
    <img
      src={place.src}
      srcSet={place.srcSet}
      sizes={FULL_WIDTH}
      width={1600}
      height={795}
      alt=""
      fetchPriority={first ? 'high' : undefined}
      loading={lazy ? 'lazy' : undefined}
      // La escena del índice cambia de lugar antes de hidratar (travel-script.ts).
      suppressHydrationWarning={first}
    />
  )
}
