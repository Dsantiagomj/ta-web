// Los iconos de los objetos y de los logros y las imágenes de los monstruos (DESIGN.md,
// Imagery): salen de dofusdude (src/lib/dofusdude/images.ts). Se importan una vez a Media al
// refrescar los datos del juego, con una clave por imagen (media.gameAsset), y el objeto, el
// monstruo o el logro enlaza el archivo. La web nunca los pide fuera al servir una página.
import type { Payload } from 'payload'

import type { Media } from '../../payload-types'
import { readNoteItems } from '../achievements/queries'
import { mapWithConcurrency } from '../concurrency'
import { dofusRewardNames } from '../dofus-guides/page'
import { noteItemNames } from '../guides/need-notes'
import { rewardNoteNames, type RichTextState } from '../guides/page'

export type GameImageKind = 'item' | 'monster' | 'achievement'

const COLLECTION = { item: 'items', monster: 'monsters' } as const
const DEFAULT_CONCURRENCY = 4

/** La clave del archivo en Media: una por imagen, así que los objetos que la comparten usan el mismo. */
export function gameImageKey(kind: GameImageKind, imageId: number): string {
  return `dofusdude-${kind}-image:${imageId}`
}

/**
 * La clave de esa imagen cuando venía de DofusDB, hasta 2026-12. Se sigue usando mientras no se
 * pueda traer la de dofusdude.
 */
export function oldGameImageKey(kind: GameImageKind, imageId: number): string {
  return `dofusdb-${kind}-image:${imageId}`
}

/**
 * Descarga las imágenes con esos IDs (el iconId de un objeto o de un logro, el gfxId de un
 * monstruo), todas de una vez. Las que no existan faltan en el resultado; lanza si no hay de
 * dónde traerlas.
 */
export type FetchGameImages = (
  kind: GameImageKind,
  imageIds: number[],
) => Promise<Map<number, Buffer>>

export interface RefreshGameImagesOptions {
  /** IDs (de Payload) de los objetos y monstruos cuyas imágenes se importan. */
  items?: number[]
  monsters?: number[]
  fetchImages: FetchGameImages
  log?: (message: string) => void
  concurrency?: number
}

export interface GameImageCounts {
  /** Archivos subidos y encontrados ya en Media por su clave. */
  imported: number
  reused: number
  /** Objetos y monstruos enlazados ahora a su imagen, o que ya la tenían. */
  linked: number
  unchanged: number
  /** Imágenes que no se pudieron traer: el siguiente refresco las reintenta. */
  failed: number
}

type Row = { id: number; name: string; iconId?: number | null; image?: number | Media | null }

/** Lo que suben y reutilizan las importaciones de imágenes del juego. */
export type ImportCounts = Pick<GameImageCounts, 'imported' | 'reused' | 'failed'>

/**
 * Los archivos de Media de unas imágenes del juego: los busca por su clave y descarga y sube los
 * que falten. `media` recibe el ID de cada imagen con su texto alternativo y devuelve el ID de su
 * archivo; si no se pudo traer (el siguiente refresco lo reintenta), el de la que vino de
 * DofusDB, o null. Una misma imagen pedida dos veces se sube una sola vez.
 */
