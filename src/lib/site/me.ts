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

/** El último grupo del tablero al que lo sumaron sin que lo haya visto (`boardNews`, src/lib/board/store.ts). */
export type MeAdded = {
  id: string
  post: string
  /** Lo que se buscaba en el anuncio. */
  target: string
  /** Quien lo sumó. */
  name: string
  head: string | null
}
/** La última respuesta sin leer: de quién y qué dice. */
export type MeReply = MeAdded & { body: string }

/** Lo último sin ver de los intercambios de almas (`tradeNews`, src/lib/trades/news.ts). */
export type MeTrade = {
  id: string
  trade: string
  /** Qué hizo la otra persona: `offer`, `counter`, `accept`, `message`… */
  kind: string
  name: string
  head: string | null
  body: string | null
}

/** La respuesta de /api/me (`getAccount`, src/lib/members/account.ts). */
export type Me =
  /** `ended`: seguro que no hay sesión y se preguntó solo por `ta-last-method` (sessionEnded). */
  | { signedIn: false; ended?: true }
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
      /** Con «Premium terminado», cuándo se acabó: hasta entonces sus checklists se compartían. */
      sharedUntil?: number
      profiles: MeProfile[]
      /**
       * Si el miembro ya contestó el diálogo de importar en algún aparato (UX-01): con `true`,
       * ningún navegador vuelve a ofrecerlo solo (progress-sync/start.ts).
       */
      importOffered: boolean
      /**
       * Con Premium, las guías guardadas (PREM-13, PREM-14): si Torre cambió alguna desde la última
       * visita, y una clave que cambia con la lista: con ella el dispositivo sabe si sus copias
       * están al día sin pedir la lista (src/lib/offline/start.ts).
       */
      saved?: { key: string; updated: boolean }
      /**
       * El tablero de anuncios, si está encendido: en cuántas conversaciones falta algo por leer,
       * lo último de ellas, el último grupo al que lo sumaron sin verlo y el nivel de cada personaje
       * que ya lo dijo, por su id. Con `live`, lo que cambie llega sin recargar
       * (components/board/live.ts).
       */
      board?: {
        unread: number
        latest?: MeReply
        added?: MeAdded
        levels: Record<string, number>
        live?: boolean
      }
      /**
       * Los intercambios de almas, si están encendidos: en cuántos hay algo nuevo, cuántas ofertas
       * esperan respuesta y lo último sin ver.
       */
      trades?: { unread: number; turns: number; latest?: MeTrade; live?: boolean }
    }

/**
 * Dónde vive la petición: en `window`, porque el script de los anuncios (src/lib/ads/ads.ts) la
 * empieza en el <head>, antes que cualquier módulo.
 */
export const SHARED_ME_KEY = '__taMe'

type Shared = Record<string, Promise<Me | null> | undefined>
const shared = () => window as unknown as Shared

// Transición (session-hint.ts): `ta-last-method` haría preguntar en cada página a quien ya salió,
// así que se apunta un día que no había sesión. Solo si el servidor lo da por seguro (`ended`) y
// sigue sin haber indicio: si alguien entró mientras llegaba la respuesta, manda el suyo.
const HINT = /(?:^|; )ta-member=/
let seen: Promise<Me | null> | undefined

/**
 * Quién mira. `null` si no se sabe: /api/me falló, o nada indica que aquí haya habido una sesión
 * (session-hint.ts) y entonces ni se pregunta. /cuenta pregunta siempre: el servidor ya comprobó
 * la sesión para pintarla, y la respuesta repone el indicio si se perdió. Con una respuesta, una
 * página nunca pregunta dos veces, salvo tras `accountChanged`. Un fallo no se guarda: vale para
 * quien ya esperaba, y quien pregunte después (otra guía, con `next/link`) lo intenta de nuevo.
 */
export function getMe(): Promise<Me | null> {
  const asked = (shared()[SHARED_ME_KEY] ??=
    MAY_HAVE_SESSION.test(document.cookie) || location.pathname.startsWith('/cuenta')
      ? fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
          .then((response) => (response.ok ? response.json() : null))
          .catch(() => null)
      : Promise.resolve(null))
  if (asked !== seen) {
    seen = asked
    void asked.then((me) => {
      if (!me) {
        if (shared()[SHARED_ME_KEY] === asked) delete shared()[SHARED_ME_KEY]
      } else if (!me.signedIn && me.ended && !HINT.test(document.cookie)) {
        document.cookie = 'ta-member=0; Path=/; Max-Age=86400; SameSite=Lax'
      }
    })
  }
  return asked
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
