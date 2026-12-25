'use client'

import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useSyncExternalStore,
  type ComponentProps,
} from 'react'

// Los formularios que envía JavaScript (DESIGN.md, «Forms that JavaScript sends»). Todo <form>
// sin `action` pasa por aquí o lleva su método: tests/unit/script-form.test.tsx.

const never = () => () => {}

/** Si la página ya responde: `false` en el HTML del servidor y mientras React no llega. */
const useReady = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  )

const Inside = createContext(false)

/** Un `<form>` cuyo `onSubmit` hace el envío. Su botón es siempre `SubmitButton`. */
export function ScriptForm(props: Omit<ComponentProps<'form'>, 'action' | 'method'>) {
  return (
    <Inside value>
      <form {...props} method="post" />
    </Inside>
  )
}

/**
 * El botón que envía un `ScriptForm`. Hasta que la página responde está desactivado, que es lo
 * que para también la tecla Enter, y se ve como siempre: `data-waiting` lo saca del estilo de los
 * desactivados (members.css, grupo.css).
 */
export function SubmitButton({ disabled, ...props }: Omit<ComponentProps<'button'>, 'type'>) {
  const ready = useReady()
  if (!use(Inside)) throw new Error('SubmitButton va dentro de un ScriptForm')
  return (
    <button
      {...props}
      type="submit"
      disabled={disabled || !ready}
      data-waiting={ready || disabled ? undefined : ''}
    />
  )
}

/**
 * El `ref` de un campo controlado que nace en el servidor. Lo que se escribió, o rellenó el gestor
 * de contraseñas, antes de que React llegara está en el campo y no en el estado: aquí pasa a él.
 */
export function useTypedBefore<T, E extends HTMLElement = HTMLInputElement>(
  value: T,
  read: (field: E) => T,
  onTyped: (value: T) => void,
) {
  const ref = useRef<E>(null)
  const sync = useEffectEvent(() => {
    if (!ref.current) return
    const typed = read(ref.current)
    if (typed !== value) onTyped(typed)
  })
  // Sincroniza con el navegador, una vez: después manda `onChange`.
  useEffect(() => sync(), [])
  return ref
}

export const textOf = (field: HTMLInputElement) => field.value
export const checkOf = (field: HTMLInputElement) => field.checked
