import { MAY_HAVE_SESSION } from './session-hint'

// La única fuente de sesión del navegador (SA-41): lo que /api/me dice de quien mira, pedido una
// sola vez por carga de página. Va en el JavaScript de todas las páginas (AccountSlot), así que es
// mínimo y no importa nada de src/lib/members.

/** Un personaje del miembro, como lo da /api/me. */
export type MeProfile = {
  id: string
  name: string
  isDefault: boolean
  breedId: number | null
  gender: 'm' | 'f' | null
  server: string | null
  /** La cabeza de su clase y sexo; sin clase, `null`. */
  head: string | null
  /**
   * Sin Premium (nunca lo tuvo o se le venció), solo el primero que se creó se escribe: los
   * demás se ven pero no guardan progreso (S23; `canWriteProfile` lo hace cumplir).
   */
  readOnly: boolean
}

/** La respuesta de /api/me (`getAccount`, src/lib/members/account.ts). */
export type Me =
  | { signedIn: false }
  | {
      signedIn: true
      name: string
      email: string
      /** La imagen subida; si no hay, la cabeza del personaje; si no, la del proveedor. */
      avatar: string | null
      /** Si `avatar` es una imagen que subió el miembro (y se puede quitar). */
      avatarUploaded: boolean
      /** Cuándo se creó la cuenta (ISO 8601), para «Miembro desde…». */
      memberSince: string
      premium: boolean
      /** «Cuenta gratis», «Premium» o «Premium terminado». */
      plan: 'free' | 'premium' | 'lapsed'
      profiles: MeProfile[]
      /**
       * Si el miembro ya contestó el diálogo de importar en algún aparato (UX-01): con `true`,
       * ningún navegador vuelve a ofrecerlo solo (progress-sync/start.ts).
       */
      importOffered: boolean
    }

/**
 * Dónde vive la petición: en `window`, porque el script de los anuncios (src/lib/ads/ads.ts) la
 * empieza en el <head>, antes que cualquier módulo.
 */
export const SHARED_ME_KEY = '__taMe'

type Shared = Record<string, Promise<Me | null> | undefined>
const shared = () => window as unknown as Shared

/**
 * Quién mira. `null` si no se sabe: /api/me falló, o nada indica que aquí haya habido una sesión
 * (session-hint.ts) y entonces ni se pregunta. /cuenta pregunta siempre: el servidor ya comprobó
 * la sesión para pintarla, y la respuesta repone el indicio si se perdió. Un fallo también se
 * guarda: una página nunca pregunta dos veces, salvo tras `accountChanged`.
 */
export function getMe(): Promise<Me | null> {
  return (shared()[SHARED_ME_KEY] ??=
    MAY_HAVE_SESSION.test(document.cookie) || location.pathname.startsWith('/cuenta')
      ? fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
          .then((response) => (response.ok ? response.json() : null))
          .catch(() => null)
      : Promise.resolve(null))
}

const CHANGED = 'ta:cuenta'

/** Avisa cuando la cuenta cambia; `getMe` ya da la respuesta nueva. Devuelve cómo dejarlo. */
export function subscribe(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener)
  return () => window.removeEventListener(CHANGED, listener)
}

/** La cuenta cambió (la imagen o el personaje, en /cuenta): lo guardado ya no vale. */
export function accountChanged(): void {
  delete shared()[SHARED_ME_KEY]
  window.dispatchEvent(new Event(CHANGED))
}
