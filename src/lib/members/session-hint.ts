// Quién pone y quita el indicio de sesión (SA-12, src/lib/site/session-hint.ts), siempre en la
// respuesta del servidor: Safari recorta a 7 días las cookies que escribe un script.
// - /api/auth/*: la respuesta que abre una sesión, por la vía que sea (correo, el enlace de
//   verificación, Google, Discord), lo pone; la que la cierra lo quita.
// - /api/me: con sesión lo pone o lo renueva, y así lo recibe quien ya estaba dentro antes de que
//   existiera; sin sesión (caducó, la cerraron desde otro aparato, la cookie quedó sola) lo quita.
//   Nunca escribe el `0`: una respuesta lenta pisaría el indicio de una sesión abierta entretanto.
//   Eso lo hace `getMe` en el navegador, que ve la cookie en ese momento, cuando la respuesta trae
//   `ended` (`sessionEnded`).
// No decide nada: la sesión la comprueba `getViewer` en cada petición.
import { SESSION_HINT_COOKIE } from '../site/session-hint'

/**
 * Un año: tiene que durar más que la sesión (30 días que se renuevan). Si caducara antes o a la
 * vez, nadie preguntaría a /api/me y un miembro parecería desconectado, o la pista de Premium y
 * las copias sin conexión de una sesión caducada no se borrarían nunca.
 */
const MAX_AGE_SECONDS = 365 * 24 * 60 * 60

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

const has = (cookieHeader: string | null, name: string) =>
  new RegExp(`(?:^|; ?)${name}=`).test(cookieHeader ?? '')

/**
 * En la beta, «sin sesión» con la cookie de sesión puesta no es seguro: también lo dice la lista
 * del panel cuando no se pudo leer (beta-testers.ts). No se apunta nada, y la página siguiente
 * vuelve a preguntar.
 */
const unsure = (cookieHeader: string | null, beta: boolean) =>
  beta && (has(cookieHeader, 'ta-session') || has(cookieHeader, '__Secure-ta-session'))

/** El indicio que toca a una respuesta de /api/me; `null`, ninguno. */
export function hintFromMe(
  cookieHeader: string | null,
  signedIn: boolean,
  beta = false,
): string | null {
  if (signedIn) return line('1', MAX_AGE_SECONDS, has(cookieHeader, '__Secure-ta-session'))
  if (unsure(cookieHeader, beta)) return null
  return /(?:^|; ?)ta-member=1/.test(cookieHeader ?? '') ? HINT_OFF : null
}

/**
 * Transición (src/lib/site/session-hint.ts): si un «sin sesión» de /api/me es seguro y se preguntó
 * solo por `ta-last-method`. El navegador apunta entonces el `0` y no pregunta en cada página. Lo
 * decide el servidor porque ve las cookies con las que se preguntó, no las de cuando llega.
 */
export function sessionEnded(cookieHeader: string | null, beta = false): boolean {
  return (
    has(cookieHeader, 'ta-last-method') &&
    !has(cookieHeader, SESSION_HINT_COOKIE) &&
    !unsure(cookieHeader, beta)
  )
}
