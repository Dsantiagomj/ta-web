'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, type ChangeEvent } from 'react'

import { AVATAR_TYPES, announceAccountChange, uploadAvatar } from '@/lib/members/client/avatar-api'

import { identityStrings as s } from './identity-strings'

/** Si la imagen de la cuenta es la cabeza del personaje (una imagen del juego de 64px). */
export function isCharacterHead(avatar: string | null): boolean {
  return avatar?.startsWith('/img/game/cabezas/') ?? false
}

/**
 * La imagen de la cuenta en su aro: la cabeza del personaje a su tamaño, una imagen subida o del
 * proveedor llenando el círculo, o la inicial del nombre si no hay ninguna.
 */
export function AvatarPicture({ avatar, name }: { avatar: string | null; name: string }) {
  const head = isCharacterHead(avatar)
  return (
    <span className={head ? 'mb-pic mb-pic--head' : 'mb-pic'} aria-hidden="true">
      {avatar ? (
        // La cabeza del juego o una imagen de la cuenta: ni next/image ni tamaños, es un avatar.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar} alt="" referrerPolicy="no-referrer" />
      ) : (
        [...name][0]?.toUpperCase()
      )}
    </span>
  )
}

type Message = { kind: 'ok' | 'error'; text: string } | null

/**
 * La imagen de la cuenta como botón (S6): al hacer clic se elige un archivo y se sube sin más
 * pasos, como en Discord. Si sale bien, la página se refresca y la cabecera vuelve a pedir la
 * cuenta. El resultado se anuncia en su región `status`.
 */
export function AvatarButton({ avatar, name }: { avatar: string | null; name: string }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<Message>(null)

  async function picked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Vaciarlo deja volver a elegir el mismo archivo después de un error.
    event.target.value = ''
    if (!file || pending) return
    setPending(true)
    setMessage({ kind: 'ok', text: s.saving })
    const failure = await uploadAvatar(file)
    setPending(false)
    if (failure) {
      setMessage({ kind: 'error', text: s.errors[failure] })
      return
    }
    setMessage({ kind: 'ok', text: s.saved })
    announceAccountChange()
    router.refresh()
  }

  return (
    <div className="mb-avatar-pick">
      <button
        type="button"
        className="mb-avatar-btn"
        aria-label={s.change}
        aria-busy={pending || undefined}
        onClick={() => input.current?.click()}
      >
        <AvatarPicture avatar={avatar} name={name} />
        <span className="mb-avatar-btn__cam" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.4-2h5l1.4 2h1.6A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" />
            <circle cx="12" cy="12.5" r="3.25" />
          </svg>
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept={AVATAR_TYPES.join(',')}
        hidden
        tabIndex={-1}
        onChange={picked}
      />
      <p
        className={
          message?.kind === 'error' ? 'mb-avatar-pick__msg is-error' : 'mb-avatar-pick__msg'
        }
        role="status"
      >
        {message?.text}
      </p>
    </div>
  )
}
