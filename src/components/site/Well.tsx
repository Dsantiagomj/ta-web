import type { CSSProperties } from 'react'

import { iconSize } from '@/components/ui/icon-size'

import type { GameImage } from './nav'
import { StaticImg } from './StaticImg'

/**
 * Un icono del juego en su hueco, como en el inventario (DESIGN.md, Icon wells). El CSS lo
 * pinta a su tamaño en rem (--icon), así que crece con la fuente raíz.
 */
export function Well({
  image,
  size,
  className,
}: {
  image: GameImage
  size: number
  className?: string
}) {
  const px = Math.min(size, image.size)
  return (
    <span className={`site-well${className ? ` ${className}` : ''}`} aria-hidden="true">
      <StaticImg
        src={image.src}
        width={px}
        height={px}
        alt=""
        loading="lazy"
        style={{ '--icon': iconSize(px, image.size) } as CSSProperties}
      />
    </span>
  )
}
