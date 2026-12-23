// Guardar y quitar en la lista de la cuenta (PREM-14): PUT y DELETE /api/guardadas/[id]. Tras
// cada cambio se pide una sincronización, que baja o borra la copia de este dispositivo. Abrir
// una guía actualizada la marca como vista (PREM-13): POST /api/guardadas/[id]/visto.
import { apiFetch } from '@/lib/site/api-fetch'

import { OFFLINE_SYNC_EVENT } from './device'

export type SaveResult = 'saved' | 'limit' | 'premium' | 'failed'

/** Pide a start.ts que sincronice ya (baja la copia nueva o borra la quitada). */
export function requestOfflineSync(): void {
  window.dispatchEvent(new Event(OFFLINE_SYNC_EVENT))
}

export async function saveToAccount(id: number): Promise<SaveResult> {
  const { ok, status, data } = await apiFetch(`/api/guardadas/${id}`, { method: 'PUT' })
  if (ok) return 'saved'
  if (status === 409) return 'limit'
  return status === 403 && data?.error === 'premium_required' ? 'premium' : 'failed'
}

export async function removeFromAccount(id: number): Promise<boolean> {
  return (await apiFetch(`/api/guardadas/${id}`, { method: 'DELETE' })).ok
}

/** La guía se abrió: la cuenta deja de avisar de su última actualización. */
export async function markSeenInAccount(id: number): Promise<boolean> {
  return (await apiFetch(`/api/guardadas/${id}/visto`, { method: 'POST' })).ok
}