export function gameImageImporter(
  payload: Payload,
  options: { fetchImages: FetchGameImages; log?: (message: string) => void },
) {
  const log = options.log ?? (() => {})
  const counts: ImportCounts = { imported: 0, reused: 0, failed: 0 }
  // Una promesa por clave: dos objetos con el mismo icono no lo suben dos veces a la vez.
  const byKey = new Map<string, Promise<number | null>>()
  // Las subidas van de una en una: dos a la vez pueden elegir el mismo nombre de archivo
  // libre y chocar con el índice único de media.filename.
  let uploads: Promise<unknown> = Promise.resolve()
  const serially = <T>(task: () => Promise<T>): Promise<T> => {
    const run = uploads.then(task, task)
    // Quien pidió la subida recibe su fallo (run); la cola solo necesita seguir con la siguiente.
    uploads = run.catch(() => {})
    return run
  }

  /** Los archivos que ya hay en Media con esas claves. */
  async function stored(keys: string[]): Promise<Map<string, number>> {
    const { docs } = await payload.find({
      collection: 'media',
      where: { gameAsset: { in: keys } },
      select: { gameAsset: true },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    return new Map(docs.map((doc) => [doc.gameAsset!, doc.id]))
  }

  async function upload(kind: GameImageKind, imageId: number, alt: string, data: Buffer) {
    const key = gameImageKey(kind, imageId)
    try {
      const created = await serially(() =>
        payload.create({
          collection: 'media',
          data: { alt, gameAsset: key },
          file: { data, mimetype: 'image/png', name: `${kind}-${imageId}.png`, size: data.length },
          depth: 0,
          overrideAccess: true,
        }),
      )
      counts.imported += 1
      return created.id
    } catch (error) {
      // La clave es única: si otra petición subió la misma imagen a la vez (dos clics en el
      // panel), se usa su archivo en lugar de dar la imagen por perdida.
      const raced = (await stored([key])).get(key)
      if (raced === undefined) throw error
      counts.reused += 1
      return raced
    }
  }

  async function bring(kind: GameImageKind, images: Map<number, string>) {
    const found = new Map<number, number | null>()
    const ids = [...images.keys()]
    const files = await stored(
      ids.flatMap((id) => [gameImageKey(kind, id), oldGameImageKey(kind, id)]),
    )
    const missing: number[] = []
    for (const id of ids) {
      const file = files.get(gameImageKey(kind, id))
      if (file === undefined) missing.push(id)
      else found.set(id, file)
    }
    counts.reused += found.size
    if (missing.length === 0) return found

    let downloaded = new Map<number, Buffer>()
    try {
      downloaded = await options.fetchImages(kind, missing)
    } catch (error) {
      log(`No se pudieron traer ${missing.length} imágenes (${kind}): ${String(error)}`)
    }
    await Promise.all(
      missing.map(async (id) => {
        const data = downloaded.get(id)
        try {
          if (!data) throw new Error('no ha llegado')
          found.set(id, await upload(kind, id, images.get(id)!, data))
        } catch (error) {
          counts.failed += 1
          log(`Imagen ${kind} ${id} no disponible: ${String(error)}`)
          found.set(id, files.get(oldGameImageKey(kind, id)) ?? null)
        }
      }),
    )
    return found
  }

  async function media(
    kind: GameImageKind,
    images: Map<number, string>,
  ): Promise<Map<number, number | null>> {
    const fresh = new Map([...images].filter(([id]) => !byKey.has(gameImageKey(kind, id))))
    if (fresh.size > 0) {
      const batch = bring(kind, fresh)
      for (const id of fresh.keys()) {
        byKey.set(
          gameImageKey(kind, id),
          batch.then((found) => found.get(id) ?? null),
        )
      }
    }
    const ids = await Promise.all(
      [...images.keys()].map(async (id) => [id, await byKey.get(gameImageKey(kind, id))!] as const),
    )
    return new Map(ids)
  }

  return { media, counts }
}

/**
 * Importa y enlaza las imágenes de esos objetos y monstruos. Cada archivo se busca por su
 * clave antes de descargar nada, así que repetirlo no duplica archivos aunque una pasada
 * anterior se cortara a medias. Sin iconId no hay imagen; si no se puede traer, el objeto se
 * queda con la que tenía, o sin ella (la página deja el hueco vacío), y el siguiente refresco lo
 * reintenta.
 */
export async function refreshGameImages(
  payload: Payload,
  options: RefreshGameImagesOptions,
): Promise<GameImageCounts> {
  const concurrency = options.concurrency ?? DEFAULT_CONCURRENCY
  const importer = gameImageImporter(payload, options)
  let linked = 0
  let unchanged = 0

  for (const kind of ['item', 'monster'] as const) {
    const ids = [...new Set(kind === 'item' ? (options.items ?? []) : (options.monsters ?? []))]
    if (ids.length === 0) continue
    const collection = COLLECTION[kind]
    const { docs } = await payload.find({
      collection,
      where: { id: { in: ids } },
      pagination: false,
      depth: 1,
      overrideAccess: true,
    })
    const pending: (Row & { iconId: number })[] = []
    for (const { iconId, ...doc } of docs as Row[]) {
      if (iconId == null) continue
      const key = gameImageKey(kind, iconId)
      if (typeof doc.image === 'object' && doc.image?.gameAsset === key) unchanged += 1
      else pending.push({ ...doc, iconId })
    }
    const files = await importer.media(kind, new Map(pending.map((doc) => [doc.iconId, doc.name])))
    await mapWithConcurrency(pending, concurrency, async (doc) => {
      const mediaId = files.get(doc.iconId) ?? null
      const current = typeof doc.image === 'object' ? doc.image?.id : doc.image
      if (mediaId === null || mediaId === current) return
      await payload.update({
        collection,
        id: doc.id,
        data: { image: mediaId },
        depth: 0,
        overrideAccess: true,
      })
      linked += 1
    })
  }
  return { ...importer.counts, linked, unchanged }
}

type Relation = number | { id: number } | null | undefined
type QuantityRow = { item?: Relation; monster?: Relation }
type BodyBlock = { blockType?: string; body?: BodyBlock[] | null; monsters?: QuantityRow[] | null }

function relationIds(rows: QuantityRow[] | null | undefined, field: 'item' | 'monster') {
  return (rows ?? []).flatMap((row) => {
    const value = row[field]
    if (value == null) return []
    return [typeof value === 'number' ? value : value.id]
  })
}

/** Los monstruos de los bloques Combate de un cuerpo, también dentro de los pasos. */
function fightMonsters(blocks: BodyBlock[] | null | undefined): number[] {
  return (blocks ?? []).flatMap((block) =>
    block.blockType === 'fight'
      ? relationIds(block.monsters, 'monster')
      : block.blockType === 'step'
        ? fightMonsters(block.body)
        : [],
  )
}

const addRelation = (set: Set<number>, value: unknown) => {
  if (typeof value === 'number') set.add(value)
  else if (typeof (value as { id?: unknown } | null)?.id === 'number') {
    set.add((value as { id: number }).id)
  }
}

/**
 * Los objetos y monstruos que Torre enlaza a mano en un documento, a cualquier profundidad:
 * `item` en Necesitarás, `monster` en los bloques Combate (también dentro de los pasos) y en
 * las almas, y `bosses` en los pasos de una checklist. Lo que guardó la importación no cuenta.
 */
function collectGameLinks(value: unknown, items: Set<number>, monsters: Set<number>): void {
  if (Array.isArray(value)) {
    for (const entry of value) collectGameLinks(entry, items, monsters)
    return
  }
  if (value == null || typeof value !== 'object') return
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'importSnapshot') continue
    if (key === 'item') addRelation(items, entry)
    else if (key === 'monster') addRelation(monsters, entry)
    else if (key === 'bosses' && Array.isArray(entry)) {
      for (const boss of entry) addRelation(monsters, boss)
    } else collectGameLinks(entry, items, monsters)
  }
}

