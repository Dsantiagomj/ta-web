import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { isAdminUser } from '@/collections/editorial-access'
import { panelStrings } from '@/lib/admin/strings'
import { REVOCABLE_SOURCES } from '@/lib/members/grants'
import {
  listMembers,
  type MemberFilter,
  type MemberList,
  type MemberSort,
  type MemberSummary,
} from '@/lib/members/member-list'
import { waitingPayments, type WaitingPayment } from '@/lib/support/panel'
import { SUPPORT_TIERS, supportDays } from '@/lib/support/rules'

import {
  assignPaymentAction,
  blockAccountAction,
  grantPremiumAction,
  revokePremiumAction,
  unblockAccountAction,
} from './actions'
import { MEMBERS_PATH, SORTS, listFields, listHref, readListState, type ListState } from './path'

const t = panelStrings.members
const FILTER_KEYS = Object.keys(t.filters) as MemberFilter[]
const SORT_KEYS = Object.keys(t.sorts) as MemberSort[]

const formatDay = (date: Date) =>
  date.toLocaleDateString('es-CO', { dateStyle: 'long', timeZone: 'America/Bogota' })

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * «Cuentas de la web» (ENT-2), en /admin/miembros: todas las cuentas de miembros, con su
 * Premium y hasta cuándo dura, y lo que se puede hacer con cada una. Una vista propia de
 * Payload no pide sesión ni lleva la plantilla del panel por su cuenta: aquí se ponen las dos
 * cosas. Solo los administradores ven miembros; a un editor ni se le consulta la base. Sin
 * JavaScript propio: buscar y ordenar es un formulario GET, los filtros y las páginas son
 * enlaces, y cada cambio, una acción de servidor. No sale en las páginas públicas.
 */
