import type { Field, GlobalAfterChangeHook } from 'payload'

import { revalidateSiteCopy } from '../collections/revalidate-guides'

// Lo que comparten «Ajustes del sitio» y «Portada e índices».

/** Al guardar, la siguiente visita lee los textos nuevos (src/lib/site-copy/cache.ts). */
export const revalidateSiteCopyAfterChange: GlobalAfterChangeHook = ({ doc }) => {
  revalidateSiteCopy()
  return doc
}

/**
 * Un texto de Torre, que empieza con el de siempre: la web pone ese mismo si lo deja vacío
 * (src/lib/site-copy/resolve.ts). Los largos van en un cuadro de varias líneas. Con `retired`,
 * la página ya no lo enseña: el panel tampoco, y lo que Torre escribió se queda guardado.
 */
export function copyField(
  name: string,
  label: string,
  defaultValue: string,
  {
    long = false,
    retired = false,
    description,
  }: { long?: boolean; retired?: boolean; description?: string } = {},
): Field {
  // Bajo el campo: si la web enseña el texto por defecto o el de Torre, y cómo volver al de
  // siempre (odd/tasks/panel-escritura.md, S9). La ayuda del campo va dentro del mismo aviso.
  const admin = {
    admin: {
      hidden: retired,
      components: {
        Description: {
          path: '/components/page-admin/CopyDefaultDescription#CopyDefaultDescription',
          clientProps: { ...(description ? { help: description } : {}), defaultText: defaultValue },
        },
      },
    },
  }
  const base = { name, label, localized: true, defaultValue, ...admin }
  return long ? { ...base, type: 'textarea' } : { ...base, type: 'text' }
}
