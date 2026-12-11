// Las comprobaciones de los formularios de /entrar, antes de pedir nada al servidor. El
// servidor repite todas (Better Auth, auth.ts): esto solo ahorra el viaje y dice qué hacer.
import { authStrings } from '@/lib/members/client/auth-strings'

import { entrarStrings as s } from './entrar-strings'

export const MIN_PASSWORD_LENGTH = 10

// Algo, una @ y un dominio con punto: lo justo para no mandar «ana» ni «ana@». Lo demás lo
// decide el servidor (INVALID_EMAIL) y el enlace que llega al buzón.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function emailError(value: string): string | undefined {
  const email = value.trim()
  if (!email) return s.errors.emailRequired
  return EMAIL.test(email) ? undefined : authStrings.invalidEmail
}

/** Al entrar solo se pide algo: una cuenta de antes puede tener una clave más corta. */
export function currentPasswordError(value: string): string | undefined {
  return value ? undefined : s.errors.passwordRequired
}

export function meetsLength(value: string): boolean {
  return value.length >= MIN_PASSWORD_LENGTH
}

export function newPasswordError(value: string): string | undefined {
  if (!value) return s.errors.passwordRequired
  return meetsLength(value) ? undefined : s.errors.passwordShort
}

export function repeatError(password: string, repeat: string): string | undefined {
  if (!repeat) return s.errors.repeatRequired
  return repeat === password ? undefined : s.errors.repeatMismatch
}

/**
 * Parte un texto de aviso en su primera frase (la que va en negrita: «No hemos podido
 * entrar.») y lo que se puede probar después. Sin un punto en medio, todo es la frase.
 */
export function splitLead(message: string): { lead: string; rest: string } {
  const cut = message.indexOf('. ')
  if (cut === -1) return { lead: message, rest: '' }
  return { lead: message.slice(0, cut + 1), rest: message.slice(cut + 2) }
}
