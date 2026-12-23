// El indicio de sesión (SA-12): una cookie que el navegador puede leer y que solo dice «aquí se
// inició sesión», para no preguntar a /api/me a quien nunca entró. El `1` lo pone y lo quita el
// servidor (src/lib/members/session-hint.ts); el `0`, `getMe` (me.ts). No es una comprobación y no
// lleva datos del miembro: quien la escriba a mano solo consigue que su navegador pregunte, y
// /api/me mira la sesión siempre. Este módulo va en el JavaScript de todas las páginas: nada más
// que esto.
export const SESSION_HINT_COOKIE = 'ta-member'

/**
 * Con qué cookies (`document.cookie`) se pregunta a /api/me:
 * - `ta-member=1`, el indicio, o `ta-premium=1`, la pista de Premium (premium-themes.ts): si se
 *   pintó algo de Premium, /api/me lo confirma o lo quita.
 * - Transición: `ta-last-method`, que lleva toda sesión abierta antes de que existiera el indicio.
 *   Esa cookie dura un año y sigue tras salir, así que `ta-member=0` (ya se preguntó y no había
 *   sesión) la anula. Pasados 30 días del despliegue no queda ninguna sesión sin indicio y se
 *   pueden quitar esta alternativa y el `0`.
 */
export const MAY_HAVE_SESSION =
  /(?:^|; )ta-(?:member|premium)=1|^(?!(?:.*; )?ta-member=0)(?:.*; )?ta-last-method=/
