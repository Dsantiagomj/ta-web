import { useEffect, useRef, useState, type ComponentType } from 'react'

import { finderStrings } from './finder-strings'
import { whenNear } from './near'
import { FINDER_ID } from './strings'

/**
 * El buscador de bonus. Llega en su archivo, y con los días de todo el año, al acercarse a él: queda
 * debajo del calendario. Hasta entonces, su título y su sitio.
 */
export function BonusFinder({ today }: { today: string }) {
  const box = useRef<HTMLElement>(null)
  const [Search, setSearch] = useState<ComponentType<{ today: string }> | null>(null)

  // Mira si la sección está cerca (el navegador). Si el archivo no llega, lo pide otra vez a la
  // siguiente.
  useEffect(() => {
    if (Search) return
    return whenNear(box.current!, '600px', () => {
      import('./BonusSearch').then(
        (loaded) => setSearch(() => loaded.default),
        () => {},
      )
    })
  }, [Search])

  return (
    <section className="ax-sec ax-find" id={FINDER_ID} aria-labelledby="ax-find" ref={box}>
      {Search ? <Search today={today} /> : <h2 id="ax-find">{finderStrings.title}</h2>}
    </section>
  )
}
