type Env = Record<string, string | undefined>

/**
 * Las cuentas de miembros están encendidas solo con `MEMBERS_ENABLED=1`. Apagadas, /api/auth/*
 * responde 404: el código llega a producción sin que nadie pueda registrarse.
 */
export function membersEnabled(env: Env): boolean {
  return env.MEMBERS_ENABLED?.trim() === '1'
}
