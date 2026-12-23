/**
 * El cuerpo de una petición como texto, sin pasar de `maxBytes`. Un `Content-Length` mayor se
 * rechaza sin leer nada; sin él (chunked) o con uno que no es un número, se cuentan los bytes
 * al leer y se corta en cuanto pasan del tope. Devuelve `null` cuando es demasiado grande.
 */
export async function readTextLimited(request: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > maxBytes) return null
  if (!request.body) return ''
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
  // TextDecoder quita el BOM inicial, igual que request.text().
  return new TextDecoder().decode(Buffer.concat(chunks))
}
