// Las reglas de la pestaña Perfil, sin React: validación de los formularios, qué formas de
// entrar quedan y qué mensaje sale de un error del servidor.
import { messageFor } from '@/lib/members/client/auth-api'

import { perfilErrorByCode, perfilStrings as s } from './perfil-strings'

export const NAME_MAX = 40
export const PASSWORD_MIN = 10

export const PROVIDERS = [
  { id: 'google', label: 'Google' },
  { id: 'discord', label: 'Discord' },
] as const
export type ProviderId = (typeof PROVIDERS)[number]['id']

/** Una fila de `GET /api/auth/list-accounts`: `id` es el de la fila, que pide unlink-account. */
export type AccountRow = { id: string; providerId: string }

type Checked<T> = { ok: true; value: T } | { ok: false; error: string }

export function checkName(raw: string): Checked<string> {
  const value = raw.trim()
  if (value.length === 0) return { ok: false, error: s.nameEmpty }
  if ([...value].length > NAME_MAX) return { ok: false, error: s.nameTooLong }
  return { ok: true, value }
}

export function checkNewEmail(raw: string, current: string): Checked<string> {
  const value = raw.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return { ok: false, error: messageFor('INVALID_EMAIL', 400) }
  }
  if (value.toLowerCase() === current.toLowerCase()) return { ok: false, error: s.emailSame }
  return { ok: true, value }
}

export type PasswordProblem = { field: 'current' | 'next'; error: string }

export function checkPasswords(current: string, next: string): PasswordProblem | null {
  if (current.length === 0) return { field: 'current', error: s.passwordCurrentEmpty }
  if (next.length < PASSWORD_MIN) return { field: 'next', error: s.passwordTooShort }
  if (next === current) return { field: 'next', error: s.passwordSameAsOld }
  return null
}

export const hasPassword = (accounts: AccountRow[]) =>
  accounts.some((a) => a.providerId === 'credential')

/** Desvincular deja al menos una forma de entrar; la contraseña cuenta como una. */
export const canUnlink = (accounts: AccountRow[]) => accounts.length > 1

/** «Google», «Discord» o «Google y Discord», de las cuentas sociales que tiene el miembro. */
export function socialNames(accounts: AccountRow[]): string {
  const names = PROVIDERS.filter((p) => accounts.some((a) => a.providerId === p.id)).map(
    (p) => p.label,
  )
  return names.join(' y ')
}

/** El texto de un error del servidor: el de Perfil si lo hay, si no el de /entrar. */
export function errorText(code: string | undefined, status: number): string {
  return (code && perfilErrorByCode[code]) || messageFor(code, status)
}

/** El texto de `?error=` cuando el proveedor devuelve al miembro a /cuenta/perfil sin vincular. */
export function linkReturnError(code: string | undefined): string | null {
  if (!code) return null
  return s.linkFailedReturn[code] ?? s.linkFailedGeneric
}
