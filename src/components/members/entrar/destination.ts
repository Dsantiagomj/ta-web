// A dónde iba quien llega a /entrar con `?next=` (DESIGN.md, «Sign-in and sign-up»): la entradilla
// lo dice con sus palabras. El destino sale de esta lista cerrada; nada del texto de la URL se
// enseña nunca, y con cualquier otra ruta queda la entradilla de siempre.

const DESTINATIONS = [
  { key: 'comentarios', matches: (_: string, hash: string) => hash === '#comentarios' },
  { key: 'tablero', matches: (path: string) => path === '/tablero' },
  { key: 'intercambios', matches: (path: string) => path === '/intercambios' },
  { key: 'juegos', matches: (path: string) => /^\/juegos(\/|$)/.test(path) },
  { key: 'grupo', matches: (path: string) => /^\/grupo\/[^/]+$/.test(path) },
  { key: 'guardadas', matches: (path: string) => path === '/guardadas' },
  {
    key: 'cuenta',
    // La bienvenida no: quien va a ella acaba de crear la cuenta.
    matches: (path: string) =>
      path === '/cuenta' || /^\/cuenta\/(perfil|personaje|suscripcion|privacidad)$/.test(path),
  },
] as const satisfies { key: string; matches: (path: string, hash: string) => boolean }[]

export type Destination = (typeof DESTINATIONS)[number]['key']

/** El destino conocido de una ruta que ya pasó por `safeNextPath`, o null. */
export function destinationOf(next: string): Destination | null {
  const [path, hash] = next.split('#')
  return (
    DESTINATIONS.find(({ matches }) => matches(path!.split('?')[0]!, hash ? `#${hash}` : ''))
      ?.key ?? null
  )
}
