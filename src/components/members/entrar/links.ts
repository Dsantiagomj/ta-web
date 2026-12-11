// Las rutas de /entrar entre sí. `next` solo viaja si el visitante vino con uno: sin él, las
// pantallas no lo inventan (la ruta por defecto, /cuenta, la pone `safeNextPath`).
export const ENTRAR = {
  signIn: '/entrar',
  signUp: '/entrar/registro',
  checkEmail: '/entrar/revisa-tu-correo',
  reset: '/entrar/restablecer',
  newPassword: '/entrar/nueva-clave',
} as const

export function withNext(path: string, next: string | undefined): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path
}
