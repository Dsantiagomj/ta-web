import { useEffect, useRef, useState } from 'react'

import { Stroke } from './icons'

/** Lo que admite el servidor (`MAX_SEARCH`, src/lib/board/http.ts). */
const MAX_CHARS = 100
const PAUSE_MS = 300

/** Un buscador que pregunta cuando se deja de escribir. */
export function SearchBox({
  id,
  icon,
  placeholder,
  initial = '',
  onSearch,
}: {
  id: string
  icon: string
  placeholder: string
  /** Lo que ya se buscaba. */
  initial?: string
  onSearch: (text: string) => void
}) {
  const [text, setText] = useState(initial)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Limpia el temporizador del navegador al desmontar: «Quitar filtros» no deja una búsqueda atrás.
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <span className="tb-find">
      <Stroke d={icon} />
      <input
        id={id}
        type="search"
        autoComplete="off"
        maxLength={MAX_CHARS}
        placeholder={placeholder}
        value={text}
        onChange={({ target: { value } }) => {
          setText(value)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => onSearch(value.trim()), PAUSE_MS)
        }}
      />
    </span>
  )
}
