import { useState } from 'react'

import { isServer } from '@/lib/members/servers'

import type { TradeEnv } from './env'
import { OfferForm, Trade } from './later'
import { MySouls } from './MySouls'
import { MyTradesList } from './MyTradesList'
import { People, PeopleSearch } from './People'
import { ServerForm } from './ServerForm'
import { tradeStrings as s } from './strings'
import type { Tab, View } from './trades-url'

import '@/components/board/board-button.css'
import '@/components/board/board.css'
import './trades.css'

// Lo que comparten el panel y la página de los intercambios: las pestañas, sus listas y lo que se abre
// de ellas.

export const TABS: readonly Tab[] = ['people', 'mine', 'souls']

export const Tabs = ({
  tab,
  due,
  onTab,
}: {
  tab: Tab
  /** Hay algo sin leer o por contestar. */
  due: boolean
  onTab: (tab: Tab) => void
}) => (
  <div className="tb-seg" role="group" aria-label={s.tabs.label}>
    {TABS.map((one) => (
      <button
        key={one}
        type="button"
        className="tb-seg__b"
        aria-pressed={tab === one}
        onClick={() => onTab(one)}
      >
        {s.tabs[one]}
        {one === 'mine' && due && <i className="tb-dot" role="img" aria-label={s.tabs.news} />}
      </button>
    ))}
  </div>
)

/** Si el personaje activo ya puede cambiar almas: con clase y en un servidor que existe. */
export const isReady = ({ character }: Pick<TradeEnv, 'character'>): boolean =>
  character.head !== null && isServer(character.server)

/** Lo que se busca entre la gente; vaciarlo pone otro buscador (`times`). */
export type Search = { text: string; times: number }
export function useSearch(go: (view: Partial<View>) => void) {
  const [search, setSearch] = useState<Search>({ text: '', times: 0 })
  return {
    search,
    onSearch: (text: string) => setSearch((old) => ({ ...old, text })),
    onClear: () => {
      setSearch((old) => ({ text: '', times: old.times + 1 }))
      go({ soul: 0 })
    },
  }
}
export type Searching = ReturnType<typeof useSearch>

export const Finder = ({ env, search, onSearch }: { env: TradeEnv } & Searching) =>
  env.view.tab === 'people' &&
  isReady(env) && (
    <PeopleSearch key={search.times} env={env} text={search.text} onSearch={onSearch} />
  )

/** La lista de la pestaña abierta, o lo que le falta al personaje para tenerla. */
export function TabList({
  env,
  search,
  onClear,
  onList,
}: { env: TradeEnv; onList?: () => void } & Searching) {
  const { view, character } = env
  if (view.tab === 'mine') return <MyTradesList env={env} />
  if (character.head === null) return <NoClass />
  if (!isReady(env)) return <ServerForm key={character.id} env={env} />
  if (view.tab === 'souls') return <MySouls env={env} onList={onList} />
  return <People env={env} text={search.text} onClear={onClear} />
}

/** Un enlace normal: /cuenta no lleva anuncios. */
export const NoClass = () => (
  <div className="empty empty--act tb-empty">
    <p>{s.noCharacter.text}</p>
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
    <a className="tb-btn" data-tone="primary" href="/cuenta/personaje">
      {s.noCharacter.link}
    </a>
  </div>
)

/** Lo que se dice arriba de lo que hay abierto. */
export const openTitle = ({ trade, counter }: View): string =>
  counter ? s.open.counter : trade ? s.open.trade : s.open.form

/** Un cambio, o la oferta que se arma. */
export const Detail = ({ env, onCancel }: { env: TradeEnv; onCancel?: () => void }) =>
  env.view.trade && !env.view.counter ? (
    <Trade env={env} />
  ) : (
    <OfferForm env={env} onCancel={onCancel} />
  )
