// La ventana de muestra de «Encima del juego»: avanza, marca la misión y copia las coordenadas.
import { wake } from '../scene-ui'
import { isStill } from '../tabs-ui'
import type { Script } from './tools-ui'

export function overlayScript(
  scene: HTMLElement,
  signal: AbortSignal,
  touched: () => void,
): Script {
  const win = scene.querySelector<HTMLElement>('.scene-win')!
  const steps = [...win.querySelectorAll<HTMLElement>('.scene-win__steps p')]
  const shots = [...scene.querySelectorAll('.scene-game__shot')]
  const you = scene.querySelector('.scene-game__you img')
  const back = win.querySelector<HTMLButtonElement>('.scene-win__back')!
  const next = win.querySelector<HTMLButtonElement>('.scene-win__next')!
  const count = win.querySelector('.scene-win__where span')!
  const toast = win.querySelector<HTMLElement>('.scene-toast')!
  const last = steps.length - 1
  let at = 0
  let done = false

  const show = (to: number) => {
    const before = at
    at = Math.max(0, Math.min(last, to))
    steps.forEach((step, i) => (step.hidden = i !== at))
    steps[at].dataset.dir = at < before ? 'back' : 'next'
    shots.forEach((shot, i) => {
      if (i === at || i === at + 1) shot.querySelectorAll('img').forEach(wake)
      shot.toggleAttribute('data-on', i === at)
    })
    if (at !== before && !isStill())
      you?.animate(
        [
          { transform: 'translateX(-2.5rem)', opacity: 0 },
          { transform: 'translate(-1rem, -1rem)', opacity: 1 },
          { transform: 'none' },
        ],
        { duration: 520, easing: 'ease-out' },
      )
    count.textContent = String(at + 1)
    win.style.setProperty('--p', String((at + 1) / steps.length))
    back.disabled = at === 0
    const { next: go = '', finish = '', undo = '' } = win.dataset
    next.querySelector('span')!.textContent = at < last ? go : done ? undo : finish
    win.toggleAttribute('data-end', at === last)
  }

  let hide: ReturnType<typeof setTimeout> | undefined
  const say = (text: string) => {
    toast.textContent = text
    toast.dataset.on = ''
    clearTimeout(hide)
    hide = setTimeout(() => delete toast.dataset.on, 1600)
  }
  signal.addEventListener('abort', () => clearTimeout(hide))

  win.addEventListener(
    'click',
    (event) => {
      const button = (event.target as Element).closest('button')
      if (!button) return
      touched()
      const { travel } = button.dataset
      if (travel) {
        // Sin permiso para copiar, el aviso no sale: no miente.
        navigator.clipboard?.writeText(travel).then(
          () => say(`${win.dataset.copied} ${travel}`),
          () => {},
        )
      } else if (button === back) show(at - 1)
      else if (at < last) show(at + 1)
      else {
        done = !done
        say((done ? win.dataset.done : win.dataset.undone) ?? '')
        show(at)
      }
    },
    { signal },
  )

  const press = (to: number, from: number, later: Parameters<Script['play']>[0]) => {
    later(from, () => next.toggleAttribute('data-press', true))
    later(from + 150, () => {
      next.removeAttribute('data-press')
      show(to)
    })
  }
  const rest = () => {
    done = false
    next.removeAttribute('data-press')
    show(0)
  }
  return {
    rest,
    play(later) {
      rest()
      press(1, 1500, later)
      press(2, 3300, later)
    },
  }
}
