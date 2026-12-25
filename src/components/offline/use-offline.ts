'use client'

import { useEffect, useSyncExternalStore } from 'react'

import { OFFLINE_CHANGED_EVENT } from '@/lib/offline/device'
import { offlineSnapshot, wantSavedGuides, type OfflineSnapshot } from '@/lib/offline/start'

function subscribe(onChange: () => void) {
  window.addEventListener(OFFLINE_CHANGED_EVENT, onChange)
  return () => window.removeEventListener(OFFLINE_CHANGED_EVENT, onChange)
}

/** El estado de las guías sin conexión de start.ts (la lista, el dispositivo, la descarga). */
export function useOfflineSnapshot(): OfflineSnapshot | null {
  // Pide la lista de la cuenta, que en las demás páginas no hace falta.
  useEffect(() => wantSavedGuides(), [])
  return useSyncExternalStore(subscribe, offlineSnapshot, () => null)
}
