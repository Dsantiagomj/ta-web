// Lo que hace el personaje de cada pantalla de /entrar con lo que pasa en el formulario
// (docs/agents/design/accounts.md, Sign-in and sign-up). Nada de esto dice algo que el formulario
// no diga ya: la escena entera es decorativa.
import type { Destination } from '../destination'
import { entrarStrings } from '../entrar-strings'
import { ENTRAR } from '../links'

const v = entrarStrings.scene

/** Los sitios donde espera alguien: el portón, el templo, el buzón y el despacho de las llaves. */
export type SceneName = 'gate' | 'temple' | 'mailbox' | 'keys'
/** A dónde se pasa al entrar. */
export type ArrivalName = 'tavern' | 'nidas' | 'fair' | 'otomai'

const SCENES: Record<string, SceneName> = {
  [ENTRAR.signUp]: 'temple',
  [ENTRAR.checkEmail]: 'mailbox',
  [ENTRAR.reset]: 'keys',
  [ENTRAR.newPassword]: 'keys',
}
export const sceneOf = (path: string): SceneName => SCENES[path] ?? 'gate'

const ARRIVALS: Partial<Record<Destination, ArrivalName>> = {
  tablero: 'nidas',
  juegos: 'fair',
  intercambios: 'otomai',
}
export const arrivalOf = (to: Destination | null): ArrivalName => (to && ARRIVALS[to]) || 'tavern'

/** El campo que tiene el foco, por lo que el personaje dice de él. */
export type SceneField = 'password' | 'newPassword' | 'signUpEmail' | 'terms' | 'other'

/** El sitio del que se viene, tal como quedó: sigue debajo mientras el nuevo lo tapa. */
export type PastScene = Pick<SceneState, 'scene' | 'lit' | 'passing'>

export interface SceneState {
  /** La pantalla de /entrar a la que corresponde todo lo demás. */
  path: string
  scene: SceneName
  from: PastScene | null
  /** Lo que dice ahora; `null`, su frase de reposo. */
  line: string | null
  /** La frase de reposo de este momento; `null`, la del sitio. */
  rest: string | null
  /** De espaldas al formulario, mientras se escribe una contraseña que no se ve. */
  away: boolean
  /** Lo que dice es un fallo: se queda hasta que se escriba algo. */
  failed: boolean
  /** Cuántas veces se ha sacudido: cada fallo, una. */
  shakes: number
  /** Los cierres encendidos de la puerta del templo, de 0 a 3. */
  lit: number
  /** Alguien está por entrar: se pide el arte del otro lado. */
  near: boolean
  passing: boolean
  /** Cuántas veces más ha traído el tofu la carta. */
  trips: number
}

/** Una pantalla recién abierta, en su sitio o en otro. */
export const sceneAt = (path: string, scene = sceneOf(path)): SceneState => ({
  path,
  scene,
  from: null,
  line: null,
  rest: null,
  away: false,
  failed: false,
  shakes: 0,
  lit: 0,
  near: false,
  passing: false,
  trips: 0,
})

/** De un sitio a otro; si es el mismo, no hay nada que tapar. */
function move(state: SceneState, next: SceneState): SceneState {
  if (next.scene === state.scene) return next
  const { scene, lit, passing } = state
  return { ...next, from: { scene, lit, passing } }
}

export type SceneEvent =
  | { type: 'enter'; path: string }
  | { type: 'settled' }
  | { type: 'focus'; field: SceneField; shown?: boolean }
  | { type: 'blur' }
  | { type: 'typed' }
  | { type: 'toggle'; shown: boolean }
  | { type: 'fail'; line: string }
  | { type: 'rest'; line: string | null }
  | { type: 'light'; lit: number }
  | { type: 'pass' }
  | { type: 'bring' }
  | { type: 'go'; scene: SceneName; line: string }

const FIELD_LINES: Partial<Record<SceneField, string>> = {
  password: v.notLooking,
  newPassword: v.neverDofus,
  signUpEmail: v.willSend,
  terms: v.deleteAnytime,
}

export function reduceScene(state: SceneState, event: SceneEvent): SceneState {
  switch (event.type) {
    case 'enter':
      return move(state, sceneAt(event.path))
    case 'settled':
      return { ...state, from: null }
    case 'focus': {
      const secret = event.field === 'password' || event.field === 'newPassword'
      // El foco que salta al campo con error no borra lo que se acaba de decir de él.
      if (state.failed && !secret) return state
      return {
        ...state,
        near: state.near || secret,
        away: secret && !event.shown,
        failed: false,
        line: secret && event.shown ? v.shown : (FIELD_LINES[event.field] ?? null),
      }
    }
    case 'blur':
      return state.failed ? state : { ...state, away: false, line: null }
    case 'typed':
      return state.failed ? { ...state, failed: false, line: null } : state
    case 'toggle':
      return {
        ...state,
        away: !event.shown,
        failed: false,
        line: event.shown ? v.shown : v.notLooking,
      }
    case 'fail':
      return { ...state, away: false, failed: true, line: event.line, shakes: state.shakes + 1 }
    case 'rest':
      return { ...state, rest: event.line }
    case 'light':
      return { ...state, lit: event.lit }
    case 'pass':
      return { ...state, passing: true, away: false, near: true, line: null }
    case 'bring':
      return { ...state, trips: state.trips + 1 }
    case 'go':
      return { ...move(state, sceneAt(state.path, event.scene)), rest: event.line }
  }
}
