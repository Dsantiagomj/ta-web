'use client'

import { useSyncExternalStore } from 'react'

import { OFFLINE_CHANGED_EVENT, browserStorage, readDevice } from '@/lib/offline/device'

import { offlineUiStrings } from './offline-strings'

// La lista de /sin-conexion (PREM-14; DESIGN.md, Saved guides): la página que el service worker
// sirve sin red cuando la que se pidió no está guardada. Lee las copias de este dispositivo del
// localStorage: sin red no hay cuenta a la que preguntar.

const s = offlineUiStrings.fallback

type Copy = { id: string; slug: string; title: string }

let cachedRaw: string | null | undefined
let cachedList: Copy[] = []

function savedCopies(): Copy[] {
  const storage = browserStorage()
  const device = readDevice(storage)
  const raw = JSON.stringify(device.guides)
  // useSyncExternalStore pide la misma referencia mientras no cambie.
  if (raw === cachedRaw) return cachedList
  cachedRaw = raw
  cachedList = Object.entries(device.guides)
    .map(([id, copy]) => ({ id, slug: copy.slug, title: copy.title }))
    .sort((a, b) => a.title.localeCompare(b.title, 'es'))
  return cachedList
}

const noCopies: Copy[] = []

function subscribe(onChange: () => void) {
  window.addEventListener(OFFLINE_CHANGED_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(OFFLINE_CHANGED_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function OfflineFallback() {
  const copies = useSyncExternalStore(subscribe, savedCopies, () => noCopies)
  return (
    <>
      <section className="mb-section" aria-labelledby="sv-offline-list">
        <h2 className="mb-h2" id="sv-offline-list">
          {s.listTitle}
        </h2>
        {copies.length === 0 ? (
          <p className="mb-note">{s.empty}</p>
        ) : (
          <ul className="mb-lines">
            {copies.map((copy) => (
              <li key={copy.id} className="mb-line">
                <a className="sv-guide" href={`/${copy.slug}`}>
                  {copy.title}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
      <button
        type="button"
        className="mb-btn mb-btn--secondary sv-retry"
        onClick={() => window.location.reload()}
      >
        {s.retry}
      </button>
    </>
  )
}
