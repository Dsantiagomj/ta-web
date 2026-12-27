import type { Payload } from 'payload'
import sharp from 'sharp'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  gameImageKey,
  gameImageTargets,
  oldGameImageKey,
  refreshGameImages,
  type GameImageKind,
} from '@/lib/dofusdb/game-images'
import type { Item, Media, Monster } from '@/payload-types'

import { startPayload, tinyPng } from './payload'

// Los iconos de objetos y las imágenes de monstruos: se importan a Media una sola vez, con
// su clave, y se enlazan desde el objeto o el monstruo. dofusdude se sustituye por una
// función que pinta un PNG de 128px.

const ITEM_IDS = [990_001, 990_002, 990_003]
const MONSTER_IDS = [990_101]

function imageFetcher() {
  const calls: string[] = []
  let failing = false
  const fetchImages = async (kind: GameImageKind, ids: number[]) => {
    calls.push(`${kind} ${ids.join(',')}`)
    if (failing) throw new Error('HTTP 503')
    const png = await sharp({
      create: {
        width: 128,
        height: 128,
        channels: 4,
        background: { r: 90, g: 160, b: 40, alpha: 1 },
      },
    })
      .png()
      .toBuffer()
    // El 0 no está en dofusdude.
    return new Map(ids.filter((id) => id !== 0).map((id) => [id, png]))
  }
  return {
    calls,
    fetchImages,
    fail: (value: boolean) => {
      failing = value
    },
  }
}

let payload: Payload
let items: Item[]
let monster: Monster

async function cleanUp() {
  await payload.delete({ collection: 'items', where: { dofusId: { in: ITEM_IDS } } })
  await payload.delete({ collection: 'monsters', where: { dofusId: { in: MONSTER_IDS } } })
  await payload.delete({ collection: 'media', where: { gameAsset: { like: '-image:' } } })
}

async function reload<T extends 'items' | 'monsters'>(collection: T, id: number) {
  return payload.findByID({ collection, id, depth: 1 })
}

