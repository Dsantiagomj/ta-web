import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { panelStrings } from '@/lib/admin/strings'
import { isAdminUser } from '@/collections/editorial-access'
import { MIN_QUERY_LENGTH, searchMembers, type MemberSummary } from '@/lib/members/grants'

import { grantPremiumAction, revokePremiumAction } from './actions'
import { MEMBERS_PATH } from './path'

const t = panelStrings.members

const formatDay = (date: Date) =>
  date.toLocaleDateString('es-CO', { dateStyle: 'long', timeZone: 'America/Bogota' })

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * «Premium de la beta» (ENT-2), en /admin/miembros. Una vista propia de Payload no pide
 * sesión ni lleva la plantilla del panel por su cuenta: aquí se ponen las dos cosas. Solo
 * los administradores buscan miembros; a un editor ni se le consulta la base. Sin JavaScript
 * propio: el buscador es un formulario GET y dar o quitar Premium, acciones de servidor.
 * No sale en las páginas públicas.
 */
export async function MembersView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const adminRoute = req.payload.config.routes.admin
  if (!req.user) redirect(`${adminRoute}/login?redirect=${adminRoute}${MEMBERS_PATH}`)

  const isAdmin = isAdminUser(req.user as { role?: string | null })
  const query = first(searchParams?.q)?.trim() ?? ''
  const noticeKey = first(searchParams?.notice)
  const notice =
    noticeKey && Object.hasOwn(t.notices, noticeKey)
      ? t.notices[noticeKey as keyof typeof t.notices]
      : null
  const results = isAdmin
    ? await searchMembers(req.payload.db.drizzle, req.user as { role?: string | null }, { query })
    : []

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
      viewType="members"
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
            <form method="get" action={`${adminRoute}${MEMBERS_PATH}`} role="search">
              <div className="field-type text">
                <label className="field-label" htmlFor="ta-members-q">
                  {t.searchLabel}
                </label>
                <input
                  id="ta-members-q"
                  name="q"
                  type="search"
                  defaultValue={query}
                  autoComplete="off"
                />
              </div>
              <button type="submit" className="btn btn--style-primary btn--size-medium">
                {t.searchButton}
              </button>
            </form>
            {query && query.length < MIN_QUERY_LENGTH && <p>{t.searchHint}</p>}
            {query.length >= MIN_QUERY_LENGTH && results.length === 0 && <p>{t.empty}</p>}
            <ul className="ta-members__list">
              {results.map((found) => (
                <MemberCard key={found.id} found={found} query={query} />
              ))}
            </ul>
          </>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}

/** El fin de un Premium en palabras: uno quitado dice hasta cuándo iba, no hasta cuándo dura. */
function entitlementEnd(entitlement: MemberSummary['entitlements'][number]): string {
  if (!entitlement.currentPeriodEnd) return t.noEnd
  const day = formatDay(entitlement.currentPeriodEnd)
  return entitlement.status === 'revoked' ? t.wasUntil(day) : t.until(day)
}

function MemberCard({ found, query }: { found: MemberSummary; query: string }) {
  return (
    <li className="ta-members__card">
      <h2>
        {found.name} <small>{found.email}</small>
      </h2>
      <p>
        <strong>{found.premium ? t.premium : t.free}</strong>
      </p>
      {found.entitlements.length === 0 ? (
        <p>{t.noEntitlements}</p>
      ) : (
        <>
          <ul>
            {found.entitlements.map((entitlement) => (
              <li key={entitlement.id}>
                {t.sources[entitlement.source]} · {entitlement.plan} ·{' '}
                {t.statuses[entitlement.status]}, {entitlementEnd(entitlement)}
                {entitlement.source === 'manual' && entitlement.active && (
                  <form action={revokePremiumAction}>
                    <input type="hidden" name="entitlementId" value={entitlement.id} />
                    <input type="hidden" name="q" value={query} />
                    <button type="submit" className="btn btn--style-secondary btn--size-small">
                      {t.revoke}
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <form action={grantPremiumAction}>
        <input type="hidden" name="memberId" value={found.id} />
        <input type="hidden" name="q" value={query} />
        <div className="field-type date-time">
          <label className="field-label" htmlFor={`ta-members-until-${found.id}`}>
            {t.untilLabel}
          </label>
          <input id={`ta-members-until-${found.id}`} name="until" type="date" required />
          <p>{t.untilHelp}</p>
        </div>
        <button type="submit" className="btn btn--style-primary btn--size-medium">
          {t.grant}
        </button>
      </form>
    </li>
  )
}
