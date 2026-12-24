import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'

import { SEARCH } from '@/components/board/icons'
import { SearchBox } from '@/components/board/SearchBox'
import { setSoulCount, soulCount } from '@/lib/checklists/progress/souls'
import { dots } from '@/lib/text/dots'

import { changeProgress } from './counts'
import type { TradeEnv } from './env'
import { errorText } from './logic'
import { Failed, Loading, SoulArt, Stepper } from './parts'
import { PremiumGate } from './PremiumGate'
import { publishList } from './publish'
import { findSouls } from './souls'
import { tradeStrings as s } from './strings'
import type { OwnList, Soul } from './types'
import { saveList, useList } from './use-list'

// «Mis almas»: las repetidas que se ofrecen, cuántas de cada una, y lo que se busca. Cuántas se tienen
// lo dice el progreso de este navegador; las que se guardan y las prometidas, el servidor.

/** Lo que se espera a que se deje de pulsar «−» o «+» antes de guardarlo. */
const PAUSE_MS = 600
const FOUND = 5

/** Cuántas se guarda de cada alma, con lo que se acaba de pulsar delante de lo que dijo el servidor. */
function useHolds(
  env: TradeEnv,
  list: OwnList,
  setList: (list: OwnList) => void,
  reload: () => void,
) {
  const [chosen, setChosen] = useState<Record<number, number>>({})
  /** Lo pulsado que aún no salió; sin `timer`, ya le toca. */
  const waiting = useRef(new Map<number, { quantity: number; timer?: number }>())
  const sending = useRef(false)

  /** De una en una: dos a la vez podrían llegar cambiadas y dejar guardada la cantidad vieja. */
  const send = async () => {
    if (sending.current) return
    sending.current = true
    for (;;) {
      const next = [...waiting.current].find(([, { timer }]) => !timer)
      if (!next) break
      const [monsterId, { quantity }] = next
      waiting.current.delete(monsterId)
      const { status, data } = await saveList(list.profileId, { hold: { monsterId, quantity } })
      // Se volvió a pulsar mientras contestaba: manda lo último.
      if (waiting.current.has(monsterId)) continue
      setChosen(({ [monsterId]: _sent, ...rest }) => rest)
      if (status === 200 && data) {
        setList(data)
        env.changed()
      } else {
        env.say(errorText(status, data?.error))
        reload()
      }
    }
    sending.current = false
  }
  const sendAll = useEffectEvent(() => {
    for (const [monsterId, { quantity, timer }] of waiting.current) {
      clearTimeout(timer)
      waiting.current.set(monsterId, { quantity })
    }
    void send()
  })
  // Al cerrar con algo recién pulsado, se guarda ya: el temporizador del navegador no llegaría.
  useEffect(() => () => sendAll(), [])

  const heldOf = (id: number) =>
    chosen[id] ?? list.souls.find(({ monsterId }) => monsterId === id)?.held ?? 0
  const hold = (id: number, quantity: number) => {
    clearTimeout(waiting.current.get(id)?.timer)
    setChosen((before) => ({ ...before, [id]: quantity }))
    const timer = window.setTimeout(() => {
      waiting.current.set(id, { quantity })
      void send()
    }, PAUSE_MS)
    waiting.current.set(id, { quantity, timer })
  }
  return { heldOf, hold }
}

