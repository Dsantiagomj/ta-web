'use client'

import { useState, useSyncExternalStore } from 'react'

import { removeFromAccount, requestOfflineSync } from '@/lib/offline/saved-api'
import { offlineSupported, switchOffline, type OfflineSnapshot } from '@/lib/offline/start'

import { CheckIcon, Ring } from './offline-icons'
import { offlineUiStrings } from './offline-strings'
import { useOfflineSnapshot } from './use-offline'
import { useToast } from './use-toast'

// La parte viva de /guardadas con Premium (PREM-14; DESIGN.md, Saved guides): el interruptor de
// este dispositivo y la lista de la cuenta con el estado de cada copia. No pide nada por su
// cuenta: lee lo que publica src/lib/offline/start.ts, que arranca el botón de la cuenta. Las
// guías que Torre cambió después de la última visita suben primero con «Actualizada» (PREM-13).

const s = offlineUiStrings.page

const noop = () => () => {}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="mb-stroke">
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </svg>
  )
}

type CopyState = 'offline' | 'downloading' | 'online'

function copyState(id: number, snapshot: OfflineSnapshot, supported: boolean): CopyState {
  if (!supported || !snapshot.device.on) return 'online'
  if (snapshot.device.guides[String(id)]) return 'offline'
  return snapshot.syncing || snapshot.downloading === id ? 'downloading' : 'online'
}

function CopyTag({ state }: { state: CopyState }) {
  if (state === 'offline') {
    return (
      <span className="mb-tag mb-tag--line sv-tag--ok">
        <CheckIcon />
        {s.offline}
      </span>
    )
  }
  if (state === 'downloading') {
    return (
      <span className="mb-tag mb-tag--line">
        <Ring />
        {s.downloading}
      </span>
    )
  }
  return <span className="mb-tag mb-tag--line">{s.onlineOnly}</span>
}

export function SavedGuidesIsland() {
  const snapshot = useOfflineSnapshot()
  // En el servidor no hay navegador: se pinta como si pudiera y se corrige al hidratar.
  const supported = useSyncExternalStore(noop, offlineSupported, () => true)
  const [gone, setGone] = useState<ReadonlySet<number>>(new Set())
  const [toast, showToast] = useToast()

  const on = supported && (snapshot?.device.on ?? true)

  async function toggleDevice() {
    const next = !on
    await switchOffline(next)
    showToast(next ? offlineUiStrings.toast.deviceOn : offlineUiStrings.toast.deviceOff)
  }

  async function remove(id: number) {
    const ok = await removeFromAccount(id)
    if (ok) setGone((current) => new Set(current).add(id))
    showToast(ok ? offlineUiStrings.toast.removed : offlineUiStrings.toast.removeFailed)
    if (ok) requestOfflineSync()
  }

  const kept = snapshot?.saved?.filter((guide) => !gone.has(guide.id)) ?? null
  const guides = kept && [
    ...kept.filter((guide) => guide.updated),
    ...kept.filter((guide) => !guide.updated),
  ]

  return (
    <>
      <section className="mb-card" aria-label={s.device}>
        <div className="sv-dev">
          <span className="mb-line__icon">
            <PhoneIcon />
          </span>
          <b className="sv-dev__title" id="sv-device">
            {s.device}
          </b>
          {supported && (
            <button
              type="button"
              className="sv-switch"
              role="switch"
              aria-checked={on}
              aria-labelledby="sv-device"
              onClick={() => void toggleDevice()}
            />
          )}
        </div>
        <p className="sv-hint">{supported ? s.hint : s.unsupported}</p>
      </section>

      <section className="mb-section" aria-labelledby="sv-list">
        <h2 className="mb-h2" id="sv-list">
          {s.listTitle}
        </h2>
        {guides === null ? (
          <p className="mb-muted" role="status">
            {snapshot && !snapshot.syncing ? s.loadFailed : s.loading}
          </p>
        ) : guides.length === 0 ? (
          <p className="mb-note">{s.empty}</p>
        ) : (
          <ul className="mb-lines">
            {guides.map((guide) => (
              <li key={guide.id} className="mb-line">
                <span className="mb-line__main">
                  <a className="sv-guide" href={`/${guide.slug}`}>
                    {guide.title}
                  </a>
                  {(guide.zone || guide.level) && (
                    <span>{s.subtitle(guide.zone, guide.level)}</span>
                  )}
                </span>
                <span className="mb-line__side">
                  {guide.updated && (
                    <span className="mb-tag mb-tag--line sv-tag--upd">
                      <span className="sv-dot" aria-hidden="true" />
                      {offlineUiStrings.alert.tag}
                    </span>
                  )}
                  <CopyTag state={copyState(guide.id, snapshot!, supported)} />
                  <button
                    type="button"
                    className="mb-btn mb-btn--ghost"
                    aria-label={s.removeLabel(guide.title)}
                    onClick={() => void remove(guide.id)}
                  >
                    {s.remove}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p role="status" className="toast" data-visible={toast ? '' : undefined}>
        {toast}
      </p>
    </>
  )
}
