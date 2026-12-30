'use client'

import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { useApiUrl } from '@/components/quest-guide-admin/linked-quest'
import { achievementStrings, type GroupSection } from '@/lib/achievements/strings'

import { representativeArt, representativeRef, type RepresentativeRef } from './preview-model'

const t = achievementStrings.groupPanel
const isSection = (value: unknown): value is GroupSection =>
  value === 'stories' || value === 'zones' || value === 'seasonal'

type Loaded = { key: string; src: string | null }

/**
 * La imagen del personaje elegido: se pide una vez por personaje (no con cada tecla) a la API
 * de Payload. Sin personaje, sin respuesta o sin archivo, null.
 */
function useArt(ref: RepresentativeRef | null): string | null {
  const apiUrl = useApiUrl()
  const key = ref ? `${ref.to}/${ref.id}` : ''
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  // Sincroniza con la API REST de Payload, fuera de React.
  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    fetch(`${apiUrl}/${key}?depth=1`, { credentials: 'include', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((doc: object) => {
        const kind = key.startsWith('npcs') ? 'npcs' : 'monsters'
        setLoaded({ key, src: representativeArt(kind, doc) })
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') setLoaded({ key, src: null })
      })
    return () => controller.abort()
  }, [apiUrl, key])

  return key && loaded?.key === key ? loaded.src : null
}

/**
 * La fila de /metalogros tal como saldrá (nombre, sección y personaje), leída del formulario
 * en vivo. Repite el contenido de la fila pública (`ZoneRow` de MetalogrosIndex), no su estilo.
 * Va como campo `ui` y no guarda nada.
 */
export function TilePreview() {
  const name = useFormFields(([fields]) => fields.name?.value)
  const section = useFormFields(([fields]) => fields.section?.value)
  const representative = useFormFields(([fields]) => fields.representative?.value)
  const ref = representativeRef(representative)
  const art = useArt(ref)
  const title = typeof name === 'string' && name.trim() ? name.trim() : '…'
  const sectionName = achievementStrings.sections[isSection(section) ? section : 'zones']

  return (
    <aside className="ta-tile-preview" aria-label={t.previewTitle}>
      <p className="ta-tile-preview__k">{t.previewTitle}</p>
      <p className="ta-tile-preview__section">{sectionName}</p>
      <div className="ta-tile-preview__tile">
        {art ? (
          // eslint-disable-next-line @next/next/no-img-element -- la API del panel da la dirección tal cual; no hay variantes que elegir
          <img className="ta-tile-preview__art" src={art} alt="" />
        ) : (
          <svg
            className="ta-tile-preview__art ta-tile-preview__art--none"
            data-silhouette=""
            viewBox="0 0 30 50"
            aria-hidden="true"
          >
            <circle cx="15" cy="9" r="7" />
            <path d="M4 50V24c0-6 5-9 11-9s11 3 11 9v26Z" />
          </svg>
        )}
        <span className="ta-tile-preview__name">{title}</span>
      </div>
    </aside>
  )
}
