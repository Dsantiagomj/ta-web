import { homeStrings } from '@/components/home/strings'

const windows = homeStrings.deal.window

/** Lo que llevan las dos cartas sin un objeto del juego: la guía y la lista de misiones. */
export const CardWindow = ({ of }: { of: keyof typeof windows }) => (
  <span className="hand__window">
    <strong>{windows[of].title}</strong>
    <i />
    <i />
    {of === 'overlay' && <em>{windows.overlay.travel}</em>}
  </span>
)
