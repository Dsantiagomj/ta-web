// Dónde guarda Next las páginas (ISR), las rutas guardadas (/og) y la caché de datos
// (unstable_cache): en la memoria del proceso, comprimidas y con un tope
// (docs/agents/nextjs.md, Page storage). Es el `cacheHandler` de next.config.ts.
//
// Las últimas usadas siguen además sin comprimir: abrirlas en cada visita gasta 2 ms de procesador.
//
// Es el manejador de Next con otro almacén: las etiquetas que caducan, lo «stale» y los archivos
// que deja el build siguen siendo su código. Lo que cambia es su LRU en memoria
// (`FileSystemCache.memoryCache`), que guarda los valores sin comprimir. Es una pieza interna:
// tests/unit/compressed-cache.test.ts falla si una versión de Next la mueve.
//
// Next lo carga con import(), sin pasar por su compilador: solo sintaxis que Node sabe quitar, sin
// alias (`@/`) ni más dependencias que las de Node y Next.
import { createRequire } from 'node:module'
import { promisify } from 'node:util'
import { DefaultDeserializer, serialize } from 'node:v8'
import { constants, zstdCompress, zstdDecompress, zstdDecompressSync } from 'node:zlib'
import type {
  CacheHandler,
  CacheHandlerContext,
  CacheHandlerValue,
} from 'next/dist/server/lib/incremental-cache/index.js'

type NextCacheHandler = (new (ctx: CacheHandlerContext) => CacheHandler) & {
  memoryCache?: CompressedStore
}

// Con require: es CommonJS, y así llega igual a Node y a las pruebas.
const { default: FileSystemCache } = createRequire(import.meta.url)(
  'next/dist/server/lib/incremental-cache/file-system-cache.js',
) as { default: NextCacheHandler }

/** El reloj con el que Next compara cuándo se guardó algo y cuándo caducó su etiqueta. */
const now = () => Math.floor(performance.timeOrigin + performance.now())

/** Lo que se guarda, para el aviso. */
type Kind = 'páginas' | 'tarjetas' | 'lecturas'

/** Una redirección o un 404 cuentan como páginas. */
function kindOf(value: CacheHandlerValue['value']): Kind {
  if (value?.kind === 'FETCH') return 'lecturas'
  return value?.kind === 'APP_ROUTE' ? 'tarjetas' : 'páginas'
}

interface Entry extends Omit<CacheHandlerValue, 'value'> {
  kind: Kind
  /** El valor tal cual: mientras se comprime y mientras está entre los más recientes. */
  value?: CacheHandlerValue['value']
  packed?: Uint8Array
  /** La apertura en marcha, de todas las peticiones que la esperan. */
  opening?: Promise<void>
  /** Lo que ocupa sin comprimir. */
  rawSize: number
  /** Lo que cuenta para el tope. */
  size: number
}

/**
 * La parte del tope para valores ya abiertos. Abrir una página crea cerca de 1 MB en cada visita:
 * las más vistas se quedan abiertas, como en Next, que guarda así 50 MB.
 */
const OPEN_SHARE = 1 / 4

/** Si comprimido ocupa más que esta parte (una imagen), tenerlo además abierto no ahorra nada. */
const WORTH_OPENING = 0.9

/** Como mucho un aviso de caché llena por hora: que se repita dice que el tope se quedó corto. */
const WARN_EVERY_MS = 60 * 60_000

/**
 * Los valores guardados, del que hace más que no se usa al más reciente, comprimidos con zstd.
 * `serialize` de V8 devuelve lo mismo que entró: textos, Buffer, Map y `undefined`.
 */
export class CompressedStore {
  private readonly entries = new Map<string, Entry>()
  /** Las entradas comprimidas que además conservan su valor, en el mismo orden. */
  private readonly open = new Map<string, Entry>()
  private readonly maxBytes: number
  private readonly maxOpenBytes: number
  private warnedAt = -Infinity
  private evicted = 0
  private bytes = 0
  private openBytes = 0

  constructor(maxBytes: number, maxOpenBytes = maxBytes * OPEN_SHARE) {
    this.maxBytes = maxBytes
    this.maxOpenBytes = maxOpenBytes
  }

  get size() {
    return this.entries.size
  }

  get currentSize() {
    return this.bytes
  }

  /** Síncrono, como lo espera Next. Lo que no se puede abrir cuenta como que no está. */
  get(key: string): CacheHandlerValue | undefined {
    const entry = this.entries.get(key)
    if (!entry) return undefined
    const { lastModified, cacheControl, packed } = entry
    try {
      let { value } = entry
      if (value === undefined) value = packed ? unpack(packed, entry.rawSize) : null
      this.touch(key, entry)
      if (packed) this.keepOpen(key, entry, value)
      return { value, lastModified, cacheControl }
    } catch (error) {
      console.error('No se pudo abrir una entrada de la caché; se genera de nuevo:', error)
      this.remove(key)
      return undefined
    }
  }

