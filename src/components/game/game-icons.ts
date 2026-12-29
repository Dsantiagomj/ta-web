// Los iconos fijos del juego que usa la cabecera de la guía (DESIGN.md, Game icons): son
// archivos del juego originales, convertidos a WebP sin pérdida y guardados en
// public/img/game. Nunca copias de otras webs de fans. Se pintan a su tamaño o más
// pequeños, nunca ampliados más allá de su archivo.
//
// | Icono   | Archivo del juego                                                  | Tamaño |
// | combate | statistics/2x/21-96.png (estadísticas del cliente, Dofus 3)        | 96px   |
// | kamas   | statistics/2x/78-96.png (estadísticas del cliente, Dofus 3)        | 96px   |
// | misión  | icon_quests.png de dofusdb.fr/icons (interfaz de Dofus)            | 70px   |
// | xp      | ui/guidebook/feature_494-24.png (guía del juego, Dofus 3)          | 24px   |
// | logro   | misc/guildrank/87-28.png (rangos de gremio, Dofus 3)               | 28px   |
// | bolsa   | ui/guidebook/feature_139-24.png (guía del juego, Dofus 3)          | 24px   |
// | mazmorra| jefes/crunchidor.webp: el Crunchidor de DofusDB, el arte de Mazmorras  | 120px  |
//
// Los de Dofus 3 salen de las exportaciones del cliente de dofusdude/dofus3-main
// (versión 3.7.13.17): statistics_images_96, ui_guidebook_images y misc_images. La flecha
// de XP, la bolsa del inventario y el trofeo solo existen a 24 y 28px: se pintan a ese
// tamaño, sin ampliar.
//
// Los iconos de los objetivos de misión de las checklists son los que eligió la checklist
// antigua (OBJ_ICONS de silvestre-checklist): iconos de objetos del juego de DofusDB, de
// 128px reducidos a 64px. El de combate es el de arriba.
//
// Los de los prerrequisitos de las checklists son los de la checklist antigua: los oficios, de
// job_images_64 de dofusdude/dofus3-main (versión 3.7.10.10), a 64px; los hechizos, de DofusDB
// (sort_12461, sort_11763 y sort_11775), de 96px reducidos a 64px.
//
// Las piedras de alma son los iconos de sus objetos en DofusDB (items/83019 a 83023), de 128px
// reducidos a 64px.
//
// El tablero de anuncios (tablero.webp, src/components/board/BoardSlots.tsx) es el icono 24055 de
// los objetos de DofusDB, de 128px reducido a 64px.
//
// Los recursos recolectables son el icono que eligió la checklist antigua (items/164832 de
// DofusDB), de 128px reducido a 64px.
//
// Los iconos de objetos que dicen DofusDB son los mismos que publica dofusdude
// (items_images_128, versión 3.8.4.9): uno nuevo se saca de ahí.

import type { PrerequisiteJob, PrerequisiteSpell } from '@/lib/checklists/prerequisite-card'
import type { SoulStoneId } from '@/lib/checklists/soul-stones'
import type { QuestObjectiveKind } from '@/lib/dofusdb/types'

export type GameIconName = 'combat' | 'kamas' | 'quest' | 'xp' | 'achievement' | 'bag' | 'dungeon'

export interface GameIconFile {
  src: string
  /** El tamaño del archivo, que es el máximo al que se pinta. */
  size: number
}

export const GAME_ICONS: Record<GameIconName, GameIconFile> = {
  combat: { src: '/img/game/combate.webp', size: 96 },
  kamas: { src: '/img/game/kamas.webp', size: 96 },
  quest: { src: '/img/game/mision.webp', size: 70 },
  xp: { src: '/img/game/xp.webp', size: 24 },
  achievement: { src: '/img/game/logro.webp', size: 28 },
  bag: { src: '/img/game/bolsa.webp', size: 24 },
  // El mismo jefe que ilustra Mazmorras en la cabecera (site/nav.ts): 120 × 144px.
  dungeon: { src: '/img/game/jefes/crunchidor.webp', size: 120 },
}

/** El avatar de Torre en la portada: 144px. */
export const TORRE_AVATAR = { src: '/img/torre/avatar.webp', size: 144 }

/** Torre recortado, para asomarse por encima de su bocadillo. */
export const TORRE_CUTOUT = { src: '/img/torre/recorte.webp', size: 272 }

/** El icono de cada clase de objetivo de misión, en las checklists. */
export const OBJECTIVE_ICONS: Record<QuestObjectiveKind, GameIconFile> = {
  npc: { src: '/img/game/objetivos/npc.webp', size: 64 },
  bring: { src: '/img/game/objetivos/bring.webp', size: 64 },
  // La checklist antigua pintaba igual enseñar y entregar: el mismo icono.
  show: { src: '/img/game/objetivos/bring.webp', size: 64 },
  map: { src: '/img/game/objetivos/map.webp', size: 64 },
  craft: { src: '/img/game/objetivos/craft.webp', size: 64 },
  free: { src: '/img/game/objetivos/free.webp', size: 64 },
  fight: { src: '/img/game/combate.webp', size: 96 },
}

const stone = (file: SoulStoneId): GameIconFile => ({
  src: `/img/game/piedras-de-alma/${file}.webp`,
  size: 64,
})

/** El icono de cada piedra de alma, en los pasos de las checklists que capturan un jefe. */
export const STONE_ICONS: Record<SoulStoneId, GameIconFile> = {
  pequena: stone('pequena'),
  mediana: stone('mediana'),
  grande: stone('grande'),
  enorme: stone('enorme'),
  gigantesca: stone('gigantesca'),
}

const job = (file: string): GameIconFile => ({ src: `/img/game/oficios/${file}.webp`, size: 64 })

/** El icono de cada oficio que nombran los prerrequisitos de las checklists. */
export const JOB_ICONS: Record<PrerequisiteJob, GameIconFile> = {
  fabricante: job('fabricante'),
  escultor: job('escultor'),
  ganadero: job('ganadero'),
  manitas: job('manitas'),
  minero: job('minero'),
  alquimista: job('alquimista'),
  campesino: job('campesino'),
  leñador: job('lenador'),
  pescador: job('pescador'),
  herrero: job('herrero'),
  sastre: job('sastre'),
  joyero: job('joyero'),
}

const spell = (file: string): GameIconFile => ({ src: `/img/game/hechizos/${file}.webp`, size: 64 })

/** El icono de cada hechizo que nombran los prerrequisitos de las checklists. */
export const SPELL_ICONS: Record<PrerequisiteSpell, GameIconFile> = {
  'captura de almas': spell('captura-de-almas'),
  llamilla: spell('llamilla'),
  'zanahowia sabwosa': spell('zanahowia-sabwosa'),
}

/** El icono de lo que pide un paso y no es un objeto de DofusDB, por su texto en minúsculas. */
const LABEL_ICONS: Record<string, GameIconFile> = {
  kama: GAME_ICONS.kamas,
  'captura de almas': SPELL_ICONS['captura de almas'],
  'recursos recolectables de los reinos de tinta y papel': {
    src: '/img/game/recolectables.webp',
    size: 64,
  },
}

/** El icono de una fila de texto: el suyo o, en las almas, la piedra que captura cualquiera. */
export const labelIcon = (name: string, category: string | null): GameIconFile | undefined =>
  LABEL_ICONS[name.toLocaleLowerCase('es')] ??
  (category === 'souls' ? STONE_ICONS.gigantesca : undefined)
