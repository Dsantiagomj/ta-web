/**
 * El cuerpo de una petición en bytes, sin pasar de `maxBytes`. Un `Content-Length` mayor se
 * rechaza sin leer nada; sin él (chunked) o con uno que no es un número, se cuentan los bytes
 * al leer y se corta en cuanto pasan del tope. Devuelve `null` cuando es demasiado grande.
 */
export async function readBytesLimited(request: Request, maxBytes: number): Promise<Buffer | null> {
  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > maxBytes) return null
  if (!request.body) return Buffer.alloc(0)
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      // Ya se rechaza por tamaño: que el cliente haya cortado antes da igual.
      await reader.cancel().catch(() => {})
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

/** Lo mismo que `readBytesLimited`, como texto. */
export async function readTextLimited(request: Request, maxBytes: number): Promise<string | null> {
  const bytes = await readBytesLimited(request, maxBytes)
  // TextDecoder quita el BOM inicial, igual que request.text().
  return bytes && new TextDecoder().decode(bytes)
}
