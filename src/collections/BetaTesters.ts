import type { CollectionConfig, FieldHook } from 'payload'

import { panelStrings } from '../lib/admin/strings'
import { invalidateBetaTesters } from '../lib/members/beta-testers'
import { normalize } from '../lib/members/flags'
import { isPanelUser } from './editorial-access'

const s = panelStrings.betaTesters

/** El correo se guarda como lo compara el servidor: sin espacios y en minúsculas. */
const normalizeEmail: FieldHook = ({ value }) =>
  typeof value === 'string' ? normalize(value) : value

// La lista de la beta cerrada (OPS-3) que Torre edita desde el panel. Con `MEMBERS_BETA=1`
// solo estos correos, más los de `MEMBERS_BETA_EMAILS`, se registran y entran en la web
// (src/lib/members/beta-testers.ts). Solo las cuentas del panel la ven y la tocan.
export const BetaTesters: CollectionConfig = {
  slug: 'beta-testers',
  labels: { singular: s.singular, plural: s.plural },
  admin: {
    useAsTitle: 'email',
    group: panelStrings.groups.settings,
    hideAPIURL: true,
    defaultColumns: ['email', 'note', 'createdAt'],
  },
  access: {
    read: isPanelUser,
    create: isPanelUser,
    update: isPanelUser,
    delete: isPanelUser,
  },
  hooks: {
    afterChange: [() => invalidateBetaTesters()],
    afterDelete: [() => invalidateBetaTesters()],
  },
  fields: [
    {
      name: 'email',
      type: 'email',
      label: s.email,
      required: true,
      unique: true,
      index: true,
      admin: { description: s.emailDescription },
      hooks: { beforeValidate: [normalizeEmail] },
    },
    {
      name: 'note',
      type: 'text',
      label: s.note,
      admin: { description: s.noteDescription },
    },
  ],
}
