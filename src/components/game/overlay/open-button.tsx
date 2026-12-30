import { overlayButtonStrings as s } from './button-strings'

/** La guía en su ventana, en pequeño: lo que hace el botón, en todos sus tamaños. */
const WindowDrawing = () => (
  <span className="enc-win" aria-hidden="true">
    <i />
    <i />
    <i />
    <u />
  </span>
)

/** El juego del dibujo: un lugar y quien da la misión, de las imágenes que la página ya trajo. */
export interface GameScene {
  place?: string
  who?: string
}

interface Props {
  open: boolean
  label: string
  /** Al acercarse al botón, para bajar ya lo de dentro. */
  onNear: () => void
  onOpen: () => void
}

const shared = ({ open, label, onNear, onOpen }: Props) => ({
  type: 'button' as const,
  'data-open': open ? '' : undefined,
  'aria-label': open ? s.focus : label,
  onPointerEnter: onNear,
  onFocus: onNear,
  onClick: onOpen,
})

/** El botón en una línea: la franja de una checklist, la barra de un Dofus. */
export const SmallOpenButton = (props: Props) => (
  <button {...shared(props)} className="enc-open">
    <WindowDrawing />
    <span className="enc-open__t">{s.open}</span>
  </button>
)

/**
 * El botón «Encima del juego» de la página y, si el navegador bloqueó la ventana, el aviso. Con
 * `scene`, el dibujo enseña el juego con la ventana encima (DESIGN.md, Game overlay: Button).
 */
export function OpenButton({
  blocked,
  scene,
  where,
  ...props
}: Props & {
  blocked: boolean
  scene?: GameScene
  /** Con la ventana abierta, por dónde va. */
  where?: string
}) {
  return (
    <>
      {scene ? (
        <button {...shared(props)} className="enc-scene">
          <span className="enc-scene__game" aria-hidden="true">
            <span className="enc-scene__place">
              {/* eslint-disable-next-line @next/next/no-img-element -- la misma que ya trajo la página */}
              {scene.place && <img src={scene.place} alt="" />}
              {scene.who && (
                // eslint-disable-next-line @next/next/no-img-element -- la misma que ya trajo la página
                <img key={scene.who} className="enc-scene__who" src={scene.who} alt="" />
              )}
            </span>
            <WindowDrawing />
          </span>
          <span className="enc-scene__t">
            <b>{s.open}</b>
            <small>{props.open ? (where ?? s.openNow) : s.lead}</small>
          </span>
        </button>
      ) : (
        <SmallOpenButton {...props} />
      )}
      {blocked && (
        <p role="status" className="enc-blocked">
          {s.blocked}
        </p>
      )}
    </>
  )
}
