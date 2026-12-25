import type { ChangeEvent } from 'react'

import { Checkbox } from '@/components/ui/Checkbox'
import { checkOf, useTypedBefore } from '@/components/ui/ScriptForm'

import { accountStrings as s } from './account-strings'
import { NEW_TAB, NewTabNote } from './NewTab'

interface SignUpConsentProps {
  privacyHref: string
  /** Sin página de términos todavía (LEGAL-2), «los términos» va sin enlace. */
  termsHref: string | null
  /** Con `onChange` la casilla la gobierna el formulario (React); sin él, el navegador. */
  checked?: boolean
  onChange?: (checked: boolean) => void
  /** El error de la casilla, bajo la línea y enlazado con ella. */
  error?: string
}

/**
 * La casilla de aceptación del formulario de registro (LEGAL-3, DESIGN.md, Sign-up form).
 * Sin estado propio: el formulario la envía como `acceptTerms` y el navegador no deja
 * enviarlo sin marcarla. Los enlaces abren en una pestaña nueva para no perder lo escrito.
 */
export function SignUpConsent({
  privacyHref,
  termsHref,
  checked,
  onChange,
  error,
}: SignUpConsentProps) {
  const c = s.consent
  const box = useTypedBefore(checked ?? false, checkOf, (now) => onChange?.(now))
  const controlled = onChange
    ? {
        checked: checked ?? false,
        onChange: (e: ChangeEvent<HTMLInputElement>) => onChange(e.target.checked),
      }
    : {}
  return (
    <>
      <label className="signup-consent mb-check">
        <Checkbox
          ref={box}
          name="acceptTerms"
          id="acceptTerms"
          required
          {...controlled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'acceptTerms-error' : undefined}
        />
        <span>
          {c.before}
          {termsHref ? (
            <a href={termsHref} {...NEW_TAB}>
              {c.terms}
              <NewTabNote />
            </a>
          ) : (
            c.terms
          )}
          {c.between}
          <a href={privacyHref} {...NEW_TAB}>
            {c.privacy}
            <NewTabNote />
          </a>
          {c.after}
        </span>
      </label>
      {error ? (
        <p id="acceptTerms-error" className="mb-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}