  /**
   * Abre en otro hilo lo que se va a leer, para no parar mientras a las demás peticiones. Si falla
   * no pasa nada: `get` lo intenta de nuevo y decide.
   */
  async prepare(key: string): Promise<void> {
    const entry = this.entries.get(key)
    if (!entry?.packed || entry.value !== undefined || !this.staysOpen(entry)) return
    entry.opening ??= this.openAway(key, entry, entry.packed)
    await entry.opening
  }

  private async openAway(key: string, entry: Entry, packed: Uint8Array): Promise<void> {
    try {
      const raw = await decompress(packed, inOneChunk(entry.rawSize))
      if (this.entries.get(key) !== entry || entry.value !== undefined) return
      const value = deserialize(raw)
      // Antes de abrirla: con la caché llena saldría ella misma, por ser la más antigua.
      this.touch(key, entry)
      this.keepOpen(key, entry, value)
    } catch {
      // Lo intenta `get`.
    } finally {
      entry.opening = undefined
    }
  }

  /**
   * Se puede leer en el acto, sin comprimir. La compresión va en otro hilo y no la espera nadie;
   * si falla, la entrada se tira.
   */
  set(key: string, { value, lastModified, cacheControl }: CacheHandlerValue): void {
    this.remove(key)
    let raw: Buffer
    try {
      raw = serialize(value)
    } catch (error) {
      console.error('No se pudo guardar una entrada en la caché:', error)
      return
    }
    const size = key.length + raw.length
    // Más grande que el tope: echaría a todas las demás y tampoco cabría.
    if (size > this.maxBytes) return
    const kind = kindOf(value)
    const entry: Entry = { kind, value, lastModified, cacheControl, rawSize: raw.length, size }
    this.entries.set(key, entry)
    this.bytes += size
    pack(raw, (error, packed) => {
      // Mientras tanto se pudo guardar otra versión, o salir por el tope.
      if (this.entries.get(key) !== entry) return
      if (error) {
        console.error('No se pudo comprimir una entrada de la caché:', error)
        this.remove(key)
        return
      }
      entry.packed = packed
      entry.value = undefined
      this.resize(entry, key.length + packed.length)
      this.keepOpen(key, entry, value)
    })
    this.evict()
  }

  /** Cambia cuándo se guardó. */
  stamp(key: string, lastModified: number): void {
    const entry = this.entries.get(key)
    if (entry) entry.lastModified = lastModified
  }

  /** Pasa a ser la más reciente. */
  private touch(key: string, entry: Entry): void {
    this.entries.delete(key)
    this.entries.set(key, entry)
  }

  private resize(entry: Entry, size: number): void {
    this.bytes += size - entry.size
    entry.size = size
  }

  /** Si merece quedarse abierta: cabe, y abrirla de nuevo costaría. */
  private staysOpen({ packed, rawSize }: Entry): boolean {
    return rawSize <= this.maxOpenBytes && packed!.length < rawSize * WORTH_OPENING
  }

  /** Deja abierta la entrada recién usada y cierra las que hace más que no se usan. */
  private keepOpen(key: string, entry: Entry, value: CacheHandlerValue['value']): void {
    if (this.open.delete(key)) {
      this.open.set(key, entry)
      return
    }
    if (!this.staysOpen(entry)) return
    for (const [oldKey, old] of this.open) {
      if (this.openBytes + entry.rawSize <= this.maxOpenBytes) break
      this.close(oldKey, old)
    }
    entry.value = value
    this.open.set(key, entry)
    this.openBytes += entry.rawSize
    this.resize(entry, entry.size + entry.rawSize)
    this.evict()
  }

  private close(key: string, entry: Entry): void {
    if (!this.open.delete(key)) return
    entry.value = undefined
    this.openBytes -= entry.rawSize
    this.resize(entry, entry.size - entry.rawSize)
  }

  private remove(key: string): void {
    const entry = this.entries.get(key)
    if (!entry) return
    this.close(key, entry)
    this.entries.delete(key)
    this.bytes -= entry.size
  }

  /**
   * Hace sitio. Las tarjetas salen antes que nada: no se comprimen, juntas pesan más de la mitad que
   * las páginas y perder una solo cuesta pintarla de nuevo. Por eso solo se avisa de lo demás.
   */
  private evict(): void {
    this.evictOldest((entry) => entry.kind === 'tarjetas')
    this.evicted += this.evictOldest(() => true)
    if (!this.evicted || now() - this.warnedAt < WARN_EVERY_MS) return
    console.warn(
      `La caché de páginas y datos ha llegado a su tope. Han salido ${this.evicted} entradas desde ` +
        'el último aviso, y se generan de nuevo al pedirlas. Si se repite, sube cacheMaxMemorySize ' +
        `(next.config.ts). ${this.contents()}`,
    )
    this.warnedAt = now()
    this.evicted = 0
  }

  /** Quita las que hace más que no se usan hasta que quepa todo, y dice cuántas. */
  private evictOldest(may: (entry: Entry) => boolean): number {
    let gone = 0
    if (this.bytes <= this.maxBytes) return gone
    for (const [key, entry] of this.entries) {
      if (!may(entry)) continue
      this.remove(key)
      gone++
      if (this.bytes <= this.maxBytes) break
    }
    return gone
  }

