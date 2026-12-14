import type { FieldHook, GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { isAdmin } from '../collections/editorial-access'
import { revalidateAds } from '../collections/revalidate-guides'
import { panelStrings } from '../lib/admin/strings'
import { DEFAULT_NETWORKS, parseAdScript } from '../lib/ads/networks'
import { adsStrings as s } from '../lib/ads/strings'
import { validateAdDashboard, validateAdScript } from '../lib/ads/validate'

/** Al guardar, la siguiente visita carga las redes nuevas y lee el ads.txt nuevo. */
const revalidateAdsAfterChange: GlobalAfterChangeHook = ({ doc }) => {
  revalidateAds()
  return doc
}

/**
 * Torre pega la etiqueta <script> que da la red: se guarda su dirección y, si la lleva, se marca
 * crossorigin. Lo que no se entiende se deja como está, para que la validación diga por qué.
 */
const scriptFromTag: FieldHook = ({ value, siblingData }) => {
  if (typeof value !== 'string' || !value.trim().startsWith('<')) return value
  const parsed = parseAdScript(value)
  if ('problem' in parsed) return value
  if (parsed.crossOrigin && siblingData) siblingData.crossOrigin = true
  return parsed.src
}

// «Publicidad» (Ajustes): las redes de anuncios que carga la web (src/lib/ads/networks.ts). Solo
// los administradores la abren: el script de una red corre en todas las páginas. La web la lee en
// caché (src/lib/ads/load.ts); ADS_ENABLED (Railway) sigue siendo el permiso que abre la CSP.
export const Ads: GlobalConfig = {
  slug: 'ads',
  label: s.label,
  admin: { group: panelStrings.groups.settings, hideAPIURL: true, description: s.intro },
  access: { read: isAdmin, update: isAdmin },
  hooks: { afterChange: [revalidateAdsAfterChange] },
  fields: [
    {
      name: 'enabled',
      label: s.enabled.label,
      type: 'checkbox',
      defaultValue: true,
      admin: { description: s.enabled.description },
    },
    {
      name: 'networks',
      label: s.networks.label,
      labels: { singular: s.networks.singular, plural: s.networks.plural },
      type: 'array',
      defaultValue: DEFAULT_NETWORKS,
      admin: {
        description: s.networks.description,
        components: {
          RowLabel: {
            path: '/components/admin/RowLabels#TextRowLabel',
            clientProps: { singular: s.networks.singular, field: 'name' },
          },
        },
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', label: s.name.label, type: 'text', required: true },
            {
              name: 'active',
              label: s.active.label,
              type: 'checkbox',
              defaultValue: true,
              admin: { description: s.active.description },
            },
          ],
        },
        {
          name: 'script',
          label: s.script.label,
          type: 'text',
          required: true,
          hooks: { beforeValidate: [scriptFromTag] },
          validate: validateAdScript,
          admin: {
            description: s.script.description,
            components: { Field: '/components/admin/ValidatedTextField#AdScriptField' },
          },
        },
        {
          name: 'crossOrigin',
          label: s.crossOrigin.label,
          type: 'checkbox',
          defaultValue: false,
          admin: { description: s.crossOrigin.description },
        },
        {
          name: 'waitsForConsent',
          label: s.waitsForConsent.label,
          type: 'checkbox',
          defaultValue: true,
          admin: { description: s.waitsForConsent.description },
        },
        {
          name: 'adsTxt',
          label: s.adsTxt.label,
          type: 'textarea',
          admin: { description: s.adsTxt.description },
        },
        {
          name: 'dashboard',
          label: s.dashboard.label,
          type: 'text',
          validate: validateAdDashboard,
          admin: {
            components: {
              Field: '/components/admin/ValidatedTextField#AdDashboardField',
              Description: '/components/admin/AdDashboardLink#AdDashboardLink',
            },
          },
        },
      ],
    },
  ],
}
