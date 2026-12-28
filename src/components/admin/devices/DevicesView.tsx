import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { isAdminUser } from '@/collections/editorial-access'
import { panelStrings } from '@/lib/admin/strings'
import { sharedDevices, type SharedDevice } from '@/lib/members/device-report'

import { blockMemberAction, unblockMemberAction } from './actions'
import { DEVICES_PATH } from './path'

const t = panelStrings.devices

const formatDay = (date: Date) =>
  date.toLocaleDateString('es-CO', { dateStyle: 'long', timeZone: 'America/Bogota' })

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * «Cuentas por dispositivo», en /admin/dispositivos: los navegadores con dos o más cuentas
 * (device-report.ts) y el bloqueo de una cuenta. Como «Cuentas de la web»: la vista pide la
 * sesión del panel y pone la plantilla; solo un administrador consulta la base. Sin JavaScript
 * propio: bloquear y desbloquear son acciones de servidor.
 */
export async function DevicesView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const adminRoute = req.payload.config.routes.admin
  if (!req.user) redirect(`${adminRoute}/login?redirect=${adminRoute}${DEVICES_PATH}`)

  const actor = req.user as { role?: string | null }
  const isAdmin = isAdminUser(actor)
  const noticeKey = first(searchParams?.notice)
  const notice =
    noticeKey && Object.hasOwn(t.notices, noticeKey)
      ? t.notices[noticeKey as keyof typeof t.notices]
      : null
  const devices = isAdmin ? await sharedDevices(req.payload.db.drizzle, actor) : []

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user}
      viewType="devices"
      // Una copia: el objeto de initPageResult está congelado y React 19 lo intenta escribir.
      visibleEntities={{
        collections: [...visibleEntities.collections],
        globals: [...visibleEntities.globals],
      }}
    >
      <Gutter className="ta-guide ta-members">
        <h1>{t.title}</h1>
        {!isAdmin ? (
          <p role="status">{t.noAccess}</p>
        ) : (
          <>
            <p className="ta-guide__intro">{t.intro}</p>
            {notice && <p role="status">{notice}</p>}
            {devices.length === 0 ? (
              <p>{t.empty}</p>
            ) : (
              <ul className="ta-members__list">
                {devices.map((device) => (
                  <DeviceCard key={device.deviceHash} device={device} />
                ))}
              </ul>
            )}
          </>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}

function DeviceCard({ device }: { device: SharedDevice }) {
  return (
    <li className="ta-members__card">
      <h2>
        {t.device(device.label)} <small>{t.lastSeen(formatDay(device.lastSeenAt))}</small>
      </h2>
      <ul className="ta-devices__members">
        {device.members.map((found) => (
          <li key={found.id}>
            <div>
              <p className="ta-devices__name">
                <strong>{found.name}</strong>
                {found.blocked && <span className="ta-devices__blocked">{t.blocked}</span>}
              </p>
              <p className="ta-devices__meta">
                {found.email} · {t.memberSince(formatDay(found.memberSince))} ·{' '}
                {found.signedUpHere ? t.signedUpHere : t.onlySignedIn} ·{' '}
                {t.lastVisit(formatDay(found.lastVisitAt))}
              </p>
            </div>
            <form action={found.blocked ? unblockMemberAction : blockMemberAction}>
              <input type="hidden" name="memberId" value={found.id} />
              <button type="submit" className="btn btn--style-secondary btn--size-small">
                {found.blocked ? t.unblock : t.block}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </li>
  )
}