/** Las colecciones de Torre que enlazan objetos o monstruos y que ningún hook importa. */
const HAND_LINKED = ['dofus-guides', 'checklists', 'pages', 'class-pages', 'dungeon-pages'] as const

/** Documentos por página al leer una colección entera. */
const PAGE_SIZE = 100

/** Lo común de cada página: sin poblar, con todos los permisos y en un orden que no cambia. */
const pageOptions = (page: number, limit: number) =>
  ({ page, limit, sort: 'id', depth: 0, overrideAccess: true }) as const

/**
 * Los documentos de una colección entera, página a página: las guías llevan todo su cuerpo, y
 * juntas en una sola respuesta ocupan mucha memoria.
 */
async function* allDocs<T>(
  limit: number,
  read: (options: ReturnType<typeof pageOptions>) => Promise<{ docs: T[]; hasNextPage: boolean }>,
): AsyncGenerator<T> {
  for (let page = 1; ; page += 1) {
    const { docs, hasNextPage } = await read(pageOptions(page, limit))
    yield* docs
    if (!hasNextPage) return
  }
}

/**
 * Lo que pinta alguna página: los objetos de las recompensas (también por tramo de nivel) y
 * requisitos de las misiones,
 * los de las recompensas de los logros y de sus páginas, los que piden las guías en su
 * resumen, y los
 * monstruos de los requisitos de las misiones, de los combates de las guías, los que
 * representan a un metalogro y los jefes de las mazmorras, y las ofrendas del Almanax. Y lo que Torre enlaza a mano en las
 * guías de Dofus, las checklists y las páginas del sitio, de clase y de mazmorra. Solo esos: el
 * catálogo entero son decenas de miles de objetos.
 */
