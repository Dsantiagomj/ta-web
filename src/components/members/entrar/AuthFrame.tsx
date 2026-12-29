'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import {
  useEffect,
  useReducer,
  useRef,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'

import { destinationOf } from './destination'
import { entrarStrings } from './entrar-strings'
import { ENTRAR } from './links'
import { Arrival, Scene } from './scene/Scene'
import { SceneContext } from './scene/scene-context'
import { arrivalOf, reduceScene, sceneAt, type SceneField } from './scene/scene-state'

const s = entrarStrings.scene

/** Qué campo es, por lo que el personaje dice de él. */
function fieldOf(target: Element, path: string): SceneField {
  const signUp = path === ENTRAR.signUp
  if (target.matches('.mb-pass input')) return signUp ? 'newPassword' : 'password'
  if (signUp && target.matches('[type=email]')) return 'signUpEmail'
  return signUp && target.matches('[type=checkbox]') ? 'terms' : 'other'
}

/**
 * El marco de las pantallas de /entrar (docs/agents/design/accounts.md, Sign-in and sign-up): la
 * columna del formulario y, al lado (encima en el teléfono), la escena con quien espera en ese
 * sitio. Va en la layout, así que sigue ahí al pasar de una pantalla a otra. La escena es
 * decorativa: mira al formulario desde fuera, y los formularios solo le cuentan cómo les fue.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  const path = usePathname()
  const next = useSearchParams().get('next')
  const [state, send] = useReducer(reduceScene, path, (first) => sceneAt(first))
  if (state.path !== path) send({ type: 'enter', path })
  const to = next ? destinationOf(next) : null
  const { scene, from } = state
  const seen = useRef(path)
  // Sincroniza con el scroll de la ventana: Next no lo mueve si el título ya se ve, y en el
  // teléfono la escena nueva quedaba cortada por arriba.
  useEffect(() => {
    if (seen.current === path) return
    seen.current = path
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [path])
  const greeting = scene === 'gate' && to ? s.gateFor[to] : s[scene]

  function focused({ target }: FocusEvent) {
    // «Mostrar» y el título, que recibe el foco al llegar, no cambian nada.
    if (target.matches('.mb-pass__toggle, h1')) return
    const shown = target.matches('[type=text]')
    send({ type: 'focus', field: fieldOf(target, path), shown })
  }

  function clicked({ target }: MouseEvent) {
    const toggle = target instanceof Element && target.closest('.mb-pass__toggle')
    // React aún no ha repintado el botón: pulsado quiere decir que ahora se oculta.
    if (toggle) send({ type: 'toggle', shown: toggle.getAttribute('aria-pressed') !== 'true' })
  }

  return (
    <main
      id="contenido"
      className="mb-auth"
      onFocus={focused}
      onBlur={({ relatedTarget }) => relatedTarget || send({ type: 'blur' })}
      onInput={() => send({ type: 'typed' })}
      onClick={clicked}
    >
      <SceneContext value={send}>
        <div className="mb-auth__col">
          <div key={path} className="mb-auth__in">
            {children}
          </div>
        </div>
      </SceneContext>
      <div className="mb-auth__scene" aria-hidden="true">
        {from ? (
          <Scene
            key={from.scene}
            name={from.scene}
            line={null}
            lit={from.lit}
            passing={from.passing}
          />
        ) : null}
        <Scene
          key={scene}
          name={scene}
          line={state.passing ? null : (state.line ?? state.rest ?? greeting)}
          away={state.away}
          shakes={state.shakes}
          lit={state.lit}
          trips={state.trips}
          passing={state.passing}
          arriving={from !== null}
          onSettled={() => send({ type: 'settled' })}
        />
        {state.near && path === ENTRAR.signIn ? (
          <Arrival name={arrivalOf(to)} passing={state.passing} />
        ) : null}
        {state.passing ? null : <p className="en-place">{s.place[scene]}</p>}
      </div>
    </main>
  )
}
