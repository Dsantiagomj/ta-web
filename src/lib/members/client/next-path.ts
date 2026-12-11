// El destino de vuelta tras entrar (`?next=`). Solo se acepta una ruta del propio sitio: nada
// de otro origen, de `//host`, de esquemas ni de barras invertidas, para que /entrar no sirva
// de redirección abierta. Sin dependencias: lo usan tanto el servidor como las islas del cliente.

const DEFAULT_NEXT = '/cuenta'

/**
 * `value` si es una ruta relativa segura del sitio; si no, `fallback`. Una ruta que apunta a
 * /entrar también cae en `fallback`: volver allí sería un bucle.
 */
export function safeNextPath(value: string | null | undefined, fallback = DEFAULT_NEXT): string {
  if (!value || !value.startsWith('/')) return fallback
  // Barra invertida, controles y espacios: los navegadores los normalizan a otra cosa.
  if (/[\\\u0000- \u007f]/.test(value)) return fallback
  let decoded: string
  try {
    decoded = decodeURIComponent(value)
  } catch {
    return fallback
  }
  // Controles escritos con %0A, %09…: quien decodifique el destino más tarde los vería crudos.
  if (/[\u0000-\u001f\u007f]/.test(decoded)) return fallback
  // `//host` y `/\host` (también escritos con %2F o %5C) son del origen que se escriba después.
  if (decoded.startsWith('//') || /^\/[\\/]/.test(decoded) || decoded.includes('\\'))
    return fallback
  const path = value.split(/[?#]/)[0]!
  if (path === '/entrar' || path.startsWith('/entrar/')) return fallback
  return value
}

/** `/entrar` con el destino al que volver, o `/entrar` a secas si el destino no es seguro. */
export function entrarHref(next: string | null | undefined): string {
  const safe = safeNextPath(next, '')
  return safe ? `/entrar?next=${encodeURIComponent(safe)}` : '/entrar'
}
