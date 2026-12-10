'use server'

// Acciones de servidor de la vista «Premium de la beta» (ENT-2). Una acción de servidor es un
// POST que cualquiera puede lanzar a mano: el usuario del panel sale de la cookie de Payload
// en cada llamada y `grants` vuelve a exigir que sea administrador. Los miembros no son
// usuarios de Payload: su cookie de sesión no abre nada aquí.
import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import {
  GrantError,
  endOfDayInColombia,
  grantPremium,
  revokeEntitlement,
} from '@/lib/members/grants'

import { MEMBERS_PATH } from './path'

type Notice = 'granted' | 'revoked' | GrantError['code'] | 'invalid'

const text = (data: FormData, key: string) => {
  const value = data.get(key)
  return typeof value === 'string' ? value : ''
}

/** Vuelve a la vista con la misma búsqueda y un aviso. */
function back(adminRoute: string, query: string, notice: Notice): never {
  const params = new URLSearchParams()
  if (query) params.set('q', query)
  params.set('notice', notice)
  redirect(`${adminRoute}${MEMBERS_PATH}?${params.toString()}`)
}

/** El panel y el usuario de esta petición. Sin sesión del panel, `user` es `null`. */
async function panelRequest() {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return { payload, user, adminRoute: payload.config.routes.admin }
}

export async function grantPremiumAction(data: FormData): Promise<void> {
  const { payload, user, adminRoute } = await panelRequest()
  const query = text(data, 'q')
  const until = endOfDayInColombia(text(data, 'until'))
  if (!until) back(adminRoute, query, 'invalid')
  try {
    await grantPremium(payload.db.drizzle, user, { memberId: text(data, 'memberId'), until })
  } catch (error) {
    if (error instanceof GrantError) back(adminRoute, query, error.code)
    throw error
  }
  back(adminRoute, query, 'granted')
}

export async function revokePremiumAction(data: FormData): Promise<void> {
  const { payload, user, adminRoute } = await panelRequest()
  const query = text(data, 'q')
  try {
    await revokeEntitlement(payload.db.drizzle, user, {
      entitlementId: text(data, 'entitlementId'),
    })
  } catch (error) {
    if (error instanceof GrantError) back(adminRoute, query, error.code)
    throw error
  }
  back(adminRoute, query, 'revoked')
}
