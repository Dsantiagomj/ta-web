// Los JSON de dofusdude son tablas de Unity: las filas van en references.RefIds, cada una con
// su clase y sus datos, y los textos aparte, en es.json, por su ID. Las tablas de objetos y
// monstruos pasan de 50 MB, así que las filas se leen de una en una: con JSON.parse del
// archivo entero, el proceso llegaría a varios cientos de MB para quedarse con unos campos.
import type { LocalizedText } from '../dofusdb/types'

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- el formato de cada tabla es del
   juego; gameRows comprueba que están los campos que se piden */
export type GameRow = Record<string, any> & { className: string }

const decoder = new TextDecoder()
const QUOTE = 0x22
const BACKSLASH = 0x5c
const OPEN = 0x7b
const CLOSE = 0x7d
const END = 0x5d
const ROWS_KEY = '"RefIds"'

/**
 * Las filas de una tabla, solo las de esas clases si se dan. Lanza si no hay ninguna, si a una
 * le falta uno de los campos o si el archivo está cortado: guardar datos a medias borraría los
 * buenos.
 */
export function* gameRows(
  name: string,
  file: Uint8Array,
  fields: string[],
  classes?: string[],
): Generator<GameRow> {
  const key = Buffer.from(file.buffer, file.byteOffset, file.byteLength).indexOf(ROWS_KEY)
  const start = key === -1 ? -1 : file.indexOf(0x5b, key)
  if (start === -1) throw new Error(`${name}.json no es una tabla del juego: el formato cambió`)

  let count = 0
  let depth = 0
  let from = 0
  let inText = false
  for (let index = start + 1; index < file.length; index += 1) {
    const byte = file[index]
    if (inText) {
      if (byte === BACKSLASH) index += 1
      else if (byte === QUOTE) inText = false
    } else if (byte === QUOTE) inText = true
    else if (byte === OPEN) {
      if (depth === 0) from = index
      depth += 1
    } else if (byte === CLOSE) {
      depth -= 1
      if (depth > 0) continue
      const row = JSON.parse(decoder.decode(file.subarray(from, index + 1)))
      const className: string = row.type?.class
      if (classes && !classes.includes(className)) continue
      const missing = fields.filter((field) => row.data?.[field] === undefined)
      if (missing.length > 0) {
        throw new Error(
          `${name}.json trae una fila sin ${missing.join(', ')} (ID ${row.data?.id}): el formato cambió`,
        )
      }
      count += 1
      yield { ...row.data, className }
    } else if (byte === END && depth === 0) {
      if (count === 0) throw new Error(`${name}.json no trae filas`)
      return
    }
  }
  throw new Error(`${name}.json está cortado`)
}

/** Los textos del juego en español, por su ID. */
export function gameTexts(file: Uint8Array): (id: unknown) => LocalizedText | null {
  const entries: Record<string, string> | undefined = JSON.parse(decoder.decode(file)).entries
  if (!entries || Object.keys(entries).length === 0) {
    throw new Error('es.json no trae textos: el formato cambió')
  }
  return (id) => {
    const es = entries[String(id)]
    return es ? { es } : null
  }
}
