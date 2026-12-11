// El correo con el que se acaba de registrar o intentar entrar, para decirlo en «Revisa tu
// correo» sin ponerlo en la URL (las direcciones no deben quedar en los registros de acceso).
// Vive en `sessionStorage`: solo esa pestaña, y se va al cerrarla.
const KEY = 'ta-web:entrar-correo'

export function rememberEmail(email: string): void {
  try {
    sessionStorage.setItem(KEY, email)
  } catch {
    // Sin almacenamiento (modo privado estricto), «Revisa tu correo» no dice la dirección.
  }
}

export function recalledEmail(): string | null {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function forgetEmail(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nada que olvidar.
  }
}
