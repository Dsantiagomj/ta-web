// Guardar y quitar en la lista de la cuenta (PREM-14): PUT y DELETE /api/guardadas/[id]. Tras
// cada cambio se pide una sincronización, que baja o borra la copia de este dispositivo.
import { OFFLINE_SYNC_EVENT } from './device'

export type SaveResult = 'saved' | 'limit' | 'premium' | 'failed'

/** Pide a start.ts que sincronice ya (baja la copia nueva o borra la quitada). */
export function requestOfflineSync(): void {
  window.dispatchEvent(new Event(OFFLINE_SYNC_EVENT))
}

export async function saveToAccount(id: number): Promise<SaveResult> {
  try {
    const response = await fetch(`/api/guardadas/${id}`, {
      method: 'PUT',
      credentials: 'same-origin',
    })
    if (response.ok) return 'saved'
    if (response.status === 409) return 'limit'
    if (response.status === 403) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null
      if (body?.error === 'premium_required') return 'premium'
    }
    return 'failed'
  } catch {
    return 'failed'
  }
}

export async function removeFromAccount(id: number): Promise<boolean> {
  try {
    const response = await fetch(`/api/guardadas/${id}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    })
    return response.ok
  } catch {
    return false
  }
}
