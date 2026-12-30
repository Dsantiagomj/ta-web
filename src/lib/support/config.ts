// Si las donaciones de Ko-fi dan Premium en este entorno: se encienden con su variable.
import { membersEnabled } from '@/lib/members/flags'

type Env = Record<string, string | undefined>

/** El token de Ko-fi (Ko-fi, More, API, Webhooks), o `null` con el apoyo apagado. */
export function kofiToken(env: Env): string | null {
  return (membersEnabled(env) && env.KOFI_WEBHOOK_TOKEN?.trim()) || null
}
