// La cabeza del personaje como imagen de la cuenta: una imagen del juego de 64px que se pinta a
// su tamaño, sin recortarla como una foto. La usan /cuenta y el botón de cuenta de la cabecera.

/** Si la imagen de la cuenta es la cabeza del personaje. */
export function isCharacterHead(avatar: string | null): boolean {
  return avatar?.startsWith('/img/game/cabezas/') ?? false
}
