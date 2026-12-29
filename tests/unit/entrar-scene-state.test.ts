import { describe, expect, it } from 'vitest'

import { entrarStrings } from '@/components/members/entrar/entrar-strings'
import {
  arrivalOf,
  reduceScene,
  sceneAt,
  sceneOf,
  type SceneEvent,
} from '@/components/members/entrar/scene/scene-state'

// Lo que hace el personaje de cada pantalla de /entrar con lo que pasa en el formulario.
const v = entrarStrings.scene
const start = sceneAt('/entrar')
const play = (...events: SceneEvent[]) => events.reduce(reduceScene, start)

describe('la escena de /entrar', () => {
  it('cada pantalla tiene su sitio; una ruta que no conoce, el portón', () => {
    expect(sceneOf('/entrar')).toBe('gate')
    expect(sceneOf('/entrar/registro')).toBe('temple')
    expect(sceneOf('/entrar/revisa-tu-correo')).toBe('mailbox')
    expect(sceneOf('/entrar/restablecer')).toBe('keys')
    expect(sceneOf('/entrar/nueva-clave')).toBe('keys')
    expect(sceneOf('/entrar/otra')).toBe('gate')
  })

  it('se llega a donde se iba: el tablero, los juegos, los intercambios o la taberna', () => {
    expect(arrivalOf('tablero')).toBe('nidas')
    expect(arrivalOf('juegos')).toBe('fair')
    expect(arrivalOf('intercambios')).toBe('otomai')
    expect(arrivalOf('comentarios')).toBe('tavern')
    expect(arrivalOf(null)).toBe('tavern')
  })

  it('en la contraseña se da la vuelta, y al salir de ella vuelve a mirar', () => {
    const typing = play({ type: 'focus', field: 'password', shown: false })
    expect(typing).toMatchObject({ away: true, line: v.notLooking, near: true })
    expect(reduceScene(typing, { type: 'blur' })).toMatchObject({ away: false, line: null })
  })

  it('con la contraseña a la vista mira y avisa; al ocultarla, se da la vuelta', () => {
    const shown = play({ type: 'toggle', shown: true })
    expect(shown).toMatchObject({ away: false, line: v.shown })
    expect(play({ type: 'focus', field: 'password', shown: true })).toMatchObject({ away: false })
    expect(reduceScene(shown, { type: 'toggle', shown: false })).toMatchObject({
      away: true,
      line: v.notLooking,
    })
  })

  it('en el registro la contraseña, el correo y la casilla tienen su propia frase', () => {
    expect(play({ type: 'focus', field: 'newPassword', shown: false }).line).toBe(v.neverDofus)
    expect(play({ type: 'focus', field: 'signUpEmail', shown: false }).line).toBe(v.willSend)
    expect(play({ type: 'focus', field: 'terms', shown: false }).line).toBe(v.deleteAnytime)
  })

  it('un fallo lo dice y se sacude, y el foco que va al campo con error no lo borra', () => {
    const failed = play({ type: 'fail', line: v.missing })
    expect(failed).toMatchObject({ line: v.missing, shakes: 1, away: false })
    const focused = reduceScene(failed, { type: 'focus', field: 'signUpEmail', shown: false })
    expect(focused.line).toBe(v.missing)
    // Dos fallos seguidos se sacuden dos veces.
    expect(reduceScene(focused, { type: 'fail', line: v.missing }).shakes).toBe(2)
    // Al escribir, ya no.
    expect(reduceScene(focused, { type: 'typed' }).line).toBeNull()
    expect(play({ type: 'typed' })).toBe(start)
  })

  it('la contraseña sí manda sobre un fallo: nunca se queda mirando', () => {
    const next = play(
      { type: 'fail', line: v.wrong },
      { type: 'focus', field: 'password', shown: false },
    )
    expect(next).toMatchObject({ away: true, line: v.notLooking })
  })

  it('la frase de reposo de una pantalla sustituye a la suya hasta la siguiente', () => {
    const state = play({ type: 'rest', line: v.keyChanged }, { type: 'focus', field: 'other' })
    expect(state).toMatchObject({ rest: v.keyChanged, line: null })
    expect(reduceScene(state, { type: 'enter', path: '/entrar' })).toEqual(start)
  })

  it('al cambiar de pantalla todo empieza de cero y el sitio de antes queda debajo, como estaba', () => {
    const lit = reduceScene(sceneAt('/entrar/registro'), { type: 'light', lit: 3 })
    const next = [
      { type: 'pass' } as const,
      { type: 'enter', path: '/entrar/revisa-tu-correo' } as const,
    ].reduce<ReturnType<typeof sceneAt>>(reduceScene, lit)
    expect(next).toEqual({
      ...sceneAt('/entrar/revisa-tu-correo'),
      from: { scene: 'temple', lit: 3, passing: true },
    })
    expect(reduceScene(next, { type: 'settled' }).from).toBeNull()
    // De recuperar a la clave nueva es el mismo despacho: no hay nada que tapar.
    const keys = reduceScene(sceneAt('/entrar/restablecer'), {
      type: 'enter',
      path: '/entrar/nueva-clave',
    })
    expect(keys.from).toBeNull()
  })

  it('las luces, el paso, la carta otra vez y el cambio de sitio', () => {
    expect(play({ type: 'light', lit: 2 }).lit).toBe(2)
    expect(play({ type: 'pass' })).toMatchObject({ passing: true, away: false })
    expect(play({ type: 'bring' }, { type: 'bring' }).trips).toBe(2)
    expect(play({ type: 'go', scene: 'mailbox', line: v.lookMail })).toMatchObject({
      scene: 'mailbox',
      rest: v.lookMail,
      from: { scene: 'gate' },
    })
  })
})
