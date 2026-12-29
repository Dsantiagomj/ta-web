'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'

import { Dialog } from '@/components/ui/Dialog'
import { PROGRESS_EVENT } from '@/lib/browser-storage/keys'
import { localStore } from '@/lib/browser-storage/storage'
import { hasCharacter } from '@/lib/members/client/character'
import { boundProfile, pullIfBound } from '@/lib/progress-sync/bound'
import { toEntries } from '@/lib/progress-sync/entries'
import { readGuest, settleGuest } from '@/lib/progress-sync/guest'
import {
  listImports,
  startImport,
  undoImport,
  uploadImport,
  type ImportSummary,
} from '@/lib/progress-sync/imports'
import type { FetchLike } from '@/lib/progress-sync/transport'

import { PremiumLock } from '../premium/PremiumLock'
import { personajeStrings } from './personaje-strings'

const s = personajeStrings.imports

type Profile = { id: string; name: string; breedId: number | null; readOnly?: boolean }
type Notice = { kind: 'ok' | 'error'; text: string } | null

const fetcher: FetchLike = (input, init) => fetch(input, init)
const dateOf = (iso: string) =>
  new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso))

/**
 * Si hay algo apartado en este navegador; en el servidor, nada. Aquí, apartarlo o traerlo cambia el
 * progreso; otra pestaña lo avisa con `storage`.
 */
const subscribeStash = (change: () => void) => {
  window.addEventListener(PROGRESS_EVENT, change)
  window.addEventListener('storage', change)
  return () => {
    window.removeEventListener(PROGRESS_EVENT, change)
    window.removeEventListener('storage', change)
  }
}
const stashPresent = () => {
  const storage = localStore()
  return storage !== null && readGuest(storage) !== null
}

/**
 * Las importaciones (UX-02, DESIGN.md, Account and Premium components): la entrada a «Importar
 * desde Dofus» (con su candado sin Premium), cada importación de los últimos 30 días con «Deshacer
 * la importación», y el progreso que se apartó en este navegador al entrar (guest.ts) para
 * llevarlo a un personaje. Sin personaje creado no hay a dónde importar.
 */
