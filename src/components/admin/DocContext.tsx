'use client'

import { useFormFields } from '@payloadcms/ui'

import { contextShows, type ContextShow } from '@/lib/admin/doc-context'
import { panelStrings } from '@/lib/admin/strings'

type Props = {
  /** Qué es el documento: «Checklist», «Metalogro», «Página suelta». */
  kind: string
  /** Una frase que lo explica, si hace falta. */
  where?: string
  /** Dónde se ve en la web (contextShows). */
  shows?: ContextShow[]
  /** El campo que guarda la dirección; casi siempre `slug`. */
  slugPath?: string
}

/**
 * La tarjeta de arriba de un formulario (odd/tasks/panel-escritura.md, S2): qué es el documento
 * y dónde se ve en la web, con enlaces que abren en otra pestaña. Va como campo `ui` al principio
 * de la colección y no guarda nada.
 */
export function DocContext({ kind, where, shows = [], slugPath = 'slug' }: Props) {
  const slug = useFormFields(([fields]) => fields[slugPath]?.value)
  const links = contextShows(shows, typeof slug === 'string' ? slug : null)
  const t = panelStrings.context

  return (
    <section className="ta-context" aria-label={t.label(kind)}>
      <p className="ta-context__kind">{kind}</p>
      {where ? <p className="ta-context__where">{where}</p> : null}
      {links.length ? (
        <p className="ta-context__shows">
          <span>{t.shows}</span>
          {links.map((link) =>
            link.href ? (
              <a key={link.text} href={link.href} target="_blank" rel="noopener noreferrer">
                {link.text}
              </a>
            ) : (
              <span key={link.text} className="ta-context__chip">
                {link.text}
              </span>
            ),
          )}
        </p>
      ) : null}
    </section>
  )
}
