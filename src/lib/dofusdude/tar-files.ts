// Lee un .tar según llega, sin guardarlo entero: los iconos de los objetos de dofusdude son un
// archivo de 168 MB del que solo hacen falta unos pocos.

const BLOCK = 512
/** En la cabecera: el nombre, el tamaño en octal y el tipo; '0' o nada es un archivo normal. */
const NAME_END = 100
const SIZE = { start: 124, end: 136 }
const TYPE = 156

export interface TarFile {
  name: string
  data: Buffer
}

const field = (header: Buffer, start: number, end: number) =>
  header.toString('latin1', start, end).split('\0')[0]!.trim()

/** Los archivos del tar que pide `wanted`, en su orden. Lanza si el tar llega cortado. */
export async function* tarFiles(
  chunks: AsyncIterable<Uint8Array>,
  wanted: (name: string) => boolean,
): AsyncGenerator<TarFile> {
  let header: Buffer[] = []
  let headerBytes = 0
  let name = ''
  // Lo que falta del archivo en curso y del relleno que lo sigue hasta el bloque siguiente.
  let content = 0
  let padding = 0
  let kept: Buffer[] | null = null

  for await (const bytes of chunks) {
    const chunk = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    let at = 0
    while (at < chunk.length) {
      if (content > 0) {
        const part = chunk.subarray(at, at + content)
        // Una copia: el trozo entero no se queda en memoria por un icono de 10 KB.
        kept?.push(Buffer.from(part))
        at += part.length
        content -= part.length
        if (content === 0 && kept) {
          yield { name, data: Buffer.concat(kept) }
          kept = null
        }
      } else if (padding > 0) {
        const skipped = Math.min(padding, chunk.length - at)
        at += skipped
        padding -= skipped
      } else {
        const part = chunk.subarray(at, at + BLOCK - headerBytes)
        header.push(part)
        at += part.length
        headerBytes += part.length
        if (headerBytes < BLOCK) continue
        const block = Buffer.concat(header)
        header = []
        headerBytes = 0
        // Los bloques a cero del final no son una cabecera.
        if (block[0] === 0) continue
        name = field(block, 0, NAME_END)
        const size = Number.parseInt(field(block, SIZE.start, SIZE.end) || '0', 8)
        if (!Number.isFinite(size)) throw new Error(`El tar no se entiende en ${name}`)
        content = size
        padding = (BLOCK - (size % BLOCK)) % BLOCK
        const type = String.fromCharCode(block[TYPE]!)
        kept = size > 0 && (type === '0' || type === '\0') && wanted(name) ? [] : null
      }
    }
  }
  if (content > 0 || headerBytes > 0) throw new Error('El tar llegó cortado')
}
