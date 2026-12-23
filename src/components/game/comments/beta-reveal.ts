import { type Me, getMe } from '@/lib/site/me'

/**
 * En la beta cerrada la sección de comentarios llega oculta en el HTML ISR (CommentsSection):
 * visitantes y buscadores no ven nada. Aquí se mira la sesión de la página (`getMe`, la misma
 * respuesta que usa la cabecera) y solo con ella se abre la sección. Sin sesión, con un error o
 * sin red, sigue oculta. Devuelve si hay que cargar la isla.
 */
export async function revealForMember(
  section: { hidden: boolean },
  ask: () => Promise<Me | null> = getMe,
): Promise<boolean> {
  if (!(await ask())?.signedIn) return false
  section.hidden = false
  return true
}
