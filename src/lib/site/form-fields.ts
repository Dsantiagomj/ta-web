// Los campos de los formularios de la cuenta solo van a la API, que los lee del cuerpo. Aquí se
// decide qué hace el proxy con una petición de página que los trae por otro camino.

/** Las páginas con formularios de la cuenta. */
const ACCOUNT_PATHS = ['/entrar', '/cuenta', '/grupo'] as const

/** Los que ninguna página lee de su dirección. */
const NEVER_IN_ADDRESS = ['password', 'password2'] as const
/** Los que tampoco lee ninguna página de la cuenta. */
const NEVER_IN_ACCOUNT = ['email', 'acceptTerms', 'profile'] as const

const inAccount = (pathname: string) =>
  ACCOUNT_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))

/** La consulta sin los campos de los formularios, o `null` si no traía ninguno. */
function cleanSearch(pathname: string, search: string): string | null {
  const params = new URLSearchParams(search)
  const extra = [...NEVER_IN_ADDRESS, ...(inAccount(pathname) ? NEVER_IN_ACCOUNT : [])].filter(
    (name) => params.has(name),
  )
  if (extra.length === 0) return null
  for (const name of extra) params.delete(name)
  return params.toString()
}

type PageRequest = { method: string; pathname: string; search: string; action: boolean }

/**
 * A dónde mandar una petición de página que trae campos de un formulario, o `null` si sigue como
 * viene. `action` dice si es una acción de servidor de Next, que sí va a la página.
 *
 * - Un POST a una página de la cuenta vuelve a la misma con un 303: la página no lee cuerpos.
 * - Una dirección con campos que no son suyos pasa a la misma sin ellos (307).
 */
export function formFieldsRedirect(
  { method, pathname, search, action }: PageRequest,
  site: string,
): { to: URL; status: 303 | 307 } | null {
  const clean = cleanSearch(pathname, search)
  const posted = method === 'POST' && !action && inAccount(pathname)
  if (clean === null && !posted) return null
  const to = new URL(site)
  to.pathname = pathname
  to.search = clean ?? search
  return { to, status: posted ? 303 : 307 }
}