export async function MembersView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const adminRoute = req.payload.config.routes.admin
  if (!req.user) redirect(`${adminRoute}/login?redirect=${adminRoute}${MEMBERS_PATH}`)

  const actor = req.user as { role?: string | null }
  const asked = readListState((key) => first(searchParams?.[key]) ?? '')
  const noticeKey = first(searchParams?.notice)
  const notice =
    noticeKey && Object.hasOwn(t.notices, noticeKey)
      ? t.notices[noticeKey as keyof typeof t.notices]
      : null
  const { query, filter, sort, page } = asked
  const list = isAdminUser(actor)
    ? await listMembers(req.payload.db.drizzle, actor, { query, filter, sort, page })
    : null
  const waiting = list ? await waitingPayments(req.payload.db.drizzle, actor) : []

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
      <Gutter className="ta-guide ta-members ta-accounts-view">
        <h1>{t.title}</h1>
        {list ? (
          <>
            <p className="ta-guide__intro">{t.intro}</p>
            {notice && (
              <p className="ta-accounts__notice" role="status">
                {notice}
              </p>
            )}
            {waiting.length > 0 && <Waiting payments={waiting} state={asked} />}
            <Accounts adminRoute={adminRoute} list={list} state={{ ...asked, page: list.page }} />
          </>
        ) : (
          <p role="status">{t.noAccess}</p>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}

const amountText = ({ amountCents, currency }: WaitingPayment) =>
  amountCents === null || !currency
    ? null
    : (amountCents / 100).toLocaleString('es-CO', { style: 'currency', currency })

/** Los apoyos que esperan cuenta: quién pagó, cuánto y un formulario para dárselo a alguien. */
function Waiting({ payments, state }: { payments: WaitingPayment[]; state: ListState }) {
  const w = t.waiting
  return (
    <details className="ta-accounts__waiting">
      <summary>
        {w.title} <span>{payments.length}</span>
      </summary>
      <div className="ta-accounts__body">
        <p>{w.intro}</p>
        <ul className="ta-accounts__rights">
          {payments.map((payment) => {
            // En otra moneda lo elige quien lo da.
            const days = supportDays(payment.amountCents, payment.currency)
            return (
              <li key={payment.id}>
                <span>
                  <strong>{payment.name ?? w.noName}</strong>,{' '}
                  {[t.sources[payment.source], amountText(payment)].filter(Boolean).join(', ')},{' '}
                  {w.paidOn(formatDay(payment.paidAt))}
                  <br />
                  <small>{w.ref(payment.ref)}</small>
                </span>
                <form action={assignPaymentAction}>
                  <StateFields state={state} />
                  <input type="hidden" name="paymentId" value={payment.id} />
                  <div className="field-type text">
                    <label className="field-label" htmlFor={`ta-support-${payment.id}`}>
                      {w.emailLabel}
                    </label>
                    <input
                      id={`ta-support-${payment.id}`}
                      name="email"
                      type="email"
                      required
                      autoComplete="off"
                    />
                  </div>
                  {days === null && (
                    <div className="field-type">
                      <label className="field-label" htmlFor={`ta-support-days-${payment.id}`}>
                        {w.daysLabel}
                      </label>
                      <select id={`ta-support-days-${payment.id}`} name="days">
                        {SUPPORT_TIERS.map((tier) => (
                          <option key={tier.days} value={tier.days}>
                            {w.daysOption(tier.cents, tier.days)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button type="submit" className="btn btn--style-primary btn--size-small">
                    {days === null ? w.assignChosen : w.assign(days)}
                  </button>
                </form>
              </li>
            )
          })}
        </ul>
      </div>
    </details>
  )
}

function Accounts({
  adminRoute,
  list,
  state,
}: {
  adminRoute: string
  list: MemberList
  state: ListState
}) {
  const { query, filter, sort, page } = state
  const href = (change: Partial<ListState>) =>
    listHref(adminRoute, { query, filter, sort, ...change })
  return (
    <>
      <nav className="ta-accounts__filters" aria-label={t.filtersLabel}>
        {FILTER_KEYS.map((key) => (
          <Link
            key={key}
            href={href({ filter: key })}
            prefetch={false}
            aria-current={key === filter ? 'page' : undefined}
          >
            {t.filters[key]} <span>{list.totals[key]}</span>
          </Link>
        ))}
      </nav>
      <form method="get" action={`${adminRoute}${MEMBERS_PATH}`} role="search">
        <StateFields state={{ filter }} />
        <div className="field-type text">
          <label className="field-label" htmlFor="ta-members-q">
            {t.searchLabel}
          </label>
          <input id="ta-members-q" name="q" type="search" defaultValue={query} autoComplete="off" />
        </div>
        <div className="field-type ta-accounts__sort">
          <label className="field-label" htmlFor="ta-members-sort">
            {t.sortLabel}
          </label>
          <select id="ta-members-sort" name="orden" defaultValue={SORTS[sort]}>
            {SORT_KEYS.map((key) => (
              <option key={key} value={SORTS[key]}>
                {t.sorts[key]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn--style-primary btn--size-medium">
          {t.searchButton}
        </button>
      </form>
      {list.members.length === 0 ? (
        <p>{t.empty}</p>
      ) : (
        <>
          <p className="ta-accounts__count">{t.matches(list.matches)}</p>
          <ul className="ta-accounts" aria-label={t.listLabel}>
            {list.members.map((found) => (
              <Account key={found.id} found={found} state={state} />
            ))}
          </ul>
          {list.pages > 1 && (
            <nav className="ta-accounts__pages" aria-label={t.pagesLabel}>
              {page > 1 && (
                <Link href={href({ page: page - 1 })} prefetch={false} rel="prev">
                  {t.previous}
                </Link>
              )}
              <span>{t.page(page, list.pages)}</span>
              {page < list.pages && (
                <Link href={href({ page: page + 1 })} prefetch={false} rel="next">
                  {t.next}
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </>
  )
}

/** La lista en la que se está, escondida en un formulario para volver a ella. */
function StateFields({ state }: { state: Partial<ListState> }) {
  return listFields(state).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ))
}

type Right = MemberSummary['entitlements'][number]

/** El estado de un derecho y su fecha: uno quitado dice hasta cuándo iba; uno acabado, cuándo acabó. */
function rightText({ status, currentPeriodEnd, active }: Right): string {
  const ended = !active && status !== 'revoked'
  const label = ended && status === 'active' ? t.statuses.ended : t.statuses[status]
  if (!currentPeriodEnd) return `${label}, ${t.noEnd}`
  const day = formatDay(currentPeriodEnd)
  if (status === 'revoked') return `${label}, ${t.wasUntil(day)}`
  return `${label}, ${ended ? t.endedOn(day) : t.until(day)}`
}

function planText({ premium, premiumUntil, entitlements }: MemberSummary) {
  if (premium) return premiumUntil ? t.until(formatDay(premiumUntil)) : t.noEnd
  return entitlements.length > 0 ? t.lapsed : t.free
}

function Account({ found, state }: { found: MemberSummary; state: ListState }) {
  const back = { ...state, open: found.id }
  const facts: [string, string][] = [
    [t.facts.createdAt, formatDay(found.createdAt)],
    [t.facts.lastSeenAt, found.lastSeenAt ? formatDay(found.lastSeenAt) : t.neverSeen],
    [
      t.facts.providers,
      found.providers.map((provider) => t.providers[provider] ?? provider).join(', ') ||
        t.noProviders,
    ],
    [t.facts.characters, String(found.characters)],
  ]
  return (
    <li>
      <details open={state.open === found.id}>
        <summary>
          <span className="ta-accounts__who">
            <strong>{found.name}</strong>
            <small>{found.email}</small>
          </span>
          <span className="ta-accounts__plan">
            {found.blocked && <span className="ta-devices__blocked">{t.blocked}</span>}
            {found.premium && <span className="ta-accounts__premium">{t.premium}</span>}
            <span>{planText(found)}</span>
          </span>
        </summary>
        <div className="ta-accounts__body">
          <dl>
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h2>{t.entitlementsTitle}</h2>
          {found.entitlements.length === 0 ? (
            <p>{t.noEntitlements}</p>
          ) : (
            <ul className="ta-accounts__rights">
              {found.entitlements.map((right) => (
                <li key={right.id}>
                  <span>
                    {t.sources[right.source]} ({t.plans[right.plan] ?? right.plan}):{' '}
                    {rightText(right)}
                  </span>
                  {REVOCABLE_SOURCES.includes(right.source) && right.active && (
                    <form action={revokePremiumAction}>
                      <StateFields state={back} />
                      <input type="hidden" name="entitlementId" value={right.id} />
                      <button type="submit" className="btn btn--style-secondary btn--size-small">
                        {t.revoke}
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form action={grantPremiumAction}>
            <StateFields state={back} />
            <input type="hidden" name="memberId" value={found.id} />
            <div className="field-type date-time">
              <label className="field-label" htmlFor={`ta-members-until-${found.id}`}>
                {t.untilLabel}
              </label>
              <input
                id={`ta-members-until-${found.id}`}
                name="until"
                type="date"
                required
                aria-describedby={`ta-members-help-${found.id}`}
              />
            </div>
            <button type="submit" className="btn btn--style-primary btn--size-medium">
              {t.grant}
            </button>
            <p id={`ta-members-help-${found.id}`}>{t.untilHelp}</p>
          </form>
          <form action={found.blocked ? unblockAccountAction : blockAccountAction}>
            <StateFields state={back} />
            <input type="hidden" name="memberId" value={found.id} />
            <button type="submit" className="btn btn--style-secondary btn--size-small">
              {found.blocked ? t.unblock : t.block}
            </button>
            {!found.blocked && <p>{t.blockHelp}</p>}
          </form>
        </div>
      </details>
    </li>
  )
}
