import type { ImageAsset } from '@/components/ui/types'

/** Un objeto del juego tal como lo pintan las páginas: nombre y, si ya se importó, su icono. */
export interface GameItem {
  name: string
  icon?: ImageAsset
}

export interface Monster extends GameItem {
  level?: number
}

export interface Quantity<T> {
  item: T
  quantity: number
}

/**
 * Un objeto de Recompensas. Sin cantidad cuando lo nombra una nota que no la dice; detail es
 * lo que la nota decía entre paréntesis; href, la página publicada que se llama como el objeto.
 */
export interface RewardItem {
  item: GameItem
  quantity?: number
  detail?: string
  href?: string
}

export interface Achievement {
  name: string
  href: string
  icon?: ImageAsset
}
