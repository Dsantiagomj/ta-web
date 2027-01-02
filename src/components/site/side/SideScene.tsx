import type { ReactNode } from 'react'

/**
 * La escena al lado del texto (side.css): un sitio del juego y, en él, alguien que habla. Los
 * mapas y las figuras los pone la hoja, no el marcado: la 404 va en los datos de todas las
 * páginas. La de error escribe este mismo marcado a mano (ErrorView), porque Next carga su código
 * en cada página.
 */
export function SideScene({
  place,
  voice,
  children,
}: {
  place: 'cave' | 'zaap' | 'island'
  voice?: string
  children?: ReactNode
}) {
  return (
    <div className="side__scene" aria-hidden="true">
      <div className={`side__w side__w--${place}`}>
        {voice && (
          <>
            <i className="side__who" />
            <p className="side__say">{voice}</p>
          </>
        )}
        {children}
      </div>
    </div>
  )
}