/** Apunta otra repetida sin volver a la lista del Ocre. */
function OneMore({ env, listed }: { env: TradeEnv; listed: boolean }) {
  const id = useId()
  const [text, setText] = useState('')
  const { souls, progress, say } = env
  const found = text.length > 1 ? findSouls(souls.list, text).slice(0, FOUND) : null
  const add = ({ id: soul }: Soul) => {
    let count = 0
    const saved = changeProgress((current, now) => {
      const next = setSoulCount(current, soul, soulCount(current, soul) + 1, now)
      count = soulCount(next, soul)
      return next
    })
    if (!saved) return say(s.souls.unsaved)
    say(
      count === 1
        ? s.souls.done.marked
        : listed
          ? s.souls.done.nowOffered(count)
          : s.souls.done.now(count),
    )
  }
  return (
    <div className="it-add">
      <label className="sr-only" htmlFor={id}>
        {s.souls.find}
      </label>
      <SearchBox id={id} icon={SEARCH} placeholder={s.souls.find} onSearch={setText} />
      {found?.length === 0 && <p className="tb-quiet">{s.souls.noName}</p>}
      {found && found.length > 0 && (
        <ul className="it-rows" role="list">
          {found.map((soul) => {
            const count = soulCount(progress, soul.id)
            return (
              <li key={soul.id} className="it-row">
                <SoulArt soul={soul} />
                <p>
                  <b>{soul.name}</b>
                  <span>{count > 0 ? s.souls.have(count) : s.souls.miss}</span>
                </p>
                <button
                  type="button"
                  className="tb-btn"
                  aria-label={s.souls.oneMoreOf(soul.name)}
                  onClick={() => add(soul)}
                >
                  {s.souls.oneMore}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function Offered({
  env,
  list,
  setList,
  reload,
}: {
  env: TradeEnv
  list: OwnList
  setList: (list: OwnList) => void
  reload: () => void
}) {
  const { character, progress, souls } = env
  const [busy, setBusy] = useState(false)
  const { heldOf, hold } = useHolds(env, list, setList, reload)
  const spare = souls.list
    .filter(({ id }) => soulCount(progress, id) > 1)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const promisedOf = (id: number) =>
    list.souls.find(({ monsterId }) => monsterId === id)?.promised ?? 0

  const publish = async (listed: boolean) => {
    if (busy) return
    setBusy(true)
    const saved = await publishList(env, listed)
    if (saved) setList(saved)
    setBusy(false)
  }

  return (
    <section className="it-sec">
      <h3 className="it-h">{s.souls.offer}</h3>
      <label className="it-switch">
        <input
          type="checkbox"
          className="checkbox"
          role="switch"
          checked={list.listed}
          aria-disabled={busy}
          onChange={(event) => void publish(event.target.checked)}
        />
        <span>
          <b>{s.souls.listed}</b>
          <small>{list.listed ? s.souls.on(character.server ?? '') : s.souls.off}</small>
        </span>
      </label>
      <OneMore env={env} listed={list.listed} />
      {spare.length === 0 ? (
        <p className="tb-quiet">{s.souls.none}</p>
      ) : (
        <>
          <ul className="it-rows" data-off={list.listed ? undefined : ''} role="list">
            {spare.map((soul) => {
              const count = soulCount(progress, soul.id)
              const extra = count - 1
              const promised = Math.min(extra, promisedOf(soul.id))
              const offered = Math.max(promised, extra - heldOf(soul.id))
              return (
                <li key={soul.id} className="it-row">
                  <SoulArt soul={soul} />
                  <p>
                    <b>{soul.name}</b>
                    <span>
                      {dots([
                        s.souls.have(count),
                        promised > 0 ? s.souls.promised(promised) : offered === 0 && s.souls.kept,
                      ])}
                    </span>
                  </p>
                  <Stepper
                    label={s.souls.howMany(soul.name)}
                    less={s.souls.less}
                    more={s.souls.more}
                    value={offered}
                    min={promised}
                    max={extra}
                    onChange={(value) => hold(soul.id, extra - value)}
                  />
                </li>
              )
            })}
          </ul>
          <p className="tb-quiet">{s.souls.always}</p>
        </>
      )}
    </section>
  )
}

/** `onList`: cierra el panel, que ya está sobre la lista de almas; en la página, un enlace a ella. */
export function MySouls({ env, onList }: { env: TradeEnv; onList?: () => void }) {
  const { premium, character, version, listHref, go } = env
  const [list, setList, reload] = useList(premium ? character.id : '', version)
  return (
    <div className="it-mine">
      {!premium ? (
        <section className="it-sec">
          <h3 className="it-h">{s.souls.offer}</h3>
          <PremiumGate {...s.souls.gate}>
            <button type="button" className="tb-btn" onClick={() => go({ tab: 'people' })}>
              {s.mine.people}
            </button>
          </PremiumGate>
        </section>
      ) : list === null ? (
        <Loading>{s.loading}</Loading>
      ) : list === 'error' ? (
        <Failed onRetry={reload} />
      ) : (
        <Offered key={list.profileId} env={env} list={list} setList={setList} reload={reload} />
      )}
      <section className="it-sec">
        <h3 className="it-h">{s.souls.want}</h3>
        <p className="tb-quiet">{s.souls.wantText}</p>
        <div>
          {onList ? (
            <button type="button" className="tb-btn" onClick={onList}>
              {s.souls.seeList}
            </button>
          ) : (
            listHref && (
              // Navegación completa: next/link no está en el trozo del panel.
              <a className="tb-btn" href={listHref}>
                {s.souls.toList}
              </a>
            )
          )}
        </div>
      </section>
    </div>
  )
}
