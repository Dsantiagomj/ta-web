// El correo con el que se acaba de registrar o intentar entrar, para decirlo en «Revisa tu
// correo» sin ponerlo en la URL (las direcciones no deben quedar en los registros de acceso).
// Vive en `sessionStorage`: solo esa pestaña, y se va al cerrarla.
import { PENDING_EMAIL_KEY } from '@/lib/browser-storage/keys'
import { readText, removeKey, sessionStore, writeText } from '@/lib/browser-storage/storage'

/** Sin almacenamiento (modo privado estricto), «Revisa tu correo» no dice la dirección. */
export function rememberEmail(email: string): void {
  writeText(sessionStore(), PENDING_EMAIL_KEY, email)
}

export function recalledEmail(): string | null {
  return readText(sessionStore(), PENDING_EMAIL_KEY) ?? null
}

export function forgetEmail(): void {
  removeKey(sessionStore(), PENDING_EMAIL_KEY)
}