export function ImportsSection({
  profiles,
  premium,
  art,
}: {
  profiles: Profile[]
  premium: boolean
  /** El dibujo de la tarjeta de «Importar desde Dofus»; la página lo pinta con su sala. */
  art?: ReactNode
}) {
  const [imports, setImports] = useState<ImportSummary[]>([])
  // Importado aquí, lo apartado ya no está (y `storage` no avisa a la misma pestaña).
  const [settled, setSettled] = useState(false)
  const hasStash = useSyncExternalStore(subscribeStash, stashPresent, () => false) && !settled
  const [notice, setNotice] = useState<Notice>(null)
  const [undoing, setUndoing] = useState<ImportSummary | null>(null)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const writable = profiles.filter((profile) => !profile.readOnly)
  const [target, setTarget] = useState(writable[0]?.id)
  // La importación empezada que no terminó de subir: el reintento sigue en ella, para que lo
  // subido a medias y el resto queden en una sola «Deshacer» (como al cerrar sesión).
  const unfinished = useRef<{ id: string; profile: string; target: string } | null>(null)

  /** El nombre de ahora: el de la importación es de cuando se pidió la lista. */
  const nameOf = ({ profile }: ImportSummary) =>
    profiles.find((p) => p.id === profile.id)?.name ?? profile.name

  async function refresh() {
    const listed = await listImports(fetcher)
    if (listed.status === 'ok') setImports(listed.imports)
  }

  // Sincroniza con el servidor: la lista solo existe ahí.
  useEffect(() => {
    let alive = true
    void listImports(fetcher).then((listed) => {
      if (alive && listed.status === 'ok') setImports(listed.imports)
    })
    return () => {
      alive = false
    }
  }, [])

  async function undo(item: ImportSummary) {
    setBusy(true)
    const result = await undoImport(fetcher, item.id)
    setBusy(false)
    setUndoing(null)
    if (result.status === 'ok' || result.status === 'already-undone') {
      setImports((now) =>
        now.map((row) =>
          row.id === item.id ? { ...row, undoneAt: row.undoneAt ?? new Date().toISOString() } : row,
        ),
      )
      // Lo devuelto lleva la hora de ahora: este navegador lo trae y gana a lo importado.
      pullIfBound(item.profile.id)
      setNotice({ kind: 'ok', text: result.status === 'ok' ? s.undoneOk : s.undoGone })
    } else if (result.status === 'not-found') {
      setNotice({ kind: 'error', text: s.undoGone })
    } else {
      setNotice({ kind: 'error', text: result.status === 'session' ? s.session : s.undoFailed })
    }
  }

  async function importStash() {
    const storage = localStore()
    const stash = storage && readGuest(storage)
    if (!storage || !stash || !target) return
    setBusy(true)
    const reuse = unfinished.current?.target === target ? unfinished.current : null
    const started = reuse
      ? ({ status: 'ok', id: reuse.id, profile: reuse.profile } as const)
      : await startImport(fetcher, target)
    const uploaded =
      started.status === 'ok'
        ? await uploadImport(toEntries(stash), {
            fetcher,
            importId: started.id,
            profile: started.profile,
          })
        : started.status
    setBusy(false)
    setPicking(false)
    // Cerrada (se deshizo o caducó) o terminada, el siguiente intento empieza otra.
    unfinished.current =
      started.status === 'ok' && uploaded !== 'ok' && uploaded !== 'closed'
        ? { id: started.id, profile: started.profile, target }
        : null
    if (started.status !== 'ok' || uploaded !== 'ok') {
      const name = writable.find((profile) => profile.id === target)?.name ?? ''
      setNotice({ kind: 'error', text: stashError(uploaded, name) })
      return
    }
    try {
      settleGuest(storage, started.profile === boundProfile())
    } catch {
      // Ya está en la cuenta: lo que no se pudo olvidar de este navegador no se pierde.
    }
    setSettled(true)
    const name = writable.find((profile) => profile.id === started.profile)?.name ?? ''
    setNotice({ kind: 'ok', text: s.stashOk(name) })
    void refresh()
  }

  const created = hasCharacter(profiles)
  if (!created && imports.length === 0 && !hasStash && !notice) return null

  return (
    <section className="mb-imports" aria-labelledby="pj-imports">
      <h3 className="mb-imports__title" id="pj-imports">
        {s.title}
      </h3>
      {created && (
        <div className="mb-imp">
          {art}
          <div className="mb-imp__text">
            <h4 className="mb-imp__title">{s.fromDofus}</h4>
            <p className="mb-copy">{s.fromDofusText}</p>
            {premium ? (
              // eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion)
              <a
                className="mb-btn mb-btn--secondary"
                href="/cuenta/importar"
                aria-label={s.fromDofus}
              >
                {s.fromDofusGo}
              </a>
            ) : (
              <PremiumLock>{s.fromDofusLock}</PremiumLock>
            )}
          </div>
        </div>
      )}
      {imports.length > 0 && <p className="mb-copy">{s.lead}</p>}
      {notice && (
        <p
          className={notice.kind === 'ok' ? 'mb-note mb-note--ok' : 'mb-alert'}
          role={notice.kind === 'ok' ? 'status' : 'alert'}
        >
          {notice.text}
        </p>
      )}
      {hasStash && (
        <div className="mb-session mb-imports__stash">
          <span className="mb-session__main">
            <strong>{s.stashTitle}</strong>
            <span>{s.stashText}</span>
          </span>
          {writable.length > 0 && (
            <button
              type="button"
              className="mb-btn mb-btn--secondary"
              onClick={() => setPicking(true)}
            >
              {s.stashImport}
            </button>
          )}
        </div>
      )}
      {imports.length > 0 && (
        <ul className="mb-sessions" aria-label={s.listLabel}>
          {imports.map((item) => (
            <li className="mb-session" key={item.id}>
              <span className="mb-session__main">
                <strong>{s.into(nameOf(item))}</strong>
                <span>
                  {item.undoneAt ? s.undone(dateOf(item.undoneAt)) : s.when(dateOf(item.createdAt))}
                </span>
              </span>
              {!item.undoneAt && (
                <button
                  type="button"
                  className="mb-btn mb-btn--ghost"
                  onClick={() => setUndoing(item)}
                >
                  {s.undo}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={undoing !== null}
        onClose={() => !busy && setUndoing(null)}
        titleId="pj-undo-t"
        busy={busy}
      >
        <div className="dlg__in mb-dialog__in">
          <h2 className="mb-dialog__title" id="pj-undo-t">
            {s.undoTitle}
          </h2>
          <p className="mb-copy">{undoing ? s.undoBody(nameOf(undoing)) : null}</p>
          <div className="mb-dialog__act">
            <button
              type="button"
              className="mb-btn mb-btn--ghost"
              onClick={() => setUndoing(null)}
              disabled={busy}
            >
              {s.cancel}
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--primary"
              onClick={() => undoing && void undo(undoing)}
              disabled={busy}
              aria-busy={busy}
            >
              {busy ? s.undoPending : s.undoConfirm}
            </button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={picking}
        onClose={() => !busy && setPicking(false)}
        titleId="pj-stash-t"
        busy={busy}
      >
        <div className="dlg__in mb-dialog__in">
          <h2 className="mb-dialog__title" id="pj-stash-t">
            {s.stashDialogTitle}
          </h2>
          <div role="radiogroup" aria-labelledby="pj-stash-t" className="mb-imports__targets">
            {writable.map((profile) => (
              <label className="mb-imports__target" key={profile.id}>
                <input
                  type="radio"
                  name="pj-stash-target"
                  value={profile.id}
                  checked={target === profile.id}
                  onChange={() => setTarget(profile.id)}
                />
                <span>{profile.name}</span>
              </label>
            ))}
          </div>
          <p className="mb-copy">{s.stashHint}</p>
          <div className="mb-dialog__act">
            <button
              type="button"
              className="mb-btn mb-btn--ghost"
              onClick={() => setPicking(false)}
              disabled={busy}
            >
              {s.cancel}
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--primary"
              onClick={() => void importStash()}
              disabled={busy || !target}
              aria-busy={busy}
            >
              {busy ? s.stashPending : s.stashConfirm}
            </button>
          </div>
        </div>
      </Dialog>
    </section>
  )
}

/** Por qué no se importó: reintentar solo arregla los fallos de red o del servidor. */
function stashError(result: string, name: string): string {
  if (result === 'session') return s.session
  if (result === 'read-only') return s.stashReadOnly(name)
  if (result === 'full') return s.stashFull(name)
  return s.stashFailed
}
