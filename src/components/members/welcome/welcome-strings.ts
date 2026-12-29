// Lo que dice Torrente-Arcano en la primera vez (/cuenta/bienvenida).
export const welcomeStrings = {
  who: 'Este es tu merkasako. ¿Con quién juegas?',
  /** Donde la sala es estrecha. */
  whoShort: '¿Con quién juegas?',
  name: '¿Y cómo se llama?',
  hello: (name: string) => `¡Hola, ${name}!`,
  offer: 'Trae lo que ya hiciste.',
} as const
