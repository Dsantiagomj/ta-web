import { describe, expect, it } from 'vitest'

import config from '@payload-config'

// Better Auth vive en /api/auth/* (src/app/(frontend)/api/auth/[...all]) y Payload sirve
// /api/[...slug]: si algo de Payload se llamara «auth», /api/auth y sus subrutas chocarían
// (AUTH-9). El segmento `auth` de /api queda reservado para las cuentas de miembros.
describe('el segmento /api/auth es de Better Auth', () => {
  it('ninguna colección, global ni endpoint de Payload se llama «auth»', async () => {
    const payloadConfig = await config
    const names = [
      ...payloadConfig.collections.map((collection) => collection.slug),
      ...payloadConfig.globals.map((global) => global.slug),
    ]
    const paths = [
      ...(payloadConfig.endpoints ?? []),
      ...payloadConfig.collections.flatMap((collection) => collection.endpoints || []),
      ...payloadConfig.globals.flatMap((global) => global.endpoints || []),
    ].map((endpoint) => endpoint.path)

    expect(names.length).toBeGreaterThan(0)
    expect(names).not.toContain('auth')
    for (const path of paths) {
      expect(path.split('/').filter(Boolean)[0], path).not.toBe('auth')
    }
  })

  it('el guardia ve los nombres reales: users sigue siendo una colección', async () => {
    const payloadConfig = await config
    expect(payloadConfig.collections.map((collection) => collection.slug)).toContain('users')
  })
})

// /api/personajes (PROG-9) es de las cuentas de miembros por el mismo motivo: Payload serviría
// ese segmento con `/api/[...slug]` si una colección se llamara «personajes».
describe('el segmento /api/personajes es de las cuentas de miembros', () => {
  it('ninguna colección, global ni endpoint de Payload se llama «personajes»', async () => {
    const payloadConfig = await config
    const names = [
      ...payloadConfig.collections.map((collection) => collection.slug),
      ...payloadConfig.globals.map((global) => global.slug),
    ]
    const paths = [
      ...(payloadConfig.endpoints ?? []),
      ...payloadConfig.collections.flatMap((collection) => collection.endpoints || []),
      ...payloadConfig.globals.flatMap((global) => global.endpoints || []),
    ].map((endpoint) => endpoint.path)

    expect(names).not.toContain('personajes')
    for (const path of paths) {
      expect(path.split('/').filter(Boolean)[0], path).not.toBe('personajes')
    }
  })
})

// OPS-4: /api/correo/webhook (el webhook de Resend) tiene su propia ruta de Next; ninguna
// colección, global ni endpoint de Payload puede llamarse «correo» y quitarle el segmento.
describe('el segmento /api/correo es del webhook de correo', () => {
  it('ninguna colección, global ni endpoint de Payload se llama «correo»', async () => {
    const payloadConfig = await config
    const names = [
      ...payloadConfig.collections.map((collection) => collection.slug),
      ...payloadConfig.globals.map((global) => global.slug),
    ]
    const paths = [
      ...(payloadConfig.endpoints ?? []),
      ...payloadConfig.collections.flatMap((collection) => collection.endpoints || []),
      ...payloadConfig.globals.flatMap((global) => global.endpoints || []),
    ].map((endpoint) => endpoint.path)

    expect(names).not.toContain('correo')
    for (const path of paths) {
      expect(path.split('/').filter(Boolean)[0], path).not.toBe('correo')
    }
  })
})

// PREM-14: /api/guardadas (la lista de guías guardadas) es de las cuentas de miembros; ninguna
// colección, global ni endpoint de Payload puede llamarse «guardadas» y quitarle el segmento.
describe('el segmento /api/guardadas es de las cuentas de miembros', () => {
  it('ninguna colección, global ni endpoint de Payload se llama «guardadas»', async () => {
    const payloadConfig = await config
    const names = [
      ...payloadConfig.collections.map((collection) => collection.slug),
      ...payloadConfig.globals.map((global) => global.slug),
    ]
    const paths = [
      ...(payloadConfig.endpoints ?? []),
      ...payloadConfig.collections.flatMap((collection) => collection.endpoints || []),
      ...payloadConfig.globals.flatMap((global) => global.endpoints || []),
    ].map((endpoint) => endpoint.path)

    expect(names).not.toContain('guardadas')
    for (const path of paths) {
      expect(path.split('/').filter(Boolean)[0], path).not.toBe('guardadas')
    }
  })
})

// PREM-7: /api/grupos (los grupos de checklist) es de las cuentas de miembros; ninguna colección,
// global ni endpoint de Payload puede llamarse «grupos» y quitarle el segmento.
describe('el segmento /api/grupos es de las cuentas de miembros', () => {
  it('ninguna colección, global ni endpoint de Payload se llama «grupos»', async () => {
    const payloadConfig = await config
    const names = [
      ...payloadConfig.collections.map((collection) => collection.slug),
      ...payloadConfig.globals.map((global) => global.slug),
    ]
    const paths = [
      ...(payloadConfig.endpoints ?? []),
      ...payloadConfig.collections.flatMap((collection) => collection.endpoints || []),
      ...payloadConfig.globals.flatMap((global) => global.endpoints || []),
    ].map((endpoint) => endpoint.path)

    expect(names).not.toContain('grupos')
    for (const path of paths) {
      expect(path.split('/').filter(Boolean)[0], path).not.toBe('grupos')
    }
  })
})

// /api/juegos (partida, respuesta, reto, nombres y clasificacion) es de los juegos de la web, por el mismo motivo.
describe('el segmento /api/juegos es de los juegos', () => {
  it('ninguna colección, global ni endpoint de Payload se llama «juegos»', async () => {
    const payloadConfig = await config
    const names = [
      ...payloadConfig.collections.map((collection) => collection.slug),
      ...payloadConfig.globals.map((global) => global.slug),
    ]
    const paths = [
      ...(payloadConfig.endpoints ?? []),
      ...payloadConfig.collections.flatMap((collection) => collection.endpoints || []),
      ...payloadConfig.globals.flatMap((global) => global.endpoints || []),
    ].map((endpoint) => endpoint.path)

    expect(names).not.toContain('juegos')
    for (const path of paths) {
      expect(path.split('/').filter(Boolean)[0], path).not.toBe('juegos')
    }
  })
})
