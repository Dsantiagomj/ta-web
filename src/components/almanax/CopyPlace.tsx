'use client'

/**
 * Copia dentro del clic, y el aviso llega después con su archivo. Sin `copyText`, que trae los dos:
 * aquí el texto ya está y la página va justa de JavaScript.
 */
async function copy(travel: string): Promise<void> {
  const written = navigator.clipboard?.writeText(travel).then(
    () => true,
    () => false,
  )
  const { sayCopied } = await import('./say-copied')
  sayCopied(travel, (await written) ?? false)
}

/** Las coordenadas del santuario: al pulsarlas se copia su /travel. */
export const CopyPlace = ({
  place,
  travel,
  label,
}: {
  place: string
  travel: string
  label: string
}) => (
  <button type="button" className="ax-place" aria-label={label} onClick={() => void copy(travel)}>
    {place}
  </button>
)
