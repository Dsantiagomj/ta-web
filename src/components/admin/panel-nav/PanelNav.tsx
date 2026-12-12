import { getTranslation } from '@payloadcms/translations'
import { NavHamburger, NavWrapper } from '@payloadcms/next/client'
import { Logout } from '@payloadcms/ui'
import Link from 'next/link'
import type { I18n } from '@payloadcms/translations'
import type { Payload, SanitizedPermissions, TypedUser } from 'payload'

import { canModerateComments, isAdminUser } from '@/collections/editorial-access'
import { pendingFor } from '@/components/admin/comments/moderation'
import { PanelIcon } from '@/components/admin/PanelBrand'
import { navStrings } from '@/lib/admin/nav-strings'
import { buildPanelNav, pickNavEntities, type ConfigEntity } from '@/lib/admin/panel-nav'
import { panelStrings } from '@/lib/admin/strings'

import { PanelNavClient } from './PanelNavClient'
import { PanelSearch } from './PanelSearch'

// El menú lateral del panel (admin.components.Nav, S1). Sustituye a DefaultNav de Payload y
// conserva sus piezas: NavWrapper (el cajón del móvil), NavHamburger (cerrarlo) y Logout.
// Las colecciones y los globales que enseña son los mismos que enseñaría Payload: los
// visibles que la cuenta puede leer. Solo cambia cómo se reparten (src/lib/admin/panel-nav.ts).

type NavProps = {
  i18n: I18n
  payload: Payload
  permissions: SanitizedPermissions
  user?: TypedUser | null
  visibleEntities: { collections: string[]; globals: string[] }
}

type Label = string | Record<string, string> | ((args: { i18n: I18n; t: I18n['t'] }) => string)

/** El nombre de una colección (en plural) o de un global, en el idioma del panel. */
const labelText = (label: Label | undefined, i18n: I18n, fallback: string): string => {
  const resolved = typeof label === 'function' ? label({ i18n, t: i18n.t }) : label
  return resolved ? getTranslation(resolved, i18n) : fallback
}

export async function PanelNav({ i18n, payload, permissions, user, visibleEntities }: NavProps) {
  const { collections, globals, routes } = payload.config

  const entities: ConfigEntity[] = [
    ...collections.map((collection) => ({
      kind: 'collection' as const,
      slug: collection.slug,
      group: collection.admin?.group,
      label: labelText(collection.labels?.plural as Label | undefined, i18n, collection.slug),
    })),
    ...globals.map((global) => ({
      kind: 'global' as const,
      slug: global.slug,
      group: global.admin?.group,
      label: labelText(global.label as Label | undefined, i18n, global.slug),
    })),
  ]

  // El número de pendientes solo se consulta a quien puede moderar. Si la base falla, el menú
  // sale igual, sin número.
  const pending = canModerateComments(user)
    ? await pendingFor(payload.db.drizzle, user).catch(() => 0)
    : null

  const model = buildPanelNav(
    pickNavEntities(entities, { visible: visibleEntities, permissions }),
    {
      members: isAdminUser(user),
      ...(pending === null ? {} : { comments: { pending } }),
    },
  )

  return (
    <NavWrapper baseClass="nav">
      <nav className="nav__wrap ta-nav" aria-label={navStrings.menuLabel}>
        {/* El emblema de Torrente Arcano, no el cuadrado «TA»: el nombre lo da el texto. */}
        <Link className="ta-nav__brand" href={routes.admin} prefetch={false}>
          <span className="ta-nav__mark" aria-hidden="true">
            <PanelIcon />
          </span>
          <span className="ta-nav__name">
            {panelStrings.brand.top} {panelStrings.brand.accent}
            <small>{panelStrings.brand.panel}</small>
          </span>
        </Link>
        <PanelSearch />
        <PanelNavClient model={model}>
          <Logout />
        </PanelNavClient>
      </nav>
      <div className="nav__header">
        <div className="nav__header-content">
          <NavHamburger baseClass="nav" />
        </div>
      </div>
    </NavWrapper>
  )
}
