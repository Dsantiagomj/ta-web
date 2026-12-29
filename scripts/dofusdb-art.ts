// Lo que comparten los scripts que preparan dibujos del juego para el bucket de R2: bajarlos de
// DofusDB, de ocho en ocho y con reintentos, y subir los que faltan. La web nunca los pide allí.
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

import { ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

import { readS3Settings, s3ClientConfig } from '../src/lib/media/storage'

const API = 'https://api.dofusdb.fr'

/** Una imagen de DofusDB, con tres intentos; null si no existe. */
async function get(url: string, attempt = 1): Promise<Response | null> {
  const response = await fetch(`${API}/${url}`, { signal: AbortSignal.timeout(60_000) }).catch(
    () => null,
  )
  if (response?.ok) return response
  if (response?.status === 404) return null
  if (attempt === 3) throw new Error(`DofusDB no responde a ${url}: ${response?.status ?? 'red'}`)
  await new Promise((done) => setTimeout(done, 1500 * attempt))
  return get(url, attempt + 1)
}

export const original = async (url: string) => {
  const response = await get(url)
  return response && Buffer.from(await response.arrayBuffer())
}

/** `work` sobre cada elemento, de ocho en ocho. */
export async function each<Item>(items: Item[], work: (item: Item) => Promise<void>) {
  const queue = [...items]
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item)
  }
  await Promise.all(Array.from({ length: 8 }, worker))
}

export const exists = (file: string) =>
  stat(file).then(
    () => true,
    () => false,
  )

const TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
}

/** Sube a `<prefix>/` lo que hay en una carpeta y no está ya en el bucket de las variables S3_*. */
export async function uploadFolder(folder: string, prefix: string) {
  const settings = readS3Settings(process.env)
  if (!settings) throw new Error('Faltan las variables S3_* del bucket donde subir las imágenes.')
  const client = new S3Client(s3ClientConfig(settings))
  const there = new Set<string>()
  for (let token: string | undefined, more = true; more;) {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: settings.bucket,
        Prefix: `${prefix}/`,
        ContinuationToken: token,
      }),
    )
    for (const object of page.Contents ?? []) there.add(object.Key!)
    token = page.NextContinuationToken
    more = token !== undefined
  }
  const files = (await readdir(folder, { recursive: true })).filter((file) => path.extname(file))
  const fresh = files.filter((file) => !there.has(`${prefix}/${file}`))
  await each(fresh, async (file) => {
    await client.send(
      new PutObjectCommand({
        Bucket: settings.bucket,
        Key: `${prefix}/${file}`,
        Body: await readFile(path.join(folder, file)),
        ContentType: TYPES[path.extname(file)]!,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    )
  })
  console.log(`Subidas ${fresh.length} imágenes a ${settings.bucket}; ya estaban ${there.size}.`)
}
