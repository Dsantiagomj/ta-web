// Quién pone y quita el indicio de sesión (SA-12, src/lib/site/session-hint.ts), siempre en la
// respuesta del servidor: Safari recorta a 7 días las cookies que escribe un script.
// - /api/auth/*: la respuesta que abre una sesión, por la vía que sea (correo, el enlace de
//   verificación, Google, Discord), lo pone; la que la cierra lo quita.
// - /api/me: con sesión lo pone o lo renueva, y así lo recibe quien ya estaba dentro antes de que
//   existiera; sin sesión (caducó, la cerraron desde otro aparato, la cookie quedó sola) lo quita.
// No decide nada: la sesión la comprueba `getViewer` en cada petición.
import { SESSION_HINT_COOKIE } from '../site/session-hint'

/**
 * Un año: tiene que durar más que la sesión (30 días que se renuevan). Si caducara antes o a la
 * vez, nadie preguntaría a /api/me y un miembro parecería desconectado, o la pista de Premium y
 * las copias sin conexión de una sesión caducada no se borrarían nunca.
 */
const MAX_AGE_SECONDS = 365 * 24 * 60 * 60
/** Cuánto vale «ya se preguntó y no había sesión» (`ta-member=0`). */
const ASKED_MAX_AGE_SECONDS = 24 * 60 * 60

const line = (value: string, maxAge: number, secure = false) =>
  `${SESSION_HINT_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure ? '; Secure' : ''}`

/** La línea `Set-Cookie` que quita el indicio. */
export const HINT_OFF = line('', 0)

// `MEMBER_SESSION_COOKIE` (auth.ts), escrita aquí para no cargar Better Auth; la prueba
// session-hint.test.ts comprueba el nombre.
const SESSION_LINE = /^(__Secure-)?ta-session=([^;]*)/

/** El indicio que toca a una respuesta de Better Auth con estos `Set-Cookie`; `null`, ninguno. */
export function hintFromAuth(setCookies: string[]): string | null {
  const last = setCookies.filter((cookie) => SESSION_LINE.test(cookie)).at(-1)
  if (!last) return null
  const [, secure, value] = SESSION_LINE.exec(last)!
  const closed = !value || /;\s*Max-Age=0(?:;|$)/i.test(last)
  return closed ? HINT_OFF : line('1', MAX_AGE_SECONDS, !!secure)
}

/**
 * El indicio que toca a una respuesta de /api/me; `null`, ninguno. En la beta, «sin sesión» con la
 * cookie de sesión puesta no es seguro: también lo dice la lista del panel cuando no se pudo leer
 * (beta-testers.ts). No se toca, y la página siguiente vuelve a preguntar.
 */
export function hintFromMe(
  cookieHeader: string | null,
  signedIn: boolean,
  beta = false,
): string | null {
  const has = (name: string) => new RegExp(`(?:^|; ?)${name}=`).test(cookieHeader ?? '')
  if (signedIn) return line('1', MAX_AGE_SECONDS, has('__Secure-ta-session'))
  if (beta && (has('ta-session') || has('__Secure-ta-session'))) return null
  // Transición: `ta-last-method` haría preguntar en cada página a quien ya salió.
  if (has('ta-last-method')) return line('0', ASKED_MAX_AGE_SECONDS)
  return has(SESSION_HINT_COOKIE) ? HINT_OFF : null
}
