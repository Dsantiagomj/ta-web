// Las versiones de los datos del juego que publica dofusdude en GitHub
// (https://github.com/dofusdude/dofus3-main/releases): los archivos del cliente de Dofus en
// JSON. El fetch y la pausa se inyectan para que las pruebas nunca salgan a la red.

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
] as const
export type GameFile = (typeof GAME_FILES)[number]

export interface DofusdudeClient {
  /**
   * La versión más nueva que trae todos los archivos. Alguna se publica a medias: la 3.8.3.7
   * salió con 15 de 127, sin las misiones.
   */
  latestVersion(): Promise<string>
  /** Un archivo de una versión, entero y sin leer. */
  file(version: string, name: GameFile): Promise<Uint8Array>
}

export interface DofusdudeClientOptions {
  fetch?: (url: string, init?: RequestInit) => Promise<Response>
  sleep?: (ms: number) => Promise<void>
  /** Una línea por reintento y por versión incompleta; por defecto, nada. */
  log?: (message: string) => void
}

const REPOSITORY = 'https://github.com/dofusdude/dofus3-main'
const USER_AGENT = 'ta-web/datos-del-juego'
// Los cortes de red, los 429 y los 5xx suelen pasar solos: hasta 6 reintentos, con esperas de
// 1 s a 32 s, un minuto en total. Nadie espera delante del refresco.
const RETRIES = 6
const FIRST_RETRY_MS = 1_000
// El mayor de los archivos (monsters.json) ronda los 70 MB.
const TIMEOUT_MS = 180_000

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

  /** La respuesta con su cuerpo ya leído, o null si no existe (404). */
  async function request(url: string, method: 'GET' | 'HEAD' = 'GET'): Promise<Uint8Array | null> {
    for (let attempt = 0; ; attempt += 1) {
      let failure: string
      let retry = true
      try {
        const response = await fetch(url, {
          method,
          headers: { 'User-Agent': USER_AGENT },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        // El cuerpo también llega por la red: se lee dentro del intento.
        if (response.ok) return new Uint8Array(await response.arrayBuffer())
        if (response.status === 404) return null
        failure = `GitHub respondió ${response.status} en ${url}`
        retry = response.status === 429 || response.status >= 500
      } catch (error) {
        failure = `GitHub no respondió en ${url}: ${describeError(error)}`
      }
      if (!retry || attempt === RETRIES) throw new Error(failure)
      const delay = FIRST_RETRY_MS * 2 ** attempt
      log(`${failure}; reintento ${attempt + 1} de ${RETRIES} en ${delay / 1000} s`)
      await sleep(delay)
    }
  }

  const fileUrl = (version: string, name: GameFile) =>
    `${REPOSITORY}/releases/download/${version}/${name}.json`

  return {
    async latestVersion() {
      // El feed y no la API de GitHub: sin cuenta, la API admite 60 peticiones por hora y por
      // IP, y la IP de salida de Railway es compartida. Trae las 10 últimas, de nueva a vieja.
      const feed = new TextDecoder().decode(
        (await request(`${REPOSITORY}/releases.atom`)) ?? undefined,
      )
      const versions = [...feed.matchAll(/\/releases\/tag\/([\w.-]+)"/g)].map((match) => match[1]!)
      for (const version of versions) {
        const present = await Promise.all(
          GAME_FILES.map(async (name) => (await request(fileUrl(version, name), 'HEAD')) !== null),
        )
        const missing = GAME_FILES.filter((_, index) => !present[index])
        if (missing.length === 0) return version
        log(`La versión ${version} de dofusdude está incompleta (falta ${missing.join(', ')})`)
      }
      throw new Error('dofusdude no tiene ninguna versión completa entre las últimas')
    },

    async file(version, name) {
      const body = await request(fileUrl(version, name))
      if (!body) throw new Error(`GitHub respondió 404: falta ${name}.json en la ${version}`)
      return body
    },
  }
}
