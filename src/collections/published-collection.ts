import type {
  Access,
  CollectionAdminOptions,
  CollectionBeforeDeleteHook,
  CollectionBeforeOperationHook,
  CollectionBeforeValidateHook,
  CollectionConfig,
  JSONField,
} from 'payload'

import { withPublishStatus } from '../lib/admin/live-preview'
import { panelStrings } from '../lib/admin/strings'
import { contentDateField, isContentDateCollection, trackContentDate } from './content-date'
import {
  clearOnDuplicate,
  importMarkerAccess,
  isPanelUser,
  readPublishedOrAll,
} from './editorial-access'
import type { SlugRedirectCollection } from '../lib/redirects/slug-redirects'
import type { publicRevalidation } from './public-change'
import { rejectSharedSlug } from './root-slug'
import { applySlugMove, trackSlugMove } from './slug-redirects'

// Lo que comparten las colecciones que Torre edita y publica en /<slug>: quién las lee y las
// edita, los borradores, el espacio de direcciones, las redirecciones, «Actualizado el» y la
// caché. Cada una pone sus campos, quién la borra y lo que solo hace ella.

type OwnConfig = Pick<
  CollectionConfig,
  'labels' | 'fields' | 'defaultSort' | 'disableDuplicate' | 'endpoints'
>

export interface PublishedCollectionOptions extends OwnConfig {
  /** Los metalogros no: su dirección es un ancla de /metalogros. */
  slug: SlugRedirectCollection
  admin: Omit<CollectionAdminOptions, 'group' | 'hideAPIURL'>
  /** Quién borra. Cada colección tiene su regla (AGENTS.md, Payload rules): se escribe siempre. */
  canDelete: Access
  /** Los hooks que caducan su caché (src/collections/revalidate-guides.ts). */
  revalidation: ReturnType<typeof publicRevalidation>
  beforeOperation?: CollectionBeforeOperationHook[]
  /** Lo que rellena la dirección: corre antes de mirar si está libre. */
  beforeSlugCheck?: CollectionBeforeValidateHook[]
  afterSlugCheck?: CollectionBeforeValidateHook[]
  /** Qué se niega a borrar (refuseReferencedDelete). Sin nada, se borra aunque otra página la use. */
  beforeDelete?: CollectionBeforeDeleteHook[]
}

/** Una colección que Torre edita y publica. */
export function publishedCollection({
  slug,
  admin,
  canDelete,
  revalidation,
  beforeOperation,
  beforeSlugCheck = [],
  afterSlugCheck = [],
  beforeDelete,
  fields,
  ...own
}: PublishedCollectionOptions): CollectionConfig {
  const dated = isContentDateCollection(slug)
  return {
    ...own,
    slug,
    admin: { group: panelStrings.groups.content, hideAPIURL: true, ...admin },
    access: {
      read: readPublishedOrAll,
      create: isPanelUser,
      update: isPanelUser,
      delete: canDelete,
    },
    versions: { drafts: true, maxPerDoc: 50 },
    hooks: {
      ...(beforeOperation && { beforeOperation }),
      beforeValidate: [...beforeSlugCheck, rejectSharedSlug(slug), ...afterSlugCheck],
      // Borradores incluidos: es barato y cubre despublicar. La fila publicada se lee después de
      // fijar la fecha del contenido, como se guarda.
      beforeChange: [
        trackSlugMove(slug),
        ...(dated ? [trackContentDate(slug)] : []),
        revalidation.beforeChange,
      ],
      afterChange: [revalidation.afterChange, applySlugMove(slug)],
      ...(beforeDelete && { beforeDelete }),
      afterDelete: [revalidation.afterDelete],
    },
    // «Actualizado el»: cuándo publicó Torre un cambio del contenido (D-03).
    fields: withPublishStatus(dated ? [...fields, contentDateField] : fields),
  }
}

/**
 * Lo último que escribió la importación, campo a campo: al repetirla, un campo que ya no coincide
 * lo cambió Torre y no se toca. No sale en el panel, solo lo cambia un administrador, y la copia
 * de un documento empieza sin él: es del editor que la hace.
 */
export const importSnapshotField = (): JSONField => ({
  name: 'importSnapshot',
  type: 'json',
  access: importMarkerAccess,
  hooks: { beforeDuplicate: [clearOnDuplicate] },
  admin: { hidden: true },
})
