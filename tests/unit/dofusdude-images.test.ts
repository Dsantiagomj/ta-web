import { gzipSync } from 'node:zlib'

import { describe, expect, it, vi } from 'vitest'

import { itemIcons, releaseImages } from '@/lib/dofusdude/images'
import { createDofusdudeClient } from '@/lib/dofusdude/release'
import { tarFiles } from '@/lib/dofusdude/tar-files'

const ARCHIVE =
  'https://github.com/dofusdude/dofus3-main/releases/download/3.8.4.9/items_images_128.tar.gz'

/** Un tar como los de dofusdude: una carpeta y sus archivos, y dos bloques a cero al final. */
function tar(files: Record<string, string>): Buffer {
  const entry = (name: string, type: string, content: Buffer) => {
    const header = Buffer.alloc(512)
    header.write(name, 0)
    header.write(content.length.toString(8).padStart(11, '0'), 124)
    header.write(type, 156)
    return [header, content, Buffer.alloc((512 - (content.length % 512)) % 512)]
  }
  return Buffer.concat([
    ...entry('data/img/item/2x/', '5', Buffer.alloc(0)),
    ...Object.entries(files).flatMap(([name, text]) => entry(name, '0', Buffer.from(text))),
    Buffer.alloc(1024),
  ])
}

const big = 'x'.repeat(1300)
const ICONS = tar({
  'data/img/item/2x/47037-128.png': 'pico',
  'data/img/item/2x/7037-128.png': big,
  'data/img/item/2x/203-128.png': 'justo'.padEnd(512, '.'),
  'data/img/item/2x/9-128.png': 'nueve',
})

async function* inPieces(data: Buffer, size: number) {
  for (let at = 0; at < data.length; at += size) yield data.subarray(at, at + size)
}

async function read(data: Buffer, size: number, wanted: (name: string) => boolean = () => true) {
  const files: Record<string, string> = {}
  for await (const { name, data: content } of tarFiles(inPieces(data, size), wanted)) {
    files[name.split('/').at(-1)!] = content.toString()
  }
  return files
}

const github = (answers: (() => Response)[]) => {
  const calls: string[] = []
  const client = createDofusdudeClient({
    fetch: async (url) => {
      calls.push(url)
      return (answers.length > 1 ? answers.shift()! : answers[0]!)()
    },
    sleep: async () => {},
  })
  return { client, calls }
}

describe('tarFiles', () => {
  it.each([1, 7, 512, 1000, 100_000])('lee los archivos en trozos de %i bytes', async (size) => {
    expect(await read(ICONS, size)).toEqual({
      '47037-128.png': 'pico',
      '7037-128.png': big,
      '203-128.png': 'justo'.padEnd(512, '.'),
      '9-128.png': 'nueve',
    })
  })

  it('solo da los que se piden', async () => {
    expect(await read(ICONS, 700, (name) => name.endsWith('/9-128.png'))).toEqual({
      '9-128.png': 'nueve',
    })
  })

  it('un tar cortado falla en vez de dar un icono a medias', async () => {
    await expect(read(ICONS.subarray(0, 1800), 512)).rejects.toThrow(/cortado/)
  })
})

describe('los iconos de una versión', () => {
  it('trae los que se piden en una sola descarga; el que no existe falta', async () => {
    const { client, calls } = github([() => new Response(new Uint8Array(gzipSync(ICONS)))])

    const icons = await releaseImages(client, '3.8.4.9')('item', [47037, 9, 5])

    expect([...icons].map(([id, data]) => [id, data.toString()])).toEqual([
      [47037, 'pico'],
      [9, 'nueve'],
    ])
    expect(calls).toEqual([ARCHIVE])
  })

  it('si la descarga se corta, la repite entera', async () => {
    const gz = gzipSync(ICONS)
    const { client, calls } = github([
      () => new Response(new Uint8Array(gz.subarray(0, 60))),
      () => new Response(new Uint8Array(gz)),
    ])

    expect((await client.images('3.8.4.9', 'item', [9])).size).toBe(1)
    expect(calls).toHaveLength(2)
  })

  it('sin el archivo, falla y dice cuál', async () => {
    const { client } = github([() => new Response('', { status: 404 })])
    await expect(client.images('3.8.4.9', 'monster', [241])).rejects.toThrow(
      /monster_images_128\.tar\.gz en la 3\.8\.4\.9/,
    )
  })
})

describe('itemIcons', () => {
  it('pide a la API de dofusdude el icono de cada objeto', async () => {
    const download = vi.fn(async (url: string) => Buffer.from(url))
    const icons = await itemIcons(download)('item', [47037])
    expect(icons.get(47037)!.toString()).toBe(
      'https://api.dofusdu.de/dofus3/v1/img/item/47037-128.png',
    )
    await expect(itemIcons(download)('monster', [241])).rejects.toThrow(/monster/)
  })
})
