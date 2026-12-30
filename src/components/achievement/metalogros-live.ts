// Lo que hace /metalogros con el mapa, la zona abierta, el buscador y el nivel
// (docs/agents/design/achievements-dofus.md, Metalogros index). Se baja con el primer gesto o con
// una zona en la URL (MetalogrosIsland.tsx). DOM sin React.

import { cities } from './metalogros-cities'
import { find } from './metalogros-find'
import { zoneMap } from './metalogros-map'
import { zones } from './metalogros-zones'

/** Lo pone en marcha; devuelve con qué pararlo. */
export function startMetalogros(root: HTMLElement): () => void {
  const map = zoneMap(root)
  const finder = find(root, map)
  // Antes de abrir la zona: al llegar a Alineamiento, el mapa ya mira a la ciudad elegida.
  const stopCities = cities(root, map)
  const opened = zones(root, map, {
    changed: finder.zone,
    searching: () => finder.searching,
    returned: finder.restore,
  })
  root.dataset.live = ''
  return () => {
    delete root.dataset.live
    opened.stop()
    stopCities()
    finder.stop()
    map.stop()
  }
}
