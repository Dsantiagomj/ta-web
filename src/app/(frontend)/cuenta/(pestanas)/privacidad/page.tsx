import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { accountTabMetadata } from '@/components/members/account-tab-metadata'
import { BlockedCard } from '@/components/members/privacidad/BlockedCard'
import { DeleteAccount } from '@/components/members/privacidad/DeleteAccount'
import { describeDevice, deviceKind } from '@/components/members/privacidad/device'
import { ExportCard } from '@/components/members/privacidad/ExportCard'
import { SessionsCard, type SessionRow } from '@/components/members/privacidad/SessionsCard'
import { privacidadStrings } from '@/components/members/privacidad/strings'
import { boardEnabled } from '@/lib/board/flag'
import { mutedPeople } from '@/lib/board/safety'
import { tradesEnabled } from '@/lib/trades/flag'
import { openSessionsOf } from '@/lib/members/account-data'
import { getMemberAuth } from '@/lib/members/auth'
import { entrarHref } from '@/lib/members/client/next-path'
import { requireMember } from '@/lib/members/require-member'
import { freeSessionLimit } from '@/lib/members/session-limit-config'
import { memberDb } from '@/lib/members/viewer'

export const dynamic = 'force-dynamic'

export const metadata = accountTabMetadata('/cuenta/privacidad')

// «Privacidad» (AUTH-11): sesiones abiertas, personas bloqueadas (si las hay), descarga de los datos y borrado de la cuenta. Las
// sesiones se leen aquí, en el servidor, con solo las columnas que se enseñan: el token de una
// sesión no llega nunca al navegador (`/api/auth/list-sessions` lo devolvería, y además exige una
// sesión de menos de un día).
const day = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' })

export default async function PrivacidadPage() {
  const account = await requireMember('/cuenta/privacidad')
  const session = await (await getMemberAuth()).api.getSession({ headers: await headers() })
  if (!session) redirect(entrarHref('/cuenta/privacidad'))

  const db = await memberDb()
  const open = await openSessionsOf(db, session.user.id)
  const rows: SessionRow[] = open.map((row) => ({
    id: row.id,
    device: describeDevice(row.userAgent, privacidadStrings.sessions.unknownDevice),
    kind: deviceKind(row.userAgent),
    lastActive: day.format(row.lastActive),
    current: row.id === session.session.id,
  }))

  const board = boardEnabled(process.env)
  const trades = tradesEnabled(process.env)
  const muted = board || trades ? await mutedPeople(db, session.user.id) : []
  const blocked = muted.map(({ id, person, at }) => ({
    id,
    name: person?.name ?? null,
    head: person?.head ?? null,
    since: day.format(new Date(at)),
  }))

  return (
    <div className="mb-duo">
      <div className="mb-duo__col">
        <SessionsCard sessions={rows} plan={account.plan} limit={freeSessionLimit(process.env)} />
        {blocked.length > 0 && <BlockedCard people={blocked} trades={trades} />}
      </div>
      <div className="mb-duo__col">
        <ExportCard email={account.email} board={board} trades={trades} />
        <DeleteAccount email={account.email} board={board} trades={trades} />
      </div>
    </div>
  )
}
