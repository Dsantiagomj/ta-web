'use server'

// Acciones de servidor de la vista «Cuentas de la web» (ENT-2). Una acción de servidor es un
// POST que cualquiera puede lanzar a mano: el usuario del panel sale de la cookie de Payload
// en cada llamada y `grants` y `device-report` vuelven a exigir que sea administrador. Los
// miembros no son usuarios de Payload: su cookie de sesión no abre nada aquí.
import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { blockMember, unblockMember } from '@/lib/members/device-report'
import {
  GrantError,
  endOfDayInColombia,
  grantPremium,
  revokeEntitlement,
  type GrantActor,
} from '@/lib/members/grants'

import { assignPayment } from '@/lib/support/panel'

import { cleanText, listHref, readListState } from './path'

type Notice = 'granted' | 'revoked' | 'blocked' | 'unblocked' | GrantError['code']
type Drizzle = Parameters<typeof grantPremium>[0]

const text = (data: FormData, key: string) => {
  const value = data.get(key)
  return typeof value === 'string' ? cleanText(value) : ''
}

/** Hace el cambio con el usuario del panel de esta petición y vuelve a la misma lista con un aviso. */
async function run(
  data: FormData,
  done: Notice,
  change: (db: Drizzle, user: GrantActor) => Promise<void>,
): Promise<never> {
  const payload = await getPayload({ config })
  // Sin sesión del panel, `user` es `null`.
  const { user } = await payload.auth({ headers: await headers() })
  let notice = done
  try {
    await change(payload.db.drizzle, user)
  } catch (error) {
    if (!(error instanceof GrantError)) throw error
    notice = error.code
  }
  const state = readListState((key) => text(data, key))
  redirect(listHref(payload.config.routes.admin, state, notice))
}

export async function grantPremiumAction(data: FormData): Promise<void> {
  await run(data, 'granted', async (db, user) => {
    const until = endOfDayInColombia(text(data, 'until'))
    if (!until) throw new GrantError('invalid', 'Ese día no existe.')
    await grantPremium(db, user, { memberId: text(data, 'memberId'), until })
  })
}

export async function assignPaymentAction(data: FormData): Promise<void> {
  await run(data, 'granted', (db, user) =>
    assignPayment(db, user, {
      paymentId: text(data, 'paymentId'),
      email: text(data, 'email'),
      days: data.has('days') ? Number(text(data, 'days')) : undefined,
    }),
  )
}

export async function revokePremiumAction(data: FormData): Promise<void> {
  await run(data, 'revoked', (db, user) =>
    revokeEntitlement(db, user, { entitlementId: text(data, 'entitlementId') }),
  )
}

export async function blockAccountAction(data: FormData): Promise<void> {
  await run(data, 'blocked', (db, user) =>
    blockMember(db, user, { memberId: text(data, 'memberId') }),
  )
}

export async function unblockAccountAction(data: FormData): Promise<void> {
  await run(data, 'unblocked', (db, user) =>
    unblockMember(db, user, { memberId: text(data, 'memberId') }),
  )
}
