'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { PREMIUM_HREF, premiumStrings } from '@/components/members/premium/PremiumLock'
import { offlineSupported } from '@/lib/offline/start'
import { removeFromAccount, requestOfflineSync, saveToAccount } from '@/lib/offline/saved-api'

import { BookmarkIcon, CheckIcon, Ring } from './offline-icons'
import { offlineUiStrings as s } from './offline-strings'
import { useOfflineSnapshot } from './use-offline'
import { useToast } from './use-toast'

// «Guardar» en la cabecera de una guía (PREM-14; DESIGN.md, Saved guides). La página ISR solo
// pinta el hueco vacío (`[data-save-guide]` en QuestHeader); este componente llega con el botón
// de la cuenta, en su propio trozo, y se pinta dentro con un portal: quien no tiene cuenta no lo
// ve ni lo baja. Con Premium guarda en la cuenta y la copia baja a este dispositivo; gratis o
// con el Premium terminado, el mismo botón abre el candado.

type Plan = 'free' | 'premium' | 'lapsed'

const planOf = (value: unknown): Plan =>
  value === 'premium' ? 'premium' : value === 'lapsed' ? 'lapsed' : 'free'

function Locked() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const popId = useId()

  // Abierto, un clic fuera o Escape lo cierran (Escape devuelve el foco al botón).
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="sv" ref={box}>
      <button
        ref={button}
        type="button"
        className="sv-btn"
        data-locked=""
        aria-expanded={open}
        aria-controls={popId}
        onClick={() => setOpen((value) => !value)}
      >
        <BookmarkIcon />
        <span>{s.save.save}</span>
      </button>
      <div className="sv-pop" id={popId} role="dialog" aria-label={s.save.lockLabel} hidden={!open}>
        <p className="sv-lock">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
            <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
          </svg>
          <span>
            {s.save.lock} <a href={PREMIUM_HREF}>{premiumStrings.seePremium}</a>
          </span>
        </p>
      </div>
    </div>
  )
}

function Premium({ id }: { id: number }) {
  const snapshot = useOfflineSnapshot()
  // Lo que acaba de cambiar aquí, hasta que llegue una lista nueva de la cuenta.
  const [mine, setMine] = useState<{ saved: boolean; list: unknown } | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, showToast] = useToast()

  const listed = snapshot?.saved ? snapshot.saved.some((guide) => guide.id === id) : null
  const saved = mine && (mine.list === snapshot?.saved || listed === null) ? mine.saved : listed
  // Sin la lista aún no se sabe si está guardada: mejor nada que un «Guardar» que cambia.
  if (saved === null) return null

  const device = snapshot?.device
  const keeps = offlineSupported() && (device?.on ?? true)
  const ready = !!device?.guides[String(id)]
  const saving = busy || (saved && keeps && !ready && !!snapshot?.syncing)

  async function toggle() {
    if (busy) return
    setBusy(true)
    if (saved) {
      const ok = await removeFromAccount(id)
      if (ok) setMine({ saved: false, list: snapshot?.saved })
      showToast(ok ? s.toast.removed : s.toast.removeFailed)
    } else {
      const result = await saveToAccount(id)
      if (result === 'saved') setMine({ saved: true, list: snapshot?.saved })
      showToast(
        result === 'saved'
          ? keeps
            ? s.toast.saved
            : s.toast.savedOnline
          : result === 'limit'
            ? s.toast.limit
            : s.toast.failed,
      )
    }
    setBusy(false)
    requestOfflineSync()
  }

  return (
    <div className="sv">
      <button
        type="button"
        className="sv-btn"
        aria-pressed={saved}
        aria-busy={saving || undefined}
        onClick={() => void toggle()}
      >
        {saving ? <Ring /> : <BookmarkIcon />}
        <span>{saving ? s.save.saving : saved ? s.save.saved : s.save.save}</span>
      </button>
      {saved && ready && !saving && (
        <span className="sv-state">
          <CheckIcon />
          <span>{s.save.ready}</span>
        </span>
      )}
      <p role="status" className="toast" data-visible={toast ? '' : undefined}>
        {toast}
      </p>
    </div>
  )
}

/** El botón dentro del hueco de la cabecera de la guía. */
export function SaveGuidePortal({ slot, plan }: { slot: HTMLElement; plan: unknown }) {
  // El plan de /api/guardadas, más reciente que el de /api/me si el Premium acaba de terminar.
  const known = useOfflineSnapshot()?.plan
  const id = Number(slot.dataset.saveGuide)
  if (!Number.isInteger(id) || id <= 0) return null
  const premium = (known ?? planOf(plan)) === 'premium'
  return createPortal(premium ? <Premium id={id} /> : <Locked />, slot)
}
