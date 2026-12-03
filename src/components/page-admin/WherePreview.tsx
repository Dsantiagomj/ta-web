'use client'

import { useConfig, useFormFields, useLocale } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { pageAddress } from '@/lib/admin/strings'
import { pageAdminStrings as t } from '@/lib/site-pages/admin-strings'
import { breadcrumbPreview, parentId } from '@/lib/site-pages/preview'

type Props = {
  /** La colección de la página superior; sin ella, la página no tiene superior. */
  parentCollection?: string
  /** Enseña si sale en el menú (clases y mazmorras). */
  showMenu?: boolean
}

type Parent = { id: string; title: string; state?: string }

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

/**
 * «Dónde va»: las migas y la dirección completa, en vivo (odd/tasks/panel-escritura.md, S7).
 * La página superior solo sale en las migas si está Publicada, como en la web; su nombre se
 * pregunta a la API. Va como campo `ui` y no guarda nada.
 */
export function WherePreview({ parentCollection, showMenu = false }: Props) {
  const {
    config: {
      serverURL,
      routes: { api },
    },
  } = useConfig()
  const locale = useLocale()
  const form = useFormFields(([fields]) => ({
    slug: text(fields.slug?.value),
    title: text(fields.title?.value),
    parent: parentId(fields.parent?.value),
    inMenu: fields.inMenu?.value !== false,
    menuName: text(fields.menuName?.value).trim(),
  }))
  const wanted = parentCollection ? form.parent : null
  const [parent, setParent] = useState<Parent | null>(null)

  // Sincroniza con la API de Payload: el nombre y el estado de la página superior no están en
  // el formulario.
  useEffect(() => {
    if (!wanted || !parentCollection) return
    const controller = new AbortController()
    const url = `${serverURL ?? ''}${api}/${parentCollection}/${wanted}?depth=0&draft=false&locale=${locale.code}`
    fetch(url, { credentials: 'include', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status))
        const doc = (await response.json()) as { title?: unknown; state?: unknown }
        setParent({
          id: wanted,
          title: text(doc.title),
          state: typeof doc.state === 'string' ? doc.state : undefined,
        })
      })
      .catch(() => {
        if (!controller.signal.aborted) setParent(null)
      })
    return () => controller.abort()
  }, [wanted, parentCollection, serverURL, api, locale.code])

  const known = wanted && parent?.id === wanted ? parent : null
  const crumbs = breadcrumbPreview({ title: form.title, parent: known })
  const address = pageAddress(form.slug)

  return (
    <aside className="ta-where" aria-label={t.where.label}>
      <p className="ta-where__label">{t.where.label}</p>
      <p className="ta-where__line">
        <span>{t.where.breadcrumb}</span>
        <span className="ta-where__crumbs">{crumbs.trail.join(' › ')}</span>
      </p>
      {crumbs.parentHidden ? <p className="ta-where__note">{t.where.parentHidden}</p> : null}
      <p className="ta-where__line">
        <span>{t.where.address}</span>
        <span className="ta-where__address">{address ?? t.where.noAddress}</span>
      </p>
      {showMenu ? (
        <p className="ta-where__line">
          <span>{t.where.menu}</span>
          <span className="ta-where__menu">
            {form.inMenu
              ? t.where.menuShown(form.menuName || form.title || t.where.untitled)
              : t.where.menuHidden}
          </span>
        </p>
      ) : null}
    </aside>
  )
}
