// Las versiones de los datos del juego que publica dofusdude en GitHub
// (https://github.com/dofusdude/dofus3-main/releases): los archivos del cliente de Dofus en
// JSON y sus iconos. El fetch y la pausa se inyectan para que las pruebas nunca salgan a la red.
import type { GameImageKind } from '../dofusdb/game-images'
import { tarFiles } from './tar-files'

/** Los archivos que lee el refresco; una versión sin alguno de ellos no sirve. */
export const GAME_FILES = [
  'es',
  'quests',
  'quest_steps',
  'quest_objectives',
  'quest_step_rewards',
  'recipes',
  'maps_information',
  'npcs',
  'items',
  'item_types',
  'monsters',
  'dungeons',
  'subareas',
  'areas',
  'achievements',
  'achievement_objectives',
  'achievement_rewards',
  'achievement_categories',
  'MAPPED_ALMANAX',
] as const
export type GameFile = (typeof GAME_FILES)[number]

/** El .tar.gz de cada clase de icono; sus archivos se llaman `…/47037-128.png`. */
const IMAGE_ARCHIVES: Record<GameImageKind, string> = {
  item: 'items_images_128',
  monster: 'monster_images_128',
  achievement: 'achievement_images',
}
const IMAGE_FILE = /\/(\d+)-\d+\.png$/

export interface DofusdudeClient {
  /**
   * La versión más nueva que trae todos los archivos. Alguna se publica a medias: la 3.8.3.7
   * salió con 15 de 127, sin las misiones.
   */
  latestVersion(): Promise<string>
  /** Un archivo de una versión, entero y sin leer. */
  file(version: string, name: GameFile): Promise<Uint8Array>
  /** Los iconos de una versión con esos IDs; los que no trae faltan en el resultado. */
  images(version: string, kind: GameImageKind, ids: number[]): Promise<Map<number, Buffer>>
}

export interface DofusdudeClientOptions {
  fetch?: (url: string, init?: RequestInit) => Promise<Response>
  sleep?: (ms: number) => Promise<void>
  /** Cuántas veces se reintenta; por defecto, las del refresco, donde nadie espera. */
  retries?: number
  /** Una línea por reintento y por versión incompleta; por defecto, nada. */
  log?: (message: string) => void
}

const REPOSITORY = 'https://github.com/dofusdude/dofus3-main'
const USER_AGENT = 'ta-web/datos-del-juego'
// Los cortes de red, los 429 y los 5xx suelen pasar solos: hasta 6 reintentos, con esperas de
// 1 s a 32 s, un minuto en total.
const DEFAULT_RETRIES = 6
const FIRST_RETRY_MS = 1_000
// El mayor de los archivos (monsters.json) ronda los 70 MB.
const TIMEOUT_MS = 180_000
// Los iconos de los objetos, 168 MB.
const ARCHIVE_TIMEOUT_MS = 600_000

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  const cause = error.cause instanceof Error ? ` (${error.cause.message})` : ''
  return `${error.message}${cause}`
}

export function createDofusdudeClient(options: DofusdudeClientOptions = {}): DofusdudeClient {
  const fetch = options.fetch ?? globalThis.fetch
  const sleep = options.sleep ?? wait
  const log = options.log ?? (() => {})
  const retries = options.retries ?? DEFAULT_RETRIES

  /** Lo que `read` saca de la respuesta, o null si no existe (404). */
  async function request<T>(
    url: string,
    read: (response: Response) => Promise<T>,
    { method = 'GET', timeout = TIMEOUT_MS }: { method?: 'GET' | 'HEAD'; timeout?: number } = {},
  ): Promise<T | null> {
    for (let attempt = 0; ; attempt += 1) {
      let failure: string
      let retry = true
      try {
        const response = await fetch(url, {
          method,
          headers: { 'User-Agent': USER_AGENT },
          signal: AbortSignal.timeout(timeout),
        })
        // El cuerpo también llega por la red: se lee dentro del intento.
        if (response.ok) return await read(response)
        if (response.status === 404) return null
        failure = `GitHub respondió ${response.status} en ${url}`
        retry = response.status === 429 || response.status >= 500
      } catch (error) {
        failure = `GitHub no respondió en ${url}: ${describeError(error)}`
      }
      if (!retry || attempt === retries) throw new Error(failure)
      const delay = FIRST_RETRY_MS * 2 ** attempt
      log(`${failure}; reintento ${attempt + 1} de ${retries} en ${delay / 1000} s`)
      await sleep(delay)
    }
  }

  const readBytes = async (response: Response) => new Uint8Array(await response.arrayBuffer())
  const assetUrl = (version: string, asset: string) =>
    `${REPOSITORY}/releases/download/${version}/${asset}`
  const exists = async (url: string) =>
    (await request(url, async () => true, { method: 'HEAD' })) !== null

  return {
    async latestVersion() {
      // El feed y no la API de GitHub: sin cuenta, la API admite 60 peticiones por hora y por
      // IP, y la IP de salida de Railway es compartida. Trae las 10 últimas, de nueva a vieja.
      const feed = new TextDecoder().decode(
        (await request(`${REPOSITORY}/releases.atom`, readBytes)) ?? undefined,
      )
      const versions = [...feed.matchAll(/\/releases\/tag\/([\w.-]+)"/g)].map((match) => match[1]!)
      for (const version of versions) {
        const present = await Promise.all(
          GAME_FILES.map((name) => exists(assetUrl(version, `${name}.json`))),
        )
        const missing = GAME_FILES.filter((_, index) => !present[index])
        if (missing.length === 0) return version
        log(`La versión ${version} de dofusdude está incompleta (falta ${missing.join(', ')})`)
      }
      throw new Error('dofusdude no tiene ninguna versión completa entre las últimas')
    },

    async file(version, name) {
      const body = await request(assetUrl(version, `${name}.json`), readBytes)
      if (!body) throw new Error(`GitHub respondió 404: falta ${name}.json en la ${version}`)
      return body
    },

    async images(version, kind, ids) {
      const wanted = new Set(ids)
      const idOf = (name: string) => Number(IMAGE_FILE.exec(name)?.[1])
      const asset = `${IMAGE_ARCHIVES[kind]}.tar.gz`
      const images = await request(
        assetUrl(version, asset),
        async (response) => {
          const found = new Map<number, Buffer>()
          const tar = response.body!.pipeThrough(
            new DecompressionStream('gzip'),
          ) as unknown as AsyncIterable<Uint8Array>
          for await (const { name, data } of tarFiles(tar, (name) => wanted.has(idOf(name)))) {
            found.set(idOf(name), data)
          }
          return found
        },
        { timeout: ARCHIVE_TIMEOUT_MS },
      )
      if (!images) throw new Error(`GitHub respondió 404: falta ${asset} en la ${version}`)
      return images
    },
  }
}
