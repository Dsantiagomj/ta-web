import type { CSSProperties } from 'react'

import { iconSize } from '@/components/ui/icon-size'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'

import { GAME_ICONS, type GameIconFile, type GameIconName } from './game-icons'

// En el hueco de 44px los iconos se pintan a 34px; uno cuyo archivo es más pequeño (la
// flecha de XP y la bolsa, 24px; el trofeo, 28px) se queda en su tamaño en vez de
// ampliarse borroso, también con la raíz al 110 %. El CSS lo pinta en rem (--icon), así
// que el resto crece con la fuente raíz.
const ICON_PX = 34

/**
 * El hueco de un icono del juego, como una casilla del inventario (DESIGN.md, Icon wells),
 * con el fondo del modo. Sin icono, el hueco queda vacío; nunca un sustituto. `data-icon`
 * dice qué lleva (el icono, o `kind` para una imagen como el jefe de una mazmorra), y el
 * marco de rombo toma su tono (game.css).
 */
export function IconWell({
  icon,
  image,
  kind = icon,
  file = icon && GAME_ICONS[icon],
}: {
  icon?: GameIconName
  image?: ImageAsset
  kind?: GameIconName
  /** Un icono del juego que no es de los de `icon` (una piedra de alma, un hechizo). */
  file?: GameIconFile
}) {
  const px = file ? Math.min(ICON_PX, file.size) : ICON_PX
  return (
    <span className="well" data-icon={kind} aria-hidden="true">
      {file && (
        // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en WebP
        <img
          src={file.src}
          width={px}
          height={px}
          alt=""
          className="size-(--icon)"
          style={{ '--icon': iconSize(px, file.size) } as CSSProperties}
          decoding="async"
        />
      )}
      {!file && image && <Picture image={image} alt="" className="size-8.5" />}
    </span>
  )
}
