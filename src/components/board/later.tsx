import { useEffect, useState, type ComponentType } from 'react'

import { boardStrings as s } from './strings'

// Lo que casi nadie abre primero va en su propio trozo: la lista llega antes, y publicar o una
// conversación bajan al ir a ellas. Sin red se dice, y se puede reintentar.

function later<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  loading: string,
): ComponentType<Props> {
  /** Ya bajado en esta página: la segunda vez sale al momento. */
  let known: ComponentType<Props> | undefined

  return function Later(props: Props) {
    const [Part, setPart] = useState(() => known)
    const [failed, setFailed] = useState(false)
    // Sincroniza con la red: baja el trozo si es la primera vez, y otra si se reintenta.
    useEffect(() => {
      if (Part || failed) return
      let alive = true
      load().then(
        (part) => {
          known = part
          if (alive) setPart(() => part)
        },
        () => alive && setFailed(true),
      )
      return () => {
        alive = false
      }
    }, [Part, failed])
    if (Part) return <Part {...props} />
    return failed ? (
      <div className="empty empty--act tb-empty" role="alert">
        <p>{s.report.unopened}</p>
        <button type="button" className="tb-btn" onClick={() => setFailed(false)}>
          {s.retry}
        </button>
      </div>
    ) : (
      <p className="tb-quiet tb-wait" role="status">
        {loading}
      </p>
    )
  }
}

export const PostForm = later(
  () => import('./PostForm').then((module) => module.PostForm),
  s.form.loading,
)
export const Thread = later(
  () => import('./Thread').then((module) => module.Thread),
  s.thread.loading,
)
