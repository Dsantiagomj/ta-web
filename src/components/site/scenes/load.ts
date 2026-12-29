import { onDemand } from '@/lib/site/on-demand'

// Las escenas de la cabecera (scenes-ui.ts) se cargan la primera vez que el ratón o el foco llegan
// a la barra, o al abrir el menú del móvil o la cuenta: no pesan en ninguna página.
const scenes = onDemand(() =>
  import('./scenes-ui').then((ui) => {
    ui.start(document.querySelector<HTMLElement>('[data-site-header]')!)
    return ui
  }),
)

export const loadScenes = scenes.load

/** Cierra la escena abierta, si la hay. */
export const closeScene = () => scenes.now?.close()
