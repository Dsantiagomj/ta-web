// Lo que mueve a las secciones de debajo de las checklists, por su marca data-home: baja entero
// cuando la primera se acerca a la pantalla (HomeIsland.tsx).
import { start as perks } from './perks/perks-ui'
import { start as signup } from './signup/signup-ui'
import { start as tools } from './tools/tools-ui'
import { start as tour } from './tour/tour-ui'
import { start as world } from './world/world-ui'

export const SECTIONS: Partial<Record<string, (section: HTMLElement) => () => void>> = {
  tools,
  perks,
  world,
  tour,
  signup,
}
