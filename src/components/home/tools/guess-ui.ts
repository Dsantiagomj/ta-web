// «Adivina el monstruo» en pequeño: el dibujo sale a cuadros y se va aclarando.
import type { Script } from './tools-ui'

/** Los cuadros por lado de cada paso. */
const BLOCKS = [5, 7, 9, 12, 16, 22, 32]

export function guessScript(scene: HTMLElement): Script {
  const box = scene.querySelector<HTMLElement>('.scene-guess')!
  const art = scene.querySelector<HTMLImageElement>('.scene-guess__art img')!
  const canvas = scene.querySelector('canvas')!
  const draw = (blocks: number) => {
    const context = canvas.getContext('2d')
    const small = document.createElement('canvas')
    small.width = small.height = blocks
    const reduced = small.getContext('2d')
    if (!context || !reduced || !art.naturalWidth) return
    const scale = blocks / Math.max(art.naturalWidth, art.naturalHeight)
    const [width, height] = [art.naturalWidth * scale, art.naturalHeight * scale]
    reduced.imageSmoothingQuality = 'high'
    reduced.drawImage(art, (blocks - width) / 2, (blocks - height) / 2, width, height)
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.imageSmoothingEnabled = false
    context.drawImage(small, 0, 0, canvas.width, canvas.height)
  }
  const rest = () => box.toggleAttribute('data-end', true)
  return {
    rest,
    play(later) {
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
      box.removeAttribute('data-end')
      art.loading = 'eager'
      later(0, () => {
        art.decode().then(
          () => {
            draw(BLOCKS[0])
            BLOCKS.slice(1).forEach((blocks, i) => later(500 * (i + 1), () => draw(blocks)))
          },
          () => {},
        )
      })
      later(3900, rest)
    },
  }
}
