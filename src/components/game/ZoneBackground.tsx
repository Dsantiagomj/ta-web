import type { ImgHTMLAttributes } from 'react'

import { srcSetValue } from '../ui/srcset'
import type { ImageAsset } from '../ui/types'

import './game.css'

/** El paisaje, con sus variantes AVIF y WebP. Decorativo: sin texto alternativo. */
function Landscape({
  image,
  sizes,
  ...img
}: { image: ImageAsset; sizes: string } & Pick<
  ImgHTMLAttributes<HTMLImageElement>,
  'className' | 'loading' | 'fetchPriority'
>) {
  const webpSet = srcSetValue(image.srcSet)
  const avifSet = srcSetValue(image.avifSrcSet)
  return (
    <picture>
      {(avifSet || image.avif) && (
        <source
          type="image/avif"
          srcSet={avifSet ?? image.avif}
          sizes={avifSet ? sizes : undefined}
        />
      )}
      <img
        {...img}
        src={image.src}
        srcSet={webpSet}
        sizes={webpSet ? sizes : undefined}
        width={image.width}
        height={image.height}
        alt=""
        decoding="async"
      />
    </picture>
  )
}

/**
 * El fondo de zona de una guía de misión o una página de logro (DESIGN.md, Zone background):
 * el paisaje de la subzona, fijo detrás de toda la página bajo un velo plano del color de la
 * página. Diferido y con prioridad baja, para que nunca retrase el texto ni compita por el LCP.
 * Sin JavaScript.
 */
export function ZoneBackground({ image }: { image: ImageAsset }) {
  return (
    <div className="zone-bg" aria-hidden="true">
      <Landscape
        image={image}
        sizes={coverSizes(image)}
        className="zone-bg__img"
        loading="lazy"
        fetchPriority="low"
      />
    </div>
  )
}

// En el móvil el paisaje llena una franja más alta que ancha y mide unos 52rem, pero va bajo un velo y
// es lo más grande de la primera pantalla: con la mitad de puntos se ve igual y sale antes (LCP).
const TOP_SIZES = '(max-width: 47.99rem) 25rem, 100vw'

/**
 * El mismo paisaje, a la vista en lo alto de una guía, detrás de la cabecera (DESIGN.md, Quest
 * header). Es lo más grande de la primera pantalla: va sin diferir y con prioridad alta, o en un
 * móvil con mala conexión lo adelantan los iconos y la guía tarda en verse (LCP).
 */
export function ZoneTop({ image }: { image: ImageAsset }) {
  return (
    <div className="zone-top" aria-hidden="true">
      <Landscape image={image} sizes={TOP_SIZES} fetchPriority="high" />
    </div>
  )
}

/**
 * El ancho que pinta la imagen con object-fit: cover a toda la ventana: el de la ventana, o,
 * cuando la ventana es más alta que la imagen (un móvil), su alto por la proporción de la
 * imagen. Con 100vw un móvil de 390px bajaba la de 800px y la estiraba unas cuatro veces.
 */
function coverSizes({ width, height }: ImageAsset): string {
  if (!width || !height) return '100vw'
  return `(max-aspect-ratio: ${width}/${height}) ${Math.round((width / height) * 100)}vh, 100vw`
}
