'use client'

import { createContext, useContext, useEffect } from 'react'

import type { SceneEvent } from './scene-state'

/** Cuenta a la escena lo que pasa en el formulario. Sin marco alrededor, no hace nada. */
export const SceneContext = createContext<(event: SceneEvent) => void>(() => {})

export const useScene = () => useContext(SceneContext)

/** Lo que dice el personaje mientras no pasa nada, si no es la frase de su sitio. */
export function useRestLine(line: string | null) {
  const scene = useScene()
  // Sincroniza con la escena, que vive en el marco de fuera y sigue ahí al cambiar de pantalla.
  useEffect(() => scene({ type: 'rest', line }), [scene, line])
}
