// Los iconos del editor de misiones y del selector: los del prototipo, de trazo, en el color
// del texto que los rodea. Decorativos: el botón que los lleva ya dice qué hace.
import type { ReactNode, SVGProps } from 'react'

function Icon({ children, size = 16, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
      width={size}
      {...props}
    >
      {children}
    </svg>
  )
}

type IconProps = { size?: number }
const make = (path: ReactNode) =>
  function Glyph({ size }: IconProps) {
    return <Icon size={size}>{path}</Icon>
  }

export const SearchIcon = make(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>,
)
export const PlusIcon = make(<path d="M12 5v14M5 12h14" />)
export const CloseIcon = make(<path d="M6 6l12 12M18 6 6 18" />)
export const UpIcon = make(<path d="m6 14 6-6 6 6" />)
export const DownIcon = make(<path d="m6 10 6 6 6-6" />)
export const SwapIcon = make(<path d="M7 7h12l-3-3M17 17H5l3 3" />)
export const InfoIcon = make(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </>,
)
export const ScrollIcon = make(
  <>
    <path d="M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8" />
    <path d="M7 4a2 2 0 0 0-2 2v2h4V6a2 2 0 0 0-2-2Z" />
    <path d="M9 8v10a2 2 0 0 1-4 0v-1" />
  </>,
)
