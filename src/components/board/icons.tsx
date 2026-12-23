// Los iconos del tablero: un trazo cada uno, del color del texto.
export const Stroke = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
)

export const BACK = 'M14.5 5.5 8 12l6.5 6.5'
export const CLOSE = 'M6 6l12 12M18 6 6 18'
export const GROW = 'M14 4.5h5.5V10M19.5 4.5 13 11M10 19.5H4.5V14M4.5 19.5 11 13'
export const DOWN = 'm5.5 9.5 6.5 6.5 6.5-6.5'
export const SEARCH = 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20'

export const Lock = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </svg>
)
