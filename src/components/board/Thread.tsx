import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'

import { call } from '@/components/game/comments/call'
import { OptionsMenu, type MenuOption } from '@/components/game/OptionsMenu'

import { Composer } from './Composer'
import {
  agoText,
  errorText,
  leftText,
  mergeConversation,
  personText,
  placeText,
  spotsText,
  teamText,
  timeline,
} from './logic'
import { onScreen, useLive } from './news'
import { Face, Slots, TargetArt } from './PostRow'
import type { ReportDialog } from './ReportDialog'
import { boardStrings as s } from './strings'
import type {
  BoardMember,
  BoardPerson,
  PlaceLink,
  PostDetail,
  ThreadMessage,
  WriteAnswer,
} from './types'

// Un anuncio y su conversación (C1; DESIGN.md, Notice board). La conversación solo le llega a su
// gente; a los demás, el anuncio y con qué responder. Se baja al abrir uno (later.tsx).

type Ask =
  | { kind: 'delete'; opener: HTMLElement | null }
  | { kind: 'full'; opener: HTMLElement | null }
  | { kind: 'block' | 'remove'; person: BoardPerson; opener: HTMLElement | null }

/** Lo que falta por escribir y por confirmar, o por qué no hay nada que enseñar. */
type Loaded = { detail: PostDetail; now: number } | 'error' | 'gone'
const detailOf = (loaded: Loaded | null) =>
  loaded && typeof loaded === 'object' ? loaded.detail : null

const PLACES = 3
/** Cuánta de la gente que espera cabe en la tarjeta: el resto está en la conversación. */
const ASKING = 3

/** Los sitios que piden lo mismo, primero en el que se está. */
function Places({
  name,
  places,
  here,
  onFollow,
}: {
  /** Lo que se busca: su guía se llama igual, y repetirlo no diría nada. */
  name: string
  places: PlaceLink[]
  here: string | undefined
  onFollow: () => void
}) {
  const shown = [...places]
    .sort((a, b) => Number(b.href === here) - Number(a.href === here))
    .slice(0, PLACES)
  if (shown.length === 0) return null
  return (
    <p className="tb-th__w">
      {shown.map((place, i) => {
        // En la misma checklist, su isla abre el paso sin salir de la página.
        const [path] = place.href.split('#')
        const text =
          place.name === name && place.kind === 'guide' ? s.thread.guide : placeText(place)
        const pick = place.kind === 'step' && path === location.pathname ? place.step : undefined
        return (
          <span key={place.href}>
            {place.href === here ? (
              text
            ) : (
              <a href={place.href} data-pick={pick} onClick={() => pick && onFollow()}>
                {text}
              </a>
            )}
            {i < shown.length - 1 && <i aria-hidden="true"> ·</i>}
          </span>
        )
      })}
    </p>
  )
}

const Note = ({
  title,
  text,
  children,
}: {
  title?: string
  text: string
  children?: ReactNode
}) => (
  <div className="tb-note" data-tone={title === s.thread.full.title ? 'done' : undefined}>
    <p>
      {title && <b>{title}</b>} {text}
    </p>
    {children}
  </div>
)

export type ThreadProps = {
  id: string
  /** Recién publicado: el servidor ya lo mandó entero. */
  first?: PostDetail
  /** La dirección del sitio abierto. */
  here: string | undefined
  member: BoardMember
  /** Cada vez que se sabe algo nuevo del anuncio. */
  onShown: (detail: PostDetail) => void
  /** Se leyó una conversación que tenía respuestas nuevas. */
  onRead: () => void
  /** Algo cambió: las listas y el botón ya no dicen lo que hay. */
  onChange: () => void
  /** Ya no hay nada que enseñar aquí: vuelve a la lista y lo dice. */
  onLeave: (text: string) => void
  /** Se siguió un enlace a otro paso de la página. */
  onFollow: () => void
  say: (text: string) => void
}

