'use client'

import { createPortal } from 'react-dom'

import './overlay.css'
import { ChecklistWindow } from './ChecklistWindow'
import { checklistOverlayStrings as c } from './strings'
import { OpenButton, useOverlayWindow } from './use-overlay-window'

/**
 * «Encima del juego» en una checklist (checklist-encima, DESIGN.md, Game overlay): el botón de
 * la franja del progreso y la ventana pequeña con una misión a la vez. Solo con Premium (lo baja
 * el botón de la cuenta) y solo en el ordenador (CSS): el juego corre ahí.
 */
export function ChecklistOverlay({ title }: { title: string }) {
  const { opened, blocked, open } = useOverlayWindow(title)
  return (
    <>
      <OpenButton
        open={Boolean(opened)}
        blocked={blocked}
        label={c.openLabel}
        onOpen={() => void open()}
      />
      {opened &&
        createPortal(
          <ChecklistWindow win={opened.win} kind={opened.kind} title={title} />,
          opened.win.document.body,
        )}
    </>
  )
}
