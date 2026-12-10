import { accountStrings as s } from './account-strings'
import { NEW_TAB, NewTabNote } from './NewTab'

interface SignUpConsentProps {
  privacyHref: string
  /** Sin página de términos todavía (LEGAL-2), «los términos» va sin enlace. */
  termsHref: string | null
}

/**
 * La casilla de aceptación del formulario de registro (LEGAL-3, DESIGN.md, Sign-up form).
 * Sin estado propio: el formulario la envía como `acceptTerms` y el navegador no deja
 * enviarlo sin marcarla. Los enlaces abren en una pestaña nueva para no perder lo escrito.
 */
export function SignUpConsent({ privacyHref, termsHref }: SignUpConsentProps) {
  const c = s.consent
  return (
    <label className="signup-consent">
      <input type="checkbox" name="acceptTerms" required />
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
  )
}
