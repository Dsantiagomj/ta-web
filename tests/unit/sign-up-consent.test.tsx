// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SignUpConsent } from '@/components/site/SignUpConsent'
import { signUpLegalLinks } from '@/components/site/nav'
import { legacyHref } from '@/lib/site/legacy'

// La línea de aceptación del registro (LEGAL-3, DESIGN.md, Sign-up form): el texto
// aprobado, los dos enlaces en una pestaña nueva y la casilla obligatoria.

const render = (links: { privacyHref: string; termsHref: string | null }) => {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(<SignUpConsent {...links} />)
  return host
}

/** El texto que se ve, sin el aviso de pestaña nueva para el lector de pantalla. */
const visible = (node: Element) => {
  const copy = node.cloneNode(true) as Element
  copy.querySelectorAll('.sr-only').forEach((note) => note.remove())
  return copy.textContent
}

describe('SignUpConsent', () => {
  it('dice la línea aprobada con los dos enlaces en una pestaña nueva', () => {
    const host = render({ privacyHref: '/politica-de-privacidad', termsHref: '/terminos' })
    expect(visible(host)).toBe(
      'Tengo al menos 14 años y acepto los términos y la política de privacidad.',
    )
    const links = [...host.querySelectorAll('a')]
    expect(links.map((a) => [visible(a), a.getAttribute('href')])).toEqual([
      ['los términos', '/terminos'],
      ['la política de privacidad', '/politica-de-privacidad'],
    ])
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toBe('noopener')
      expect(a.querySelector('.sr-only')?.textContent).toBeTruthy()
    }
  })

  it('la casilla es obligatoria y va dentro de la etiqueta', () => {
    const box = render({ privacyHref: '/p', termsHref: '/t' }).querySelector('input')!
    expect(box.type).toBe('checkbox')
    expect(box.name).toBe('acceptTerms')
    expect(box.required).toBe(true)
    expect(box.closest('label')).not.toBeNull()
  })

  it('sin página de términos, «los términos» va sin enlace y el texto no cambia', () => {
    const host = render({ privacyHref: '/politica-de-privacidad', termsHref: null })
    expect(visible(host)).toBe(
      'Tengo al menos 14 años y acepto los términos y la política de privacidad.',
    )
    expect([...host.querySelectorAll('a')].map(visible)).toEqual(['la política de privacidad'])
  })
})

describe('signUpLegalLinks', () => {
  const page = (slug: string) => ({ slug, href: `/${slug}`, name: slug })

  it('enlaza las páginas publicadas del sitio', () => {
    expect(signUpLegalLinks([page('politica-de-privacidad'), page('terminos')])).toEqual({
      privacyHref: '/politica-de-privacidad',
      termsHref: '/terminos',
    })
  })

  it('sin páginas, la privacidad va a Squarespace como en el pie y los términos a nada', () => {
    expect(signUpLegalLinks([])).toEqual({
      privacyHref: legacyHref('politica-de-privacidad'),
      termsHref: null,
    })
  })
})
