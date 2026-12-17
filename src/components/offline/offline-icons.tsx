// Los dibujos de «Guardar» y de la página de guías guardadas (PREM-14), en trazo.

export function BookmarkIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1z" />
    </svg>
  )
}

/** Un aro que gira mientras baja una copia. */
export function Ring() {
  return (
    <svg className="sv-ring" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <circle className="sv-ring__track" cx="10" cy="10" r="8" />
      <circle className="sv-ring__fill" cx="10" cy="10" r="8" />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}