export function Thread(props: ThreadProps) {
  const { id, first, here, member, onShown, onRead, onChange, onLeave, onFollow, say } = props
  const url = `/api/tablero/${id}`
  const [loaded, setLoaded] = useState<Loaded | null>(() =>
    first ? { detail: first, now: Date.now() } : null,
  )
  const [attempt, setAttempt] = useState(0)
  /** Hasta dónde se había leído al llegar: después va la línea de «Nuevo». */
  const [seenAt, setSeenAt] = useState<string | null>(null)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [reporting, setReporting] = useState<{
    Dialog: typeof ReportDialog
    message?: ThreadMessage
    opener: HTMLElement | null
    key: number
  } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [older, setOlder] = useState<'idle' | 'loading' | 'error'>('idle')
  const title = useRef<HTMLHeadingElement>(null)
  const root = useRef<HTMLDivElement>(null)
  // A dónde llevar la vista cuando se pinte lo que acaba de llegar.
  const scroll = useRef<'start' | 'sent' | 'live' | null>('start')
  // Cuántas veces se empezó la conversación de cero: lo pedido antes ya no se junta con ella.
  const cuts = useRef(0)
  // Cuántas veces se enseñó algo: lo que se pidió antes de la última puede no traerlo.
  const shows = useRef(0)
  // El último mensaje que se enseñó.
  const last = useRef<ThreadMessage>(undefined)

  const detail = detailOf(loaded)

  /** Enseña lo que mandó el servidor y, si trae algo sin leer, lo da por leído: `false` si no pudo. */
  const show = (fresh: PostDetail, keep = true) => {
    const { post, conversation } = fresh
    const newest = conversation?.messages.at(-1)
    shows.current += 1
    if (!keep) {
      cuts.current += 1
      last.current = newest
    }
    if (newest && newest.createdAt > (last.current?.createdAt ?? '')) {
      // Llega algo con la conversación delante: si se veía el final, se sigue viendo; si no, se dice.
      if (last.current && !newest.mine && !scroll.current) {
        const end = root.current?.querySelector('.tb-msgs')?.lastElementChild
        if (end && end.getBoundingClientRect().top < innerHeight) scroll.current = 'live'
        else say(s.thread.below)
      }
      last.current = newest
    }
    // Con lo que haya ahora, no con lo que había al pedirlo.
    setLoaded((old) => ({
      detail: {
        post,
        conversation:
          conversation &&
          mergeConversation((keep && detailOf(old)?.conversation) || null, conversation),
      },
      now: Date.now(),
    }))
    onShown(fresh)
    if (!conversation) return
    setSeenAt((before) => before ?? conversation.lastReadAt)
    // Leer que lo sumaron también es leer: si no, se le seguiría avisando.
    const added = conversation.joined.find(({ person }) =>
      member.characters.some(({ id }) => id === person.id),
    )
    const until = [newest?.createdAt ?? '', added?.at ?? ''].sort()[1]!
    if (!(Date.parse(until) > Date.parse(conversation.lastReadAt))) return
    return call(`${url}/visto`, { method: 'POST', body: { until } }).then(({ status }) => {
      if (status === 204 && post.unread) onRead()
      return status === 204
    })
  }

  /** `false` si no se pudo releer. */
  const reload = async (keep = true): Promise<boolean | void> => {
    const turn = shows.current
    const { status, data } = await call<PostDetail>(url)
    // Ya no está a la vista: nadie lo ha leído.
    if (detail && !onScreen(root.current)) return
    if (turn !== shows.current) return reload(keep)
    if (status === 200 && data) return show(data, keep)
    if (status === 404) return setLoaded('gone')
    setLoaded((old) => (detailOf(old) ? old : 'error'))
    return false
  }
  useLive('conversation', (changed) => {
    if ((!changed || changed.has(id)) && (!detail || onScreen(root.current))) return reload()
  })

  /** Lo que contestó una escritura; si no se pudo releer o le falta lo último que llegó, se pide. */
  const settle = async ({ post, conversation = null }: WriteAnswer) => {
    if (
      typeof post === 'object' &&
      (!last.current || conversation?.messages.some((message) => message.id === last.current?.id))
    )
      void show({ post, conversation })
    else await reload()
  }

  const start = useEffectEvent(() => {
    if (!detail) void reload()
  })
  // Sincroniza con la red: pide el anuncio al abrirlo, si no llegó ya, y en cada intento.
  useEffect(() => {
    start()
  }, [attempt])

  // Sincroniza el desplazamiento con lo recién pintado: al llegar, lo nuevo o lo último a la vista;
  // al escribir, lo que se acaba de enviar.
  useEffect(() => {
    if (!detail || !scroll.current) return
    const smooth =
      scroll.current !== 'start' && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const messages = root.current?.querySelectorAll('.tb-msg, .tb-line, .tb-pend')
    const news = scroll.current !== 'live' && root.current?.querySelector('.tb-new')
    // Con gente esperando se empieza por la tarjeta, que lo dice, salvo que lo nuevo siga a algo leído.
    const top =
      scroll.current === 'start' &&
      detail.post.waiting.length > 0 &&
      !(news && news.previousElementSibling)
    const target = top ? null : news || messages?.[messages.length - 1]
    const y = scrollY
    target?.scrollIntoView({
      block: news ? 'start' : 'nearest',
      behavior: smooth ? 'smooth' : 'instant',
    })
    // Con la lista al lado, lo que se desliza es la conversación: la página no se mueve sola.
    if (scroll.current === 'start' && matchMedia('(min-width: 64rem)').matches)
      scrollTo({ top: y, behavior: 'instant' })
    scroll.current = null
  }, [detail])

  // Lleva el foco a la pregunta, entera a la vista.
  useEffect(() => {
    if (!ask) return
    const box = root.current?.querySelector('.tb-ask')
    box?.scrollIntoView({ block: 'nearest' })
    box?.querySelector('button')?.focus({ preventScroll: true })
  }, [ask])

  if (loaded === null) {
    return (
      <p className="tb-quiet tb-wait" role="status">
        {s.thread.loading}
      </p>
    )
  }
  if (!detail) {
    const failed = loaded === 'error'
    return (
      <div className="tb-empty" role="alert">
        <p>
          <b>{failed ? s.thread.failed : s.thread.gone}</b>
        </p>
        <button
          type="button"
          className="tb-btn"
          onClick={() => {
            if (!failed) return onLeave('')
            setLoaded(null)
            setAttempt(attempt + 1)
          }}
        >
          {failed ? s.retry : s.back}
        </button>
      </div>
    )
  }

  const { post, conversation } = detail
  const { now } = loaded as { now: number }
  const { author, target } = post
  const mine = new Set(member.characters.map((one) => one.id))
  if (post.mine) mine.add(author.id)
  const going = new Set(post.joined.map((person) => person.id))
  const open = post.state === 'open'
  const removed = conversation?.removed ?? false
  const canWrite =
    post.state !== 'expired' &&
    (conversation
      ? !(post.state === 'full' && removed) && !(post.mine && conversation.messages.length === 0)
      : open)

  /** Una escritura del menú o de un botón; `done` es lo que se dice si salió. */
  const write = async (
    run: () => ReturnType<typeof call<WriteAnswer>>,
    done: (answer: WriteAnswer | null) => string | void | Promise<string | void>,
  ) => {
    if (busy) return
    setBusy(true)
    setError('')
    const { status, data } = await run()
    setAsk(null)
    if (status >= 200 && status < 300) {
      onChange()
      const text = await done(data)
      if (text) say(text)
    } else {
      setError(errorText('change', status, data?.error))
      // Las cosas ya no están como se ven.
      if (status === 403 || status === 404 || status === 409) await reload()
    }
    setBusy(false)
    title.current?.focus({ preventScroll: true })
  }
  const change = (action: string, text: string, person?: BoardPerson) =>
    write(
      () => call<WriteAnswer>(url, { method: 'PATCH', body: { action, personId: person?.id } }),
      async (answer) => {
        if (answer) await settle(answer)
        const full = typeof answer?.post === 'object' && answer.post.state === 'full'
        return action === 'join' && full ? s.done.full : text
      },
    )
  const confirmed = (to: Ask) => {
    if (to.kind === 'full') return change('full', s.done.full)
    if (to.kind === 'remove') return change('remove', s.done.remove(to.person.name), to.person)
    if (to.kind === 'delete') {
      return write(
        async () => {
          const answer = await call<WriteAnswer>(url, { method: 'DELETE' })
          // Ya no estaba: es lo que se quería.
          return answer.status === 404 ? { status: 204, data: null } : answer
        },
        () => onLeave(s.done.delete),
      )
    }
    const { person } = to
    return write(
      () => call<WriteAnswer>(`/api/tablero/bloqueos/${person.id}`, { method: 'PUT' }),
      async () => {
        if (person.id === author.id) return onLeave(s.done.block(person.name))
        // Sin mezclar con lo de antes: sus mensajes ya no se ven.
        await reload(false)
        return s.done.block(person.name)
      },
    )
  }

  // Reportar es raro: su diálogo se baja al usarlo.
  const openReport = async (message: ThreadMessage | undefined, opener: HTMLElement | null) => {
    setError('')
    try {
      const { ReportDialog: Dialog } = await import('./ReportDialog')
      setReporting((before) => ({ Dialog, message, opener, key: (before?.key ?? 0) + 1 }))
    } catch {
      setError(s.report.unopened)
    }
  }
  const pick = (option: string, opener: HTMLElement | null, message?: ThreadMessage) => {
    const [kind, personId] = option.split(':')
    if (kind === 'renew') return void change('renew', s.done.renew)
    if (kind === 'report') {
      return void openReport(message, opener)
    }
    if (kind === 'delete') return setAsk({ kind, opener })
    const person = message?.author ?? post.joined.find((one) => one.id === personId) ?? author
    if (kind === 'block' || kind === 'remove') setAsk({ kind, person, opener })
  }
  const forget = ({ opener }: Ask) => {
    setAsk(null)
    opener?.focus()
  }
  const report = (reported: boolean, label: string): MenuOption => ({
    id: 'report',
    label: reported ? s.menu.reported : label,
    disabled: reported,
  })
  const block = (person: BoardPerson): MenuOption => ({
    id: 'block',
    label: s.menu.block(person.name),
    danger: true,
  })
  const remove = (person: BoardPerson): MenuOption[] =>
    post.mine && post.state !== 'expired' && going.has(person.id)
      ? [{ id: `remove:${person.id}`, label: s.menu.remove(person.name) }]
      : []
  const options: MenuOption[] = post.mine
    ? [
        ...(member.premium && post.state !== 'expired'
          ? [{ id: 'renew', label: s.menu.renew }]
          : []),
        ...post.joined.flatMap(remove),
        { id: 'delete', label: s.menu.delete, danger: true },
      ]
    : [report(post.reported, s.menu.reportPost), block(author)]

  const showOlder = async () => {
    if (!conversation?.before || older === 'loading') return
    setOlder('loading')
    const from = conversation.before
    const cut = cuts.current
    const query = new URLSearchParams({ before: from })
    const { status, data } = await call<PostDetail>(`${url}?${query}`)
    if (cut !== cuts.current) return setOlder('idle')
    if (status !== 200 || !data?.conversation) return setOlder('error')
    setOlder('idle')
    const { messages, before } = data.conversation
    // Van encima de lo que haya ahora: entretanto pudo llegar un mensaje o cambiar el anuncio.
    setLoaded((old) => {
      if (!old || typeof old !== 'object') return old
      const { conversation: current } = old.detail
      if (!current || current.before !== from) return old
      const joined = { ...current, messages: [...messages, ...current.messages], before }
      return { ...old, detail: { ...old.detail, conversation: joined } }
    })
  }

  const add = (person: BoardPerson, tone: 'primary' | 'line') => (
    <button
      type="button"
      className="tb-btn"
      data-tone={tone}
      aria-disabled={busy}
      onClick={() => void change('join', s.done.join(person.name), person)}
    >
      {s.thread.join(person.name)}
    </button>
  )

  return (
    <div className="tb-th" ref={root}>
      <div className="tb-th__h">
        <TargetArt target={target} size="lg" />
        <div>
          <p className="tb-micro">
            {[s.kinds[target.kind], target.level && s.level(target.level)]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <h3 className="tb-th__t" ref={title} tabIndex={-1}>
            {target.name}
          </h3>
          <Places name={target.name} places={target.places} here={here} onFollow={onFollow} />
        </div>
        <OptionsMenu
          prefix="tb"
          id={post.id}
          label={s.menu.label(post.mine ? s.menu.mine : author.name)}
          options={options}
          onPick={pick}
        />
      </div>

      <div className="tb-th__ad">
        <div className="tb-by">
          <Face person={author} size="md" />
          <p>
            <b>{post.mine ? s.thread.youWith(author.name) : author.name}</b>
            <span>{[personText(author), post.server].filter(Boolean).join(' · ')}</span>
          </p>
        </div>
        <p className="tb-th__d">{post.body}</p>
        <div className="tb-group">
          <Slots post={post} />
          <p>
            <b data-off={open ? undefined : ''}>{spotsText(post)}</b>
            <span>{[teamText(post, mine), leftText(post, now)].filter(Boolean).join(' · ')}</span>
          </p>
          {post.mine && open && (
            <button
              type="button"
              className="tb-btn"
              onClick={(event) => setAsk({ kind: 'full', opener: event.currentTarget })}
            >
              {s.thread.complete}
            </button>
          )}
        </div>
        {post.waiting.length > 0 && (
          <ul className="tb-asks" aria-label={s.thread.waiting.label}>
            {post.waiting.slice(0, ASKING).map((person) => (
              <li key={person.id}>
                <Face person={person} size="sm" />
                <p>
                  <b>{s.thread.waiting[person.asked ? 'asked' : 'wrote'](person.name)}</b>
                  <span>{personText(person)}</span>
                </p>
                {add(person, 'primary')}
              </li>
            ))}
            {post.waiting.length > ASKING && <li className="tb-quiet">{s.thread.waiting.more}</li>}
          </ul>
        )}
      </div>

      {error && (
        <p className="tb-err" role="alert">
          {error}
        </p>
      )}
      {ask && (
        <div
          className="tb-ask"
          role="group"
          aria-label={s.ask.label}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            // Cancela la pregunta, no cierra el panel.
            event.preventDefault()
            event.stopPropagation()
            forget(ask)
          }}
        >
          <p>
            {ask.kind === 'block'
              ? s.ask.block(ask.person.name)
              : ask.kind === 'remove'
                ? s.ask.remove(ask.person.name, post.state === 'full')
                : s.ask[ask.kind][0]}
          </p>
          <div className="tb-acts">
            <button type="button" className="tb-btn" data-tone="ghost" onClick={() => forget(ask)}>
              {s.cancel}
            </button>
            <button
              type="button"
              className="tb-btn"
              data-tone={ask.kind === 'full' ? 'primary' : 'danger'}
              aria-disabled={busy}
              onClick={() => void confirmed(ask)}
            >
              {ask.kind === 'block'
                ? s.ask.blockYes
                : ask.kind === 'remove'
                  ? s.ask.removeYes
                  : s.ask[ask.kind][1]}
            </button>
          </div>
        </div>
      )}
      {removed ? (
        <Note text={post.state === 'full' ? s.thread.removed.full : s.thread.removed.open} />
      ) : post.state === 'full' ? (
        <Note
          title={s.thread.full.title}
          text={
            !post.mine || post.missing === 0
              ? s.thread.full.text
              : conversation?.left.length
                ? s.thread.full.spot
                : s.thread.full.mine
          }
        >
          {post.mine && (
            <button
              type="button"
              className="tb-btn"
              aria-disabled={busy}
              onClick={() => void change('reopen', s.done.reopen)}
            >
              {s.thread.reopen}
            </button>
          )}
        </Note>
      ) : null}
      {post.state === 'expired' && (
        <Note
          title={s.thread.expired.title}
          text={post.mine ? s.thread.expired.mine : s.thread.expired.text}
        >
          {post.mine && member.premium && (
            <button
              type="button"
              className="tb-btn"
              data-tone="primary"
              aria-disabled={busy}
              onClick={() => void change('renew', s.done.renew)}
            >
              {s.thread.again}
            </button>
          )}
        </Note>
      )}

      {conversation?.before && (
        <div className="tb-more-posts">
          {older === 'error' && (
            <p className="tb-err" role="alert">
              {s.thread.failed}
            </p>
          )}
          <button
            type="button"
            className="tb-btn"
            aria-disabled={older === 'loading'}
            onClick={() => void showOlder()}
          >
            {older === 'loading' ? s.loadingMore : s.thread.before}
          </button>
        </div>
      )}
      {conversation && conversation.messages.length > 0 && (
        <ol
          className="tb-msgs"
          aria-label={s.thread.label}
          aria-live="polite"
          aria-relevant="additions"
        >
          {timeline(conversation, post, mine, seenAt ?? conversation.lastReadAt).map((item) => {
            if (item.kind === 'new') {
              return (
                <li key={item.key} className="tb-new">
                  <span>{s.thread.news}</span>
                </li>
              )
            }
            if (item.kind === 'line') {
              return (
                <li key={item.key} className="tb-line">
                  {item.text}
                </li>
              )
            }
            const { message, last } = item
            const { author: who } = message
            const addable = post.mine && open && last && !message.mine && !going.has(who.id)
            return (
              <li key={item.key} className="tb-msg" data-me={message.mine ? '' : undefined}>
                {!message.mine && <Face person={who} size="sm" />}
                <div className="tb-msg__x">
                  <p className="tb-msg__w">
                    <b>{message.mine ? s.thread.you : who.name}</b>
                    <span>
                      {!message.mine && [who.breed, who.level].filter(Boolean).join(' ') + ' · '}
                      <time dateTime={message.createdAt}>{agoText(message.createdAt, now)}</time>
                    </span>
                  </p>
                  <p className="tb-msg__b">{message.body}</p>
                  {addable && add(who, 'line')}
                  {message.reported && <p className="tb-msg__r">{s.menu.reported}</p>}
                </div>
                {!message.mine && (
                  <OptionsMenu
                    prefix="tb"
                    id={message.id}
                    label={s.menu.label(who.name)}
                    options={[report(message.reported, s.menu.report), ...remove(who), block(who)]}
                    onPick={(option, opener) => pick(option, opener, message)}
                  />
                )}
              </li>
            )
          })}
        </ol>
      )}
      {(conversation ? post.mine && conversation.messages.length === 0 && open : open) && (
        <p className="tb-quiet">
          {post.mine
            ? s.thread.quiet.mine
            : post.replied
              ? s.thread.quiet.replied(author.name)
              : s.thread.quiet.nobody(author.name)}
        </p>
      )}

      {conversation &&
        !post.mine &&
        open &&
        !removed &&
        !post.joined.some(({ id }) => mine.has(id)) && (
          <p className="tb-quiet tb-pend">
            {s.thread.pending[conversation.asked ? 'asked' : 'wrote'](author.name)}
          </p>
        )}

      {canWrite && (
        <Composer
          detail={detail}
          member={member}
          onSent={(answer, replied, asked) => {
            scroll.current = 'sent'
            // Lo que ya estaba a la vista deja de ser nuevo.
            const last = conversation?.messages.at(-1)
            if (last) setSeenAt(last.createdAt)
            onChange()
            void settle(answer)
            if (replied) say(s.done.reply(author.name))
            // El botón que tenía el foco ya no está.
            if (asked) title.current?.focus({ preventScroll: true })
          }}
          onRefused={() => void reload()}
        />
      )}
      {/* Cerrado sigue en el DOM, para verlo salir; el siguiente es otro. */}
      {reporting && (
        <reporting.Dialog
          key={reporting.key}
          post={post}
          message={reporting.message}
          onClose={() => reporting.opener?.focus()}
          onSend={async (reason) => {
            const { status, data } = await call(`${url}/reporte`, {
              method: 'POST',
              body: { reason, messageId: reporting.message?.id },
            })
            if (status !== 204) return errorText('report', status, data?.error)
            say(s.report.thanks)
            void reload()
          }}
        />
      )}
    </div>
  )
}
