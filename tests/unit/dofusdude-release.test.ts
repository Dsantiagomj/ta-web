import { describe, expect, it } from 'vitest'

import {
  createDofusdudeClient,
  GAME_FILES,
  type DofusdudeClientOptions,
} from '@/lib/dofusdude/release'

const FEED = 'https://github.com/dofusdude/dofus3-main/releases.atom'
const file = (version: string, name: string) =>
  `https://github.com/dofusdude/dofus3-main/releases/download/${version}/${name}.json`

const feed = (...versions: string[]) =>
  `<feed>${versions
    .map(
      (version) =>
        `<entry><link rel="alternate" href="https://github.com/dofusdude/dofus3-main/releases/tag/${version}"/></entry>`,
    )
    .join('')}</feed>`

type Answer = () => Response

/** Un GitHub falso: cada dirección responde lo suyo, en orden; lo que no conoce es un 404. */
function fakeGitHub(
  answers: Record<string, Answer | Answer[]>,
  options: DofusdudeClientOptions = {},
) {
  const calls: string[] = []
  const sleeps: number[] = []
  const logs: string[] = []
  const client = createDofusdudeClient({
    ...options,
    fetch: async (url, init) => {
      calls.push(`${init?.method ?? 'GET'} ${url}`)
      const answer = answers[url]
      const next = Array.isArray(answer) ? (answer.length > 1 ? answer.shift() : answer[0]) : answer
      return next ? next() : new Response('Not Found', { status: 404 })
    },
    sleep: async (ms) => {
      sleeps.push(ms)
    },
    log: (message) => logs.push(message),
  })
  return { client, calls, sleeps, logs }
}

const complete = (version: string) =>
  Object.fromEntries(GAME_FILES.map((name) => [file(version, name), () => new Response('{}')]))

describe('la versión de dofusdude', () => {
  it('es la más nueva', async () => {
    const { client } = fakeGitHub({
      [FEED]: () => new Response(feed('3.8.4.9', '3.8.4.8')),
      ...complete('3.8.4.9'),
      ...complete('3.8.4.8'),
    })

    expect(await client.latestVersion()).toBe('3.8.4.9')
  })

  it('se salta una publicada a medias, como la 3.8.3.7, y lo dice', async () => {
    const half = complete('3.8.3.7')
    delete half[file('3.8.3.7', 'quests')]
    const { client, logs } = fakeGitHub({
      [FEED]: () => new Response(feed('3.8.3.7', '3.8.2.5')),
      ...half,
      ...complete('3.8.2.5'),
    })

    expect(await client.latestVersion()).toBe('3.8.2.5')
    expect(logs.join('\n')).toMatch(/3\.8\.3\.7.*quests/)
  })

  it('sin ninguna completa, falla', async () => {
    const { client } = fakeGitHub({ [FEED]: () => new Response(feed('3.8.3.7')) })

    await expect(client.latestVersion()).rejects.toThrow(/ninguna versión completa/)
  })

  it('si GitHub falla al mirar un archivo, no la da por incompleta: falla', async () => {
    const { client } = fakeGitHub({
      [FEED]: () => new Response(feed('3.8.4.9', '3.8.4.8')),
      ...complete('3.8.4.9'),
      ...complete('3.8.4.8'),
      [file('3.8.4.9', 'quests')]: () => new Response(null, { status: 503 }),
    })

    await expect(client.latestVersion()).rejects.toThrow(/503/)
  })
})

describe('un archivo de dofusdude', () => {
  it('se descarga de su versión', async () => {
    const { client, calls } = fakeGitHub({
      [file('3.8.4.9', 'quests')]: () => new Response('{"a":1}'),
    })

    expect(new TextDecoder().decode(await client.file('3.8.4.9', 'quests'))).toBe('{"a":1}')
    expect(calls).toEqual([`GET ${file('3.8.4.9', 'quests')}`])
  })

  it('reintenta un 503 y un corte de red, esperando más cada vez', async () => {
    const { client, sleeps } = fakeGitHub({
      [file('3.8.4.9', 'quests')]: [
        () => new Response(null, { status: 503 }),
        () => {
          throw new TypeError('fetch failed')
        },
        () => new Response('{}'),
      ],
    })

    expect(await client.file('3.8.4.9', 'quests')).toHaveLength(2)
    expect(sleeps).toHaveLength(2)
    expect(sleeps[1]).toBeGreaterThan(sleeps[0]!)
  })

  it('no reintenta un 404 y se rinde tras los reintentos con un 503', async () => {
    const missing = fakeGitHub({})
    await expect(missing.client.file('3.8.4.9', 'quests')).rejects.toThrow(/404.*quests\.json/)
    expect(missing.calls).toHaveLength(1)

    const down = fakeGitHub({
      [file('3.8.4.9', 'quests')]: () => new Response(null, { status: 503 }),
    })
    await expect(down.client.file('3.8.4.9', 'quests')).rejects.toThrow(/503/)
    expect(down.calls.length).toBeGreaterThan(1)
  })

  it('con `retries`, se rinde tras esos reintentos', async () => {
    const down = fakeGitHub(
      { [file('3.8.4.9', 'quests')]: () => new Response(null, { status: 503 }) },
      { retries: 2 },
    )
    await expect(down.client.file('3.8.4.9', 'quests')).rejects.toThrow(/503/)
    expect(down.calls).toHaveLength(3)
  })
})
