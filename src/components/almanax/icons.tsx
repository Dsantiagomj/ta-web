const stroke = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

export const BackIcon = () => (
  <svg {...stroke}>
    <path d="M10 3 5 8l5 5" />
  </svg>
)
export const ForwardIcon = () => (
  <svg {...stroke}>
    <path d="m6 3 5 5-5 5" />
  </svg>
)
export const CloseIcon = () => (
  <svg {...stroke}>
    <path d="m4 4 8 8M12 4l-8 8" />
  </svg>
)
