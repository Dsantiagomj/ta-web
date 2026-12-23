// GET /api/health: la comprobación de vida que llaman Railway, los despliegues y los monitores
// (src/lib/deploy/liveness.ts). Es una ruta propia, y no un endpoint de Payload, porque Payload
// no se inicia sin base: con ella caída al arrancar, daba 500 aunque el proceso respondiera.
// Aquí no se importa Payload, su configuración ni nada que llegue a la base
// (tests/unit/health.test.ts).
import { checkLiveness, deployedInfo } from '@/lib/deploy/liveness'

export const dynamic = 'force-dynamic'

export function GET(): Response {
  return checkLiveness(deployedInfo(process.env))
}
