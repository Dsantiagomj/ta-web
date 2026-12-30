// La cabeza del personaje como imagen de la cuenta: una imagen del juego de 64px que se pinta a
// su tamaño, sin recortarla como una foto. La usan /cuenta y el botón de cuenta de la cabecera.

/** Dónde están las cabezas de las clases. */
export const CHARACTER_HEADS = '/img/game/cabezas/'

/** Si la imagen de la cuenta es la cabeza del personaje. */
export function isCharacterHead(avatar: string | null): boolean {
  return avatar?.startsWith(CHARACTER_HEADS) ?? false
}

/** El personaje de cuerpo entero (scripts/build-class-figures.ts), por su cabeza: `null` sin clase. */
export function characterFigure(head: string | null): string | null {
  const name = isCharacterHead(head) && head?.match(/\/(\w+-(?:hombre|mujer))\.webp$/)
  return name ? `/img/game/cuerpos/${name[1]}.avif` : null
}
