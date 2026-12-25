// Las sesiones que caducaron y los cierres que apuntó el límite de dispositivos se borran para
// todas las cuentas, con y sin Premium: una sesión, al pasar su caducidad (30 días desde el último
// uso, lo que dice la política de privacidad); un cierre, a los 30 días. Una sesión viva no se toca
// nunca aquí: de cuántas tiene una cuenta gratis se ocupa session-limit.ts.
import { inArray, lt } from '@payloadcms/db-postgres/drizzle'

import { CLOSED_SESSION_KEEP_MS } from './closed-sessions'
import { memberClosedSession, memberSession } from './schema'
import { sweeper } from './sweeper'
import type { Drizzle } from './viewer'

// Lo que otra transacción tiene bloqueado se salta: se lo lleva la siguiente limpieza. Van por
// separado: si una falla, la otra limpia igual.
const sweepExpired = sweeper('sessions-sweep', (db, now) =>
  db.delete(memberSession).where(
    inArray(
      memberSession.id,
      db
        .select({ id: memberSession.id })
        .from(memberSession)
        .where(lt(memberSession.expiresAt, new Date(now)))
        .for('update', { skipLocked: true }),
    ),
  ),
)

const sweepClosed = sweeper('closed-sessions-sweep', (db, now) =>
  db.delete(memberClosedSession).where(
    inArray(
      memberClosedSession.tokenHash,
      db
        .select({ tokenHash: memberClosedSession.tokenHash })
        .from(memberClosedSession)
        .where(lt(memberClosedSession.closedAt, new Date(now - CLOSED_SESSION_KEEP_MS)))
        .for('update', { skipLocked: true }),
    ),
  ),
)

export async function sweepSessions(db: Drizzle, now: number): Promise<void> {
  await sweepExpired(db, now)
  await sweepClosed(db, now)
}