export async function gameImageTargets(
  payload: Payload,
  { pageSize = PAGE_SIZE }: { pageSize?: number } = {},
): Promise<{ items: number[]; monsters: number[] }> {
  const items = new Set<number>()
  const monsters = new Set<number>()
  const quests = allDocs(pageSize, (page) =>
    payload.find({
      ...page,
      collection: 'quests',
      select: {
        rewards: { items: true, byLevel: true },
        needs: { items: true, monsters: true },
      },
    }),
  )
  for await (const quest of quests) {
    for (const id of relationIds(quest.rewards?.items, 'item')) items.add(id)
    for (const tier of quest.rewards?.byLevel ?? []) {
      for (const id of relationIds(tier.items, 'item')) items.add(id)
    }
    for (const id of relationIds(quest.needs?.items, 'item')) items.add(id)
    for (const id of relationIds(quest.needs?.monsters, 'monster')) monsters.add(id)
  }
  const achievements = allDocs(pageSize, (page) =>
    payload.find({ ...page, collection: 'achievements', select: { rewards: { items: true } } }),
  )
  for await (const achievement of achievements) {
    for (const id of relationIds(achievement.rewards?.items, 'item')) items.add(id)
  }
  // Y los que Torre pone en las recompensas de una página de logro, borradores incluidos.
  const pages = allDocs(pageSize, (page) =>
    payload.find({
      ...page,
      collection: 'achievement-pages',
      draft: true,
      select: { rewards: { items: true } },
    }),
  )
  for await (const page of pages) {
    for (const id of relationIds(page.rewards?.items, 'item')) items.add(id)
  }
  // El representante de un metalogro puede ser un monstruo: su imagen es el arte del índice.
  const groups = allDocs(pageSize, (page) =>
    payload.find({
      ...page,
      collection: 'achievement-groups',
      draft: true,
      select: { representative: true },
    }),
  )
  for await (const group of groups) {
    const chosen = group.representative
    if (chosen?.relationTo !== 'monsters') continue
    monsters.add(typeof chosen.value === 'number' ? chosen.value : chosen.value.id)
  }
  // Los jefes de las mazmorras: «Necesitarás en total» pinta el de la mazmorra que nombra
  // una nota. Son unos 140, y así no depende de qué guía nombra cuál.
  const dungeons = allDocs(pageSize, (page) =>
    payload.find({ ...page, collection: 'dungeons', select: { bosses: true } }),
  )
  for await (const dungeon of dungeons) {
    for (const boss of dungeon.bosses ?? []) {
      monsters.add(typeof boss === 'number' ? boss : boss.id)
    }
  }
  const guides = allDocs(pageSize, (page) =>
    payload.find({
      ...page,
      collection: 'quest-guides',
      draft: true,
      select: {
        body: true,
        summary: {
          needs: { items: true, notes: true },
          rewardItems: true,
          rewardLevels: true,
          rewardNotes: true,
          rewards: true,
        },
      },
    }),
  )
  const noteNames = new Set<string>()
  for await (const guide of guides) {
    for (const name of noteItemNames(guide.summary?.needs?.notes)) noteNames.add(name)
    // Y los de sus notas de Recompensas (Otras recompensas y Recompensas en texto).
    for (const name of rewardNoteNames(guide.summary?.rewardNotes, guide.summary?.rewards)) {
      noteNames.add(name)
    }
    for (const id of relationIds(guide.summary?.needs?.items, 'item')) items.add(id)
    for (const id of relationIds(guide.summary?.rewardItems, 'item')) items.add(id)
    for (const tier of guide.summary?.rewardLevels ?? []) {
      for (const id of relationIds(tier.items, 'item')) items.add(id)
    }
    for (const id of fightMonsters(guide.body as BodyBlock[])) monsters.add(id)
  }
  // Las Recompensas de texto de las guías de Dofus: sus líneas que nombran un objeto.
  const dofusGuides = allDocs(pageSize, (page) =>
    payload.find({ ...page, collection: 'dofus-guides', draft: true, select: { rewards: true } }),
  )
  for await (const guide of dofusGuides) {
    for (const name of dofusRewardNames(guide.rewards as RichTextState | null)) noteNames.add(name)
  }
  // Las ofrendas del Almanax.
  const almanax = allDocs(pageSize, (page) =>
    payload.find({ ...page, collection: 'almanax-days', select: { item: true } }),
  )
  for await (const day of almanax) addRelation(items, day.item)
  // Los objetos que nombra una nota de Necesitarás o de Recompensas: la guía, «Necesitarás en
  // total» y la ficha de Dofus los pintan con su icono aunque nadie los enlace.
  const noteItems = await readNoteItems(payload, [...noteNames], { overrideAccess: true })
  for (const item of noteItems.values()) items.add(item.id)
  // Borradores incluidos, como las guías: lo que Torre enlaza tiene imagen antes de publicar.
  for (const collection of HAND_LINKED) {
    for await (const doc of allDocs(pageSize, (page) =>
      payload.find({ ...page, collection, draft: true }),
    )) {
      // El Dofus de una guía es un objeto; el `dofus` de un paso es una guía de Dofus.
      if (collection === 'dofus-guides') addRelation(items, (doc as { dofus?: unknown }).dofus)
      collectGameLinks(doc, items, monsters)
    }
  }
  // Y los que ya nadie enlaza, pero aún llevan la imagen que vino de DofusDB.
  for (const [kind, ids] of [
    ['item', items],
    ['monster', monsters],
  ] as const) {
    const { docs } = await payload.find({
      collection: COLLECTION[kind],
      where: { 'image.gameAsset': { like: oldGameImageKey(kind, 0).slice(0, -1) } },
      select: {},
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    for (const { id } of docs) ids.add(id)
  }
  return { items: [...items], monsters: [...monsters] }
}
