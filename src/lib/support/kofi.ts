// El aviso de Ko-fi: un formulario con un campo `data`, un JSON con el pago y el token de la cuenta
// de Torre (Ko-fi no firma). Aquí se lee; quién lo recibe está en kofi-http.ts.

export type KofiPayment = {
  kind: 'payment'
  ref: string
  email: string | null
  name: string | null
  message: string
  amountCents: number
  currency: string
  /** `null` si la fecha no se entiende. */
  paidAt: Date | null
}
export type KofiNotice = KofiPayment | { kind: 'ignored' } | { kind: 'malformed' }

/** Donaciones y membresías. Un pedido de la tienda o un encargo compra otra cosa. */
const SUPPORT_TYPES = ['Donation', 'Subscription']
const NAME_MAX = 80

/** Sin el carácter nulo: Postgres no lo guarda y el pago se perdería. */
const textOf = (value: unknown) =>
  typeof value === 'string' ? value.replaceAll('\0', '').trim() : ''

function centsOf(amount: unknown): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(textOf(amount))
  return match && Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

export function readKofi(data: Record<string, unknown>): KofiNotice {
  if (!SUPPORT_TYPES.includes(textOf(data.type))) return { kind: 'ignored' }
  const ref = textOf(data.kofi_transaction_id)
  const currency = textOf(data.currency).toUpperCase()
  const amountCents = centsOf(data.amount)
  if (!ref || ref.length > 200 || amountCents === null || !/^[A-Z]{3}$/.test(currency)) {
    return { kind: 'malformed' }
  }
  const paidAt = new Date(textOf(data.timestamp))
  return {
    kind: 'payment',
    ref,
    email: textOf(data.email).toLowerCase() || null,
    name: textOf(data.from_name).slice(0, NAME_MAX) || null,
    message: textOf(data.message),
    amountCents,
    currency,
    paidAt: Number.isNaN(paidAt.getTime()) ? null : paidAt,
  }
}

// Sin 0, 1, I, L, O ni U: se copia a mano sin confundirse.
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'
const CODE = new RegExp(`(?<![A-Z0-9])TA-[${CODE_ALPHABET}]{8}(?![A-Z0-9])`, 'i')

/** El código de miembro que lleva un mensaje, o `null`. */
export const codeIn = (message: string): string | null =>
  CODE.exec(message)?.[0].toUpperCase() ?? null
