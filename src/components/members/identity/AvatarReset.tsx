'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { announceAccountChange, removeAvatar } from '@/lib/members/client/avatar-api'

import { identityStrings as s } from './identity-strings'

/**
 * Quita la imagen subida (S6): la cuenta vuelve a la cabeza del personaje («Volver a mi
 * personaje») o, sin personaje, a la del proveedor o la inicial («Quitar la imagen»).
 */
export function AvatarReset({ hasCharacter }: { hasCharacter: boolean }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function reset() {
    if (pending) return
    setPending(true)
    setError(null)
    const failure = await removeAvatar()
    setPending(false)
    if (failure) {
      setError(s.errors[failure])
      return
    }
    announceAccountChange()
    router.refresh()
  }

  return (
    <>
      <button
        type="button"
        className="mb-btn mb-btn--ghost mb-btn--sm"
        aria-disabled={pending || undefined}
        onClick={reset}
      >
        {hasCharacter ? s.resetToCharacter : s.remove}
      </button>
      <p className="mb-avatar-pick__msg is-error" role="status">
        {error}
      </p>
    </>
  )
}
