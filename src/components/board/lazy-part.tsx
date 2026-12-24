import { useEffect, useState, type ComponentType } from 'react'

/**
 * Una parte que casi nadie abre primero, en su propio trozo: la lista llega antes, y esto baja al ir a
 * ello. Sin red se dice, y se puede reintentar.
 */
export function lazyPart<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  s: { loading: string; failed: string; retry: string },
): ComponentType<Props> {
  /** Ya bajado en esta página: la segunda vez sale al momento. */
  let known: ComponentType<Props> | undefined

  return function LazyPart(props: Props) {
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
        <p>{s.failed}</p>
        <button type="button" className="tb-btn" onClick={() => setFailed(false)}>
          {s.retry}
        </button>
      </div>
    ) : (
      <p className="tb-quiet tb-wait" role="status">
        {s.loading}
      </p>
    )
  }
}
