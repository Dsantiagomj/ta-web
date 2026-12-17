'use client'

import { useEffect, useRef, useState } from 'react'

const TOAST_MS = 4000

/** Un aviso corto (`.toast`) que se va solo; uno nuevo reemplaza al anterior. */
export function useToast(): [string, (text: string) => void] {
  const [text, setText] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Limpia el temporizador del navegador al desmontar.
  useEffect(() => () => clearTimeout(timer.current), [])
  return [
    text,
    (next) => {
      clearTimeout(timer.current)
      setText(next)
      timer.current = setTimeout(() => setText(''), TOAST_MS)
    },
  ]
}