async function imageMedia(): Promise<Media[]> {
  const { docs } = await payload.find({
    collection: 'media',
    where: { gameAsset: { like: '-image:' } },
    pagination: false,
    depth: 0,
  })
  return docs
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

beforeEach(async () => {
  await cleanUp()
  // Los dos primeros comparten icono, como muchos objetos del juego; el tercero no tiene.
  items = await Promise.all(
    [
      { dofusId: ITEM_IDS[0]!, name: 'Pico de tofu', iconId: 47037 },
      { dofusId: ITEM_IDS[1]!, name: 'Pico de tofu dorado', iconId: 47037 },
      { dofusId: ITEM_IDS[2]!, name: 'Sin icono', iconId: null },
    ].map((data) => payload.create({ collection: 'items', data, depth: 0 })),
  )
  monster = await payload.create({
    collection: 'monsters',
    data: { dofusId: MONSTER_IDS[0]!, name: 'Ramán famélico', iconId: 241 },
    depth: 0,
  })
})

describe('refreshGameImages', () => {
  it('importa cada icono una vez, con su clave y un nombre como alt, y lo enlaza', async () => {
    const images = imageFetcher()
    const counts = await refreshGameImages(payload, {
      items: items.map((item) => item.id),
      monsters: [monster.id],
      fetchImages: images.fetchImages,
    })

    expect(counts).toEqual({ imported: 2, reused: 0, linked: 3, unchanged: 0, failed: 0 })
    expect(images.calls).toEqual(['item 47037', 'monster 241'])
    const first = (await reload('items', items[0]!.id)).image as Media
    const second = (await reload('items', items[1]!.id)).image as Media
    expect(first.gameAsset).toBe(gameImageKey('item', 47037))
    // El alt es el nombre del primer objeto que lo usa; los dos comparten archivo.
    expect(['Pico de tofu', 'Pico de tofu dorado']).toContain(first.alt)
    expect([first.width, first.height]).toEqual([128, 128])
    expect(second.id).toBe(first.id)
    expect((await reload('items', items[2]!.id)).image).toBeFalsy()
    const image = (await reload('monsters', monster.id)).image as Media
    expect(image.gameAsset).toBe(gameImageKey('monster', 241))
  })

  it('repetirlo no descarga ni sube nada', async () => {
    const options = { items: items.map((item) => item.id), monsters: [monster.id] }
    await refreshGameImages(payload, { ...options, fetchImages: imageFetcher().fetchImages })
    const before = await imageMedia()

    const again = imageFetcher()
    const counts = await refreshGameImages(payload, { ...options, fetchImages: again.fetchImages })

    expect(counts).toEqual({ imported: 0, reused: 0, linked: 0, unchanged: 3, failed: 0 })
    expect(again.calls).toEqual([])
    expect((await imageMedia()).map((media) => media.id)).toEqual(before.map((media) => media.id))
  })

  it('reutiliza un archivo ya subido con su clave aunque el objeto no lo enlace', async () => {
    await refreshGameImages(payload, {
      items: [items[0]!.id],
      fetchImages: imageFetcher().fetchImages,
    })
    await payload.update({ collection: 'items', id: items[0]!.id, data: { image: null } })

    const again = imageFetcher()
    const counts = await refreshGameImages(payload, {
      items: [items[0]!.id],
      fetchImages: again.fetchImages,
    })

    expect(counts).toMatchObject({ imported: 0, reused: 1, linked: 1 })
    expect(again.calls).toEqual([])
  })

  it('si no se puede descargar, no enlaza nada y el siguiente refresco lo reintenta', async () => {
    const images = imageFetcher()
    images.fail(true)
    const counts = await refreshGameImages(payload, {
      monsters: [monster.id],
      fetchImages: images.fetchImages,
    })

    expect(counts).toMatchObject({ imported: 0, linked: 0, failed: 1 })
    expect((await reload('monsters', monster.id)).image).toBeFalsy()
    images.fail(false)
    expect(
      await refreshGameImages(payload, { monsters: [monster.id], fetchImages: images.fetchImages }),
    ).toMatchObject({ imported: 1, linked: 1 })
  })

  it('una imagen que dofusdude no trae no impide las demás', async () => {
    await payload.update({ collection: 'items', id: items[0]!.id, data: { iconId: 0 } })
    const counts = await refreshGameImages(payload, {
      items: items.map((item) => item.id),
      fetchImages: imageFetcher().fetchImages,
    })

    expect(counts).toMatchObject({ imported: 1, linked: 1, failed: 1 })
    expect((await reload('items', items[0]!.id)).image).toBeFalsy()
  })

  it('cambia la que vino de DofusDB por la de dofusdude, y si falla deja la que había', async () => {
    const old = await payload.create({
      collection: 'media',
      data: { alt: 'Pico de tofu', gameAsset: oldGameImageKey('item', 47037) },
      file: tinyPng(),
    })
    await payload.update({ collection: 'items', id: items[0]!.id, data: { image: old.id } })
    const images = imageFetcher()
    const options = { items: [items[0]!.id], fetchImages: images.fetchImages }

    images.fail(true)
    expect(await refreshGameImages(payload, options)).toMatchObject({ linked: 0, failed: 1 })
    expect((await reload('items', items[0]!.id)).image).toMatchObject({ id: old.id })

    images.fail(false)
    expect(await refreshGameImages(payload, options)).toMatchObject({ imported: 1, linked: 1 })
    expect((await reload('items', items[0]!.id)).image).toMatchObject({
      gameAsset: gameImageKey('item', 47037),
    })
  })
})

describe('gameImageTargets', () => {
  it('un objeto o un monstruo que nadie enlaza, si aún lleva la imagen de DofusDB', async () => {
    const [icon, art] = await Promise.all(
      [oldGameImageKey('item', 47037), oldGameImageKey('monster', 241)].map((gameAsset) =>
        payload.create({
          collection: 'media',
          data: { alt: 'De DofusDB', gameAsset },
          file: tinyPng(),
        }),
      ),
    )
    await payload.update({ collection: 'items', id: items[0]!.id, data: { image: icon!.id } })
    await payload.update({ collection: 'monsters', id: monster.id, data: { image: art!.id } })

    const targets = await gameImageTargets(payload)

    expect(targets.items).toContain(items[0]!.id)
    expect(targets.items).not.toContain(items[1]!.id)
    expect(targets.monsters).toContain(monster.id)
  })

  it('los objetos de recompensas y requisitos de las misiones y los monstruos de sus requisitos', async () => {
    const quest = await payload.create({
      collection: 'quests',
      data: {
        dofusId: 990_201,
        name: 'Misión de prueba de imágenes',
        rewards: { items: [{ item: items[0]!.id, quantity: 1 }] },
        needs: {
          items: [{ item: items[1]!.id, quantity: 2 }],
          monsters: [{ monster: monster.id, quantity: 3 }],
        },
      },
      depth: 0,
    })
    try {
      const targets = await gameImageTargets(payload)
      expect(targets.items).toEqual(expect.arrayContaining([items[0]!.id, items[1]!.id]))
      expect(targets.monsters).toContain(monster.id)
      expect(targets.items).not.toContain(items[2]!.id)
    } finally {
      await payload.delete({ collection: 'quests', id: quest.id })
    }
  })

  it('los jefes de las mazmorras: «Necesitarás en total» los pinta', async () => {
    const dungeon = await payload.create({
      collection: 'dungeons',
      data: { dofusId: 990_501, name: 'Mazmorra de prueba de imágenes', bosses: [monster.id] },
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).monsters).toContain(monster.id)
    } finally {
      await payload.delete({ collection: 'dungeons', id: dungeon.id })
    }
  })

  it('lee todas las páginas de cada colección, no solo la primera', async () => {
    const dungeons: number[] = []
    const guides: number[] = []
    try {
      // En cada colección, lo que se busca está en el último documento, el de la tercera página.
      for (const n of [1, 2, 3]) {
        const last = n === 3
        const dungeon = await payload.create({
          collection: 'dungeons',
          data: {
            dofusId: 990_510 + n,
            name: `Mazmorra de prueba de páginas ${n}`,
            bosses: last ? [monster.id] : [],
          },
          depth: 0,
        })
        dungeons.push(dungeon.id)
        const guide = await payload.create({
          collection: 'dofus-guides',
          data: {
            name: `Dofus de prueba de páginas ${n}`,
            slug: `dofus-prueba-paginas-${n}`,
            order: 990 + n,
            state: 'preparing',
            dofus: last ? items[1]!.id : null,
          },
          draft: true,
          depth: 0,
        })
        guides.push(guide.id)
      }
      const paged = await gameImageTargets(payload, { pageSize: 1 })
      expect(paged.monsters).toContain(monster.id)
      expect(paged.items).toContain(items[1]!.id)
      const sorted = (ids: number[]) => [...ids].sort((a, b) => a - b)
      const whole = await gameImageTargets(payload)
      expect(sorted(paged.items)).toEqual(sorted(whole.items))
      expect(sorted(paged.monsters)).toEqual(sorted(whole.monsters))
    } finally {
      await payload.delete({ collection: 'dungeons', where: { id: { in: dungeons } } })
      await payload.delete({ collection: 'dofus-guides', where: { id: { in: guides } } })
    }
  })

  it('los objetos de las recompensas de los logros', async () => {
    const achievement = await payload.create({
      collection: 'achievements',
      data: {
        dofusId: 990_301,
        name: 'Logro de prueba de imágenes',
        rewards: { items: [{ item: items[2]!.id, quantity: 1 }] },
      },
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).items).toContain(items[2]!.id)
    } finally {
      await payload.delete({ collection: 'achievements', id: achievement.id })
    }
  })

  it('los objetos que Torre pone en las recompensas de una página de logro, borradores incluidos', async () => {
    const achievement = await payload.create({
      collection: 'achievements',
      data: { dofusId: 990_302, name: 'Logro con página de prueba' },
      depth: 0,
    })
    const page = await payload.create({
      collection: 'achievement-pages',
      data: {
        achievement: achievement.id,
        name: 'Página de prueba de imágenes',
        slug: 'pagina-prueba-imagenes',
        state: 'preparing',
        rewards: { items: [{ item: items[1]!.id, quantity: 1 }] },
      },
      draft: true,
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).items).toContain(items[1]!.id)
    } finally {
      await payload.delete({ collection: 'achievement-pages', id: page.id })
      await payload.delete({ collection: 'achievements', id: achievement.id })
    }
  })

  it('los objetos que Torre pone en las recompensas de una guía, borradores incluidos', async () => {
    const guide = await payload.create({
      collection: 'quest-guides',
      data: {
        title: 'Guía de prueba de imágenes',
        slug: 'guia-prueba-imagenes',
        summary: { rewardItems: [{ item: items[2]!.id, quantity: 1 }] },
      },
      draft: true,
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).items).toContain(items[2]!.id)
    } finally {
      await payload.delete({ collection: 'quest-guides', id: guide.id })
    }
  })

  it('los objetos que nombra una nota de Necesitarás de una guía, con su paréntesis o sin él', async () => {
    const guide = await payload.create({
      collection: 'quest-guides',
      data: {
        title: 'Guía de prueba de notas',
        slug: 'guia-prueba-notas',
        summary: { needs: { notes: '1 x Sin icono (opcional).\n2 x Pico de tofu dorado.' } },
      },
      draft: true,
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).items).toEqual(
        expect.arrayContaining([items[1]!.id, items[2]!.id]),
      )
    } finally {
      await payload.delete({ collection: 'quest-guides', id: guide.id })
    }
  })

  it('los objetos que nombra una nota de Recompensas de una guía, de Otras recompensas o del texto', async () => {
    const guide = await payload.create({
      collection: 'quest-guides',
      data: {
        title: 'Guía de prueba de recompensas',
        slug: 'guia-prueba-recompensas',
        summary: {
          rewardNotes: '1 x Pico de tofu dorado (opcional).\nUn emote.',
          rewards: '2 x Sin icono.',
        },
      },
      draft: true,
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).items).toEqual(
        expect.arrayContaining([items[1]!.id, items[2]!.id]),
      )
    } finally {
      await payload.delete({ collection: 'quest-guides', id: guide.id })
    }
  })

  it('los objetos que nombran las Recompensas de texto de una guía de Dofus', async () => {
    const rewards = {
      root: {
        type: 'root',
        direction: null,
        format: '' as const,
        indent: 0,
        version: 1,
        children: [
          {
            type: 'paragraph',
            format: '',
            indent: 0,
            version: 1,
            children: [{ type: 'text', text: '1 x Sin icono.', format: 0, version: 1 }],
          },
        ],
      },
    }
    const guide = await payload.create({
      collection: 'dofus-guides',
      data: {
        name: 'Dofus de prueba de recompensas',
        slug: 'dofus-prueba-recompensas',
        order: 991,
        state: 'preparing',
        rewards,
      },
      draft: true,
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).items).toContain(items[2]!.id)
    } finally {
      await payload.delete({ collection: 'dofus-guides', id: guide.id })
    }
  })

  it('los objetos de cada tramo de nivel de las misiones y de las guías', async () => {
    const tier = { levelMin: 1, levelMax: 109, experience: 10, kamas: 5 }
    const quest = await payload.create({
      collection: 'quests',
      data: {
        dofusId: 990_202,
        name: 'Misión de prueba de tramos',
        rewards: { byLevel: [{ ...tier, items: [{ item: items[1]!.id, quantity: 5 }] }] },
      },
      depth: 0,
    })
    const guide = await payload.create({
      collection: 'quest-guides',
      data: {
        title: 'Guía de prueba de tramos',
        slug: 'guia-prueba-tramos',
        summary: { rewardLevels: [{ ...tier, items: [{ item: items[2]!.id, quantity: 5 }] }] },
      },
      draft: true,
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).items).toEqual(
        expect.arrayContaining([items[1]!.id, items[2]!.id]),
      )
    } finally {
      await payload.delete({ collection: 'quest-guides', id: guide.id })
      await payload.delete({ collection: 'quests', id: quest.id })
    }
  })

  it('lo que Torre enlaza a mano en una guía de Dofus: su Dofus, Necesitarás y combates', async () => {
    const guide = await payload.create({
      collection: 'dofus-guides',
      data: {
        name: 'Dofus de prueba de imágenes',
        slug: 'dofus-prueba-imagenes',
        order: 990,
        state: 'preparing',
        dofus: items[0]!.id,
        needs: {
          groups: [
            {
              name: 'recursos',
              rows: [{ blockType: 'needItem', item: items[1]!.id, quantity: 3 }],
            },
          ],
        },
        body: [
          {
            blockType: 'step',
            body: [{ blockType: 'fight', monsters: [{ monster: monster.id, quantity: 1 }] }],
          },
        ],
      },
      draft: true,
      depth: 0,
    })
    try {
      const targets = await gameImageTargets(payload)
      expect(targets.items).toEqual(expect.arrayContaining([items[0]!.id, items[1]!.id]))
      expect(targets.monsters).toContain(monster.id)
    } finally {
      await payload.delete({ collection: 'dofus-guides', id: guide.id })
    }
  })

  it('los objetos de Necesitarás y los jefes de los pasos de una checklist', async () => {
    const checklist = await payload.create({
      collection: 'checklists',
      data: {
        name: 'Checklist de prueba de imágenes',
        slug: 'checklist-prueba-imagenes',
        order: 990,
        steps: [{ needs: [{ item: items[1]!.id, quantity: 2 }], bosses: [monster.id] }],
      },
      draft: true,
      depth: 0,
    })
    try {
      const targets = await gameImageTargets(payload)
      expect(targets.items).toContain(items[1]!.id)
      expect(targets.monsters).toContain(monster.id)
    } finally {
      await payload.delete({ collection: 'checklists', id: checklist.id })
    }
  })

  it.each(['pages', 'class-pages', 'dungeon-pages'] as const)(
    'los monstruos de los combates de %s',
    async (collection) => {
      const page = await payload.create({
        collection,
        data: {
          title: 'Página de prueba de imágenes',
          slug: `${collection}-prueba-imagenes`,
          state: 'preparing',
          body: [{ blockType: 'fight', monsters: [{ monster: monster.id, quantity: 2 }] }],
        },
        draft: true,
        depth: 0,
      })
      try {
        expect((await gameImageTargets(payload)).monsters).toContain(monster.id)
      } finally {
        await payload.delete({ collection, id: page.id })
      }
    },
  )

  it('el monstruo que representa a un metalogro', async () => {
    const group = await payload.create({
      collection: 'achievement-groups',
      data: {
        name: 'Metalogro de prueba de imágenes',
        slug: 'metalogro-prueba-imagenes',
        state: 'preparing',
        representative: { relationTo: 'monsters', value: monster.id },
      },
      depth: 0,
    })
    try {
      expect((await gameImageTargets(payload)).monsters).toContain(monster.id)
    } finally {
      await payload.delete({ collection: 'achievement-groups', id: group.id })
    }
  })
})
