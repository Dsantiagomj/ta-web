'use client'

// Las piezas de formulario de /entrar (DESIGN.md, «Fields», «Password field», «Alert and
// note»): etiqueta, campo con su error en `role="alert"` enlazado con `aria-describedby`, el
// campo de contraseña con «Mostrar» y la línea de la regla, el aviso con su frase en negrita y
// el cambio de estado en el sitio (el viejo se desvanece, el nuevo sube y su h1 recibe el foco).
import { useCallback, useEffect, useId, useRef, useState, type InputHTMLAttributes } from 'react'

import { textOf, useTypedBefore } from '@/components/ui/ScriptForm'

import { entrarStrings as s } from './entrar-strings'
import { meetsLength, splitLead } from './validation'

interface FieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id' | 'className' | 'value' | 'onChange'
> {
  id: string
  label: string
  value: string
  onValue: (value: string) => void
  error?: string
}

export function Field({
  id,
  label,
  error,
  value,
  onValue,
  'aria-describedby': describedBy,
  ...input
}: FieldProps) {
  const ref = useTypedBefore(value, textOf, onValue)
  const errorId = `${id}-error`
  const described = [describedBy, error ? errorId : undefined].filter(Boolean).join(' ')
  return (
    <div className="mb-field">
      <label className="mb-label" htmlFor={id}>
        {label}
      </label>
      <input
        {...input}
        ref={ref}
        id={id}
        value={value}
        onChange={(event) => onValue(event.target.value)}
        className="mb-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={described || undefined}
      />
      {error ? (
        <p id={errorId} className="mb-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

interface PasswordFieldProps extends Omit<FieldProps, 'type'> {
  /** Con la regla de la contraseña nueva debajo del campo. */
  rule?: boolean
}

export function PasswordField({
  id,
  label,
  error,
  rule,
  value,
  onValue,
  'aria-describedby': describedBy,
  ...input
}: PasswordFieldProps) {
  const ref = useTypedBefore(value, textOf, onValue)
  const [shown, setShown] = useState(false)
  const ruleId = `${id}-rule`
  const errorId = `${id}-error`
  const met = meetsLength(value)
  const described = [describedBy, rule ? ruleId : undefined, error ? errorId : undefined]
    .filter(Boolean)
    .join(' ')
  return (
    <div className="mb-field">
      <label className="mb-label" htmlFor={id}>
        {label}
      </label>
      <div className="mb-pass">
        <input
          {...input}
          ref={ref}
          id={id}
          value={value}
          onChange={(event) => onValue(event.target.value)}
          type={shown ? 'text' : 'password'}
          className="mb-input"
          aria-invalid={error ? true : undefined}
          aria-describedby={described || undefined}
        />
        <button
          type="button"
          className="mb-pass__toggle"
          aria-controls={id}
          aria-pressed={shown}
          onClick={() => setShown((was) => !was)}
        >
          {shown ? s.hide : s.show}
        </button>
      </div>
      {rule ? (
        <p id={ruleId} className={met ? 'mb-rule mb-rule--met' : 'mb-rule'}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="mb-rule__icon">
            {met ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <circle cx="12" cy="12" r="7.5" />}
          </svg>
          <span>
            {s.rule}
            {met ? null : <span className="sr-only">{s.ruleMissing}</span>}
          </span>
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="mb-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** El aviso de error de un formulario: una frase en negrita y lo que se puede probar. */
export function FormAlert({ message }: { message: string }) {
  const { lead, rest } = splitLead(message)
  return (
    <p className="mb-alert" role="alert">
      <span>
        <strong>{lead}</strong>
        {rest ? ` ${rest}` : null}
      </span>
    </p>
  )
}

/** Un aviso sin título: «Tu correo está verificado. Ya puedes entrar.» */
export function StatusNote({
  children,
  ref,
}: {
  children: React.ReactNode
  /** Para llevar el foco al aviso cuando sustituye a lo que lo tenía. */
  ref?: React.Ref<HTMLParagraphElement>
}) {
  return (
    <p ref={ref} className="mb-note" role="status" tabIndex={ref ? -1 : undefined}>
      {children}
    </p>
  )
}

/** Pone el foco en el primer campo con error, cuando React ya lo pintó. */
export function focusFirstInvalid(form: HTMLFormElement | null): void {
  requestAnimationFrame(() => {
    form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  })
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** `--duration-fast` (theme.css). */
const LEAVE_MS = 160

/**
 * Un cambio de estado en el sitio (el formulario de recuperar que pasa a «Revisa tu correo»):
 * el estado viejo se desvanece, el nuevo sube y su h1 (`tabindex="-1"`) recibe el foco. Con
 * movimiento reducido cambia al instante. Solo `opacity` y `transform` (members.css).
 */
export function useSwap<S extends string>(initial: S) {
  const [state, setState] = useState<S>(initial)
  const [leaving, setLeaving] = useState(false)
  const id = useId()
  const moved = useRef(false)

  // Sincroniza con el foco del navegador: el h1 del estado nuevo lo recibe.
  useEffect(() => {
    // El primer estado no roba el foco: llegó con la página.
    if (!moved.current) return
    document.getElementById(id)?.querySelector<HTMLElement>('h1[tabindex="-1"]')?.focus()
  }, [id, state])

  const go = useCallback((next: S) => {
    moved.current = true
    if (reducedMotion()) {
      setState(next)
      return
    }
    setLeaving(true)
    window.setTimeout(() => {
      setState(next)
      setLeaving(false)
    }, LEAVE_MS)
  }, [])

  return { state, go, id, className: leaving ? 'mb-swap mb-swap--out' : 'mb-swap' }
}

/** Un id estable para enlazar un texto con un campo. */
export function useFieldId(name: string): string {
  return `${name}-${useId().replaceAll(':', '')}`
}
