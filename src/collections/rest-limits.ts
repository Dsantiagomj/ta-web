import type {
  CollectionBeforeOperationHook,
  CollectionConfig,
  CollectionSlug,
  PayloadRequest,
} from 'payload'

// Topes de la API REST de Payload para quien lee sin cuenta del panel (y de GraphQL, por si
// vuelve: está apagado en src/payload.config.ts). En producción el host del sitio ya no sirve
// esa API (src/lib/site/panel-host.ts); esto cubre los hosts que sí: el del panel y dev, que es
// público. Las cuentas del panel no tienen tope (sus campos de relación piden de una vez todos
// los documentos que tienen elegidos) y el local API, con el que se pintan las páginas, tampoco.

/** La profundidad cuando la petición no la pide. */
export const REST_DEFAULT_DEPTH = 1
/** La profundidad máxima que se puede pedir. */
export const REST_MAX_DEPTH = 2
/** Documentos por página como máximo, en las colecciones que no tienen el suyo. */
export const REST_MAX_LIMIT = 100

/** Topes por colección: solo nombres de colecciones que existen (un error de escritura no compila). */
export type RestMaxLimits = Readonly<Partial<Record<CollectionSlug, number>>>

/**
 * El tope de documentos por página de cada colección, cuando es más bajo que REST_MAX_LIMIT:
 * las de Torre, cuyos documentos pesan mucho (una checklist lleva cientos de pasos). Ninguno
 * baja de 10, la página por defecto de Payload. Una colección nueva usa REST_MAX_LIMIT hasta que
 * se añada aquí.
 */
export const REST_MAX_LIMITS: RestMaxLimits = {
  checklists: 10,
  'quest-guides': 25,
  'achievement-pages': 25,
  'achievement-groups': 25,
  'dofus-guides': 25,
  pages: 25,
  'class-pages': 25,
  'dungeon-pages': 25,
}

/** El tope de documentos por página de una colección. */
export function maxLimitOf(slug: string, limits: RestMaxLimits = REST_MAX_LIMITS): number {
  return limits[slug as CollectionSlug] ?? REST_MAX_LIMIT
}

/** Si la lectura llega de fuera (REST o GraphQL) y sin cuenta del panel. */
const anonymousOutside = (req: PayloadRequest) =>
  (req.payloadAPI === 'REST' || req.payloadAPI === 'GraphQL') && !req.user

/**
 * El hook beforeOperation que pone los topes a una lectura anónima de fuera: `depth` (la de
 * siempre, REST_DEFAULT_DEPTH, si falta; nunca más de REST_MAX_DEPTH), `limit` (nunca más de
 * `maxLimit`; 0, que en Payload es sin límite, pasa a ser `maxLimit`) y `pagination` (siempre
 * encendida). Lo demás no lo toca.
 */
export function restReadLimits(maxLimit: number = REST_MAX_LIMIT): CollectionBeforeOperationHook {
  return function restReadLimitsHook({ args, operation, req }) {
    if (operation !== 'read' && operation !== 'readDistinct') return args
    if (!anonymousOutside(req)) return args
    const capped: Record<string, unknown> = { ...args }
    const depth: unknown = args.depth
    capped.depth =
      typeof depth === 'number' && depth >= 0 ? Math.min(depth, REST_MAX_DEPTH) : REST_DEFAULT_DEPTH
    if ('limit' in args && args.limit !== undefined) {
      const limit: unknown = args.limit
      capped.limit = typeof limit === 'number' && limit > 0 ? Math.min(limit, maxLimit) : maxLimit
    }
    if ('pagination' in args && args.pagination === false) {
      capped.pagination = true
      if (capped.limit === undefined) capped.limit = maxLimit
    }
    return capped as typeof args
  }
}

/**
 * Las colecciones con el tope de restReadLimits, el de cada una según `limits`, después de sus
 * propios beforeOperation.
 */
export function withRestLimits(
  collections: CollectionConfig[],
  limits: RestMaxLimits = REST_MAX_LIMITS,
): CollectionConfig[] {
  return collections.map((collection) => ({
    ...collection,
    hooks: {
      ...collection.hooks,
      beforeOperation: [
        ...(collection.hooks?.beforeOperation ?? []),
        restReadLimits(maxLimitOf(collection.slug, limits)),
      ],
    },
  }))
}