  /** Qué ocupa el sitio: cuántas entradas de cada clase y sus MB, y los de las copias abiertas. */
  private contents(): string {
    const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`
    const kinds: Record<Kind, { count: number; bytes: number }> = {
      páginas: { count: 0, bytes: 0 },
      tarjetas: { count: 0, bytes: 0 },
      lecturas: { count: 0, bytes: 0 },
    }
    for (const [key, entry] of this.entries) {
      kinds[entry.kind].count++
      kinds[entry.kind].bytes += entry.size - (this.open.has(key) ? entry.rawSize : 0)
    }
    const parts = Object.entries(kinds).map(
      ([kind, { count, bytes }]) => `${kind}: ${count} (${mb(bytes)})`,
    )
    return `Guarda ${parts.join('; ')}; sin comprimir: ${mb(this.openBytes)}.`
  }
}

const decompress = promisify(zstdDecompress)

function pack(raw: Buffer, done: (error: Error | null, packed: Uint8Array) => void): void {
  const params = { [constants.ZSTD_c_compressionLevel]: 3 }
  zstdCompress(raw, { params, pledgedSrcSize: raw.length }, (error, packed) => {
    // Una copia justa: zlib entrega un trozo de un bloque de 16 KB, que se quedaría entero.
    done(error, error ? packed : Uint8Array.prototype.slice.call(packed))
  })
}

function unpack(packed: Uint8Array, rawSize: number): CacheHandlerValue['value'] {
  return deserialize(zstdDecompressSync(packed, inOneChunk(rawSize)))
}

/**
 * De una vez: con el bloque de 16 KB de zlib, una página son decenas de trozos que juntar. Con el
 * tamaño justo zlib pide otro bloque para ver que ha acabado: de ahí los 64 bytes de más.
 */
const inOneChunk = (rawSize: number) => ({ chunkSize: rawSize + 64 })

// Está en la documentación de Node para sobrescribirlo, pero no en sus tipos.
const HostDeserializer = DefaultDeserializer as unknown as new (
  raw: Buffer,
) => DefaultDeserializer & { _readHostObject(): unknown }

/**
 * `deserialize` de V8 devuelve cada Buffer como una vista de `raw`, que se quedaría entero en
 * memoria mientras la página siga abierta: aquí cada uno es una copia de lo suyo.
 */
class CopyingDeserializer extends HostDeserializer {
  override _readHostObject(): unknown {
    const value = super._readHostObject()
    return Buffer.isBuffer(value) ? Buffer.from(value) : value
  }
}

function deserialize(raw: Buffer): CacheHandlerValue['value'] {
  const reader = new CopyingDeserializer(raw)
  reader.readHeader()
  return reader.readValue()
}

/** Más de lo que tarda en generarse una página. */
const GENERATION_MS = 60_000

/** Next crea uno por petición; lo guardado es de todos (`FileSystemCache.memoryCache`). */
export default class CompressedCache extends FileSystemCache {
  private readonly createdAt = now()
  private readonly askedAt = new Map<string, number>()

  constructor(ctx: CacheHandlerContext) {
    if (ctx.maxMemoryCacheSize) {
      FileSystemCache.memoryCache ??= new CompressedStore(ctx.maxMemoryCacheSize)
    }
    super(ctx)
  }

  override async get(...args: Parameters<CacheHandler['get']>) {
    const [key] = args
    const asked = this.askedAt.get(key)
    if (asked === undefined || now() - asked > GENERATION_MS) this.askedAt.set(key, now())
    await FileSystemCache.memoryCache?.prepare(key)
    return super.get(...args)
  }

  /**
   * Next fecha lo guardado al acabar de generarlo. Lo que se publica entretanto queda entonces como
   * anterior, y la página, hecha con lo viejo, pasa por buena hasta un día. Aquí la fecha es la de
   * cuando se pidió: una publicación posterior siempre la caduca. Lo que Next guarda sin pedirlo
   * antes (un unstable_cache dentro de otro) cuenta desde que empezó la petición.
   */
  override set(...args: Parameters<CacheHandler['set']>) {
    const [key] = args
    // Next la deja en `memoryCache` en el acto, antes de su primer await. Si un día no lo hace, las
    // pruebas de «publicar mientras se genera» fallan.
    const stored = super.set(...args)
    const asked = this.askedAt.get(key) ?? Math.max(this.createdAt, now() - GENERATION_MS)
    FileSystemCache.memoryCache?.stamp(key, asked)
    return stored
  }

  /** Lo que se está leyendo desde antes no vale para quien pida desde ahora (./shared-read.ts). */
  override revalidateTag(...args: Parameters<CacheHandler['revalidateTag']>) {
    const generations = globalThis as { __taCacheGeneration?: number }
    generations.__taCacheGeneration = (generations.__taCacheGeneration ?? 0) + 1
    return super.revalidateTag(...args)
  }
}
