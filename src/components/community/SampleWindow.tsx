import type { ReactNode } from 'react'

import { Face } from '@/components/board/Face'
import { boardStrings } from '@/components/board/strings'

import type { SampleMessage } from './sample-data'
import { sampleScript } from './sample-script'
import { communityStrings as s } from './strings'

/** La ventana de un ejemplo: la etiqueta, la lista y, al lado, lo que se abre de ella. */
export function SampleWindow({
  label,
  note,
  list,
  children,
}: {
  label: string
  note: string
  list: ReactNode
  children: ReactNode
}) {
  return (
    <section className="tb-win cm-win" aria-label={label}>
      <h2 className="sr-only">{label}</h2>
      <p className="cm-tag">
        <b className="sample-tag">{s.sample}</b> {note}
      </p>
      <div className="tb-panes">
        <div className="tb-panes__l">{list}</div>
        <div className="tb-panes__r">{children}</div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: sampleScript }} />
    </section>
  )
}

/** Lo que abre una fila. Se ve el de la primera; los demás esperan a que se toque la suya. */
export const SampleDetail = ({
  id,
  first,
  children,
}: {
  id: string
  first: boolean
  children: ReactNode
}) => (
  <div className="tb-swap" data-sample={id} hidden={!first}>
    <div className="tb-th">{children}</div>
  </div>
)

export const SampleTalk = ({ messages }: { messages: SampleMessage[] }) => (
  <ol className="tb-msgs" aria-label={boardStrings.thread.label}>
    {messages.map(({ who, ago, text }) => (
      <li key={text} className="tb-msg">
        <Face person={who} size="sm" />
        <div className="tb-msg__x">
          <p className="tb-msg__w">
            <b>{who.name}</b> <span>{ago}</span>
          </p>
          <p className="tb-msg__b">{text}</p>
        </div>
      </li>
    ))}
  </ol>
)
