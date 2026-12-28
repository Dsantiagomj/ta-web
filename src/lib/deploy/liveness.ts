import packageJson from '../../../package.json'
import { deployedCommit } from './commit'
import { isWarmingUp } from './warming'

// Comprobación de vida (GET /api/health): solo dice que el proceso responde, con la versión y
// el commit desplegados. Nunca toca la base ni carga Payload, que sin base no se inicia. Los
// monitores de disponibilidad la llaman cada pocos minutos, y una consulta en cada llamada
// impedía que Neon escalara a cero: el 2026-11-13 agotó la cuota y tumbó dev y producción. La
// comprobación de la base está en /api/ready (readiness.ts). Pública: no lleva autenticación,
// así que nunca devuelve secretos, mensajes de error ni trazas.
//
// Un proceso recién arrancado responde 503 mientras prepara su caché (src/lib/site/warm-up.ts,
// un minuto como mucho): Railway espera al 200 para darle las visitas.

type DeployedInfo = { version: string; commit: string }

export function checkLiveness({ version, commit }: DeployedInfo): Response {
  const warming = isWarmingUp()
  return Response.json(
    { status: warming ? 'starting' : 'ok', version, commit },
    { status: warming ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  )
}

/** Lo desplegado, según el entorno del proceso. */
export function deployedInfo(env: Record<string, string | undefined>): DeployedInfo {
  return { version: resolveVersion(env, packageJson.version), commit: resolveCommit(env) }
}

// El commit desplegado; "dev" si no se conoce (en local).
export function resolveCommit(env: Record<string, string | undefined>): string {
  return deployedCommit(env) ?? 'dev'
}

// La versión desplegada: el workflow de release fija APP_VERSION con la versión de la
// etiqueta; sin ella (dev, local), la de package.json.
export function resolveVersion(
  env: Record<string, string | undefined>,
  packageVersion: string,
): string {
  return env.APP_VERSION?.trim() || packageVersion
}
