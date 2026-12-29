// La cabeza del personaje como imagen de la cuenta: una imagen del juego de 64px que se pinta a
// su tamaño, sin recortarla como una foto. La usan /cuenta y el botón de cuenta de la cabecera.

/** Si la imagen de la cuenta es la cabeza del personaje. */
export function isCharacterHead(avatar: string | null): boolean {
  return avatar?.startsWith('/img/game/cabezas/') ?? false
}

/** Las clases que DofusDB aún no dibuja de cuerpo entero (scripts/build-class-figures.ts). */
const NO_FIGURE = ['beliade']

/** El personaje de cuerpo entero, por su cabeza: `null` sin clase, o si no hay figura de la suya. */
export function characterFigure(head: string | null): string | null {
  const name = isCharacterHead(head) && head?.match(/\/((\w+)-(?:hombre|mujer))\.webp$/)
  return name && !NO_FIGURE.includes(name[2]) ? `/img/game/cuerpos/${name[1]}.avif` : null
}
