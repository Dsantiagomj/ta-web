import type { BonusGroup } from './bonus-groups'

// El dibujo del juego de cada tipo de bonus, en public/img/game/.
const ICONS: Record<BonusGroup, string> = {
  xp: 'xp',
  botin: 'bolsa',
  retos: 'combate',
  recoleccion: 'recolectables',
  oficios: 'oficios/fabricante',
  misiones: 'mision',
  cria: 'oficios/ganadero',
  koliseo: 'logro',
  especial: 'dofus/dolmanax',
}
export const bonusIcon = (group: BonusGroup) => `/img/game/${ICONS[group]}.webp`
