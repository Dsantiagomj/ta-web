'use client'

import { useSyncExternalStore } from 'react'

import { ArrowIcon } from '@/components/site/icons'
import { SideScene } from '@/components/site/side/SideScene'
import { Button } from '@/components/ui/Button'
import { OFFLINE_CHANGED_EVENT, browserStorage, readDevice } from '@/lib/offline/device'

import { offlineUiStrings } from './offline-strings'

// /sin-conexion (PREM-14; DESIGN.md, Saved guides): lo que el service worker sirve sin red cuando
// la página que se pidió no está guardada. Lee las copias de este dispositivo del localStorage: sin
// red no hay cuenta a la que preguntar. Cuando la red vuelve, lo dice y el zaap se enciende.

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

// Solo cuenta el aviso de que la red volvió con la página abierta. `navigator.onLine` al llegar no
// dice nada: con la wifi puesta y sin internet vale true, y el worker sirvió esta página igual.
let back = false

function subscribeNetwork(onChange: () => void) {
  const follow = (event: Event) => {
    back = event.type === 'online'
    onChange()
  }
  window.addEventListener('online', follow)
  window.addEventListener('offline', follow)
  return () => {
    back = false
    window.removeEventListener('online', follow)
    window.removeEventListener('offline', follow)
  }
}

export function OfflineFallback() {
  const copies = useSyncExternalStore(subscribe, savedCopies, () => noCopies)
  const online = useSyncExternalStore(
    subscribeNetwork,
    () => back,
    () => false,
  )
  return (
    <>
      <div className="side__col" data-back={online || undefined}>
        <div className="off__say" aria-live="polite">
          <h1 className="side__t">{online ? s.backTitle : s.title}</h1>
          <p className="side__l">{online ? s.backLead : s.lead}</p>
        </div>
        <section aria-labelledby="sv-offline-list">
          <h2 className="off__h" id="sv-offline-list">
            {s.listTitle}
          </h2>
          {copies.length === 0 ? (
            <p className="off__none">{s.empty}</p>
          ) : (
            <ul className="off__list" role="list">
              {copies.map((copy) => (
                <li key={copy.id}>
                  <a href={`/${copy.slug}`}>
                    <b>{copy.title}</b>
                    <ArrowIcon />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="side__go">
          <Button variant="secondary" onClick={() => window.location.reload()}>
            {online ? s.open : s.retry}
          </Button>
        </p>
      </div>
      <SideScene place="zaap" />
    </>
  )
}
