import { DoorIcon } from './icons'
import type { SearchEntry } from './nav'
import { searchResultStrings as s } from './search-result-strings'
import { StaticImg } from './StaticImg'

/** Los índices del sitio como píldoras, para quien no encuentra lo suyo: la 404 y /buscar. */
export function IndexPills({ index }: { index: SearchEntry[] }) {
  if (index.length === 0) return null
  return (
    <nav aria-label={s.goTo}>
      <ul className="srch__ir" role="list">
        {index.map(({ href, name, image }) => (
          <li key={href}>
            <a href={href}>
              {image ? (
                // Diferida: Next manda la 404 con todas las páginas y React precargaría sus iconos.
                <StaticImg src={image.src} width={30} height={30} loading="lazy" />
              ) : (
                <DoorIcon />
              )}
              {name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
