// La regla de `isPremium` (entitlements.ts) en SQL, para las consultas que filtran u ordenan muchas
// cuentas a la vez. Las pruebas comparan las dos (member-list.test.ts, trade-match.test.ts).
import { sql, type SQL } from '@payloadcms/db-postgres/drizzle'
import type { PgColumn } from '@payloadcms/db-postgres/drizzle/pg-core'

import { PAST_DUE_GRACE_MS } from './entitlements'
import { memberEntitlement } from './schema'

const { status, currentPeriodEnd } = memberEntitlement

/** Hasta cuándo da acceso una fila de `member_entitlement`; nulo si no lo da. */
export const accessUntil = sql`(case
  when ${status} = 'active' and ${currentPeriodEnd} is null then 'infinity'::timestamptz
  when ${status} in ('active', 'canceled') then ${currentPeriodEnd}
  when ${status} = 'past_due'
    then ${currentPeriodEnd} + ${PAST_DUE_GRACE_MS / 1000} * interval '1 second'
end)`

/** Que ese miembro tenga Premium en `now`. */
export const premiumAt = (memberId: PgColumn, now: Date): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${memberEntitlement} where ${memberEntitlement.memberId} = ${memberId} and ${accessUntil} > ${now.toISOString()}::timestamptz)`
