/**
 * En la beta cerrada la sección de comentarios llega oculta en el HTML ISR (CommentsSection):
 * visitantes y buscadores no ven nada. Aquí se pregunta a /api/me y solo con sesión se abre la
 * sección, como hace AccountSlot con el botón de la cuenta. Sin sesión, con un error o sin red,
 * sigue oculta. Devuelve si hay que cargar la isla.
 */
export async function revealForMember(
  section: { hidden: boolean },
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const response = await fetcher('/api/me', { cache: 'no-store', credentials: 'same-origin' })
    if (!response.ok) return false
    const data = (await response.json()) as { signedIn?: unknown } | null
    if (data?.signedIn !== true) return false
    section.hidden = false
    return true
  } catch {
    return false
  }
}
