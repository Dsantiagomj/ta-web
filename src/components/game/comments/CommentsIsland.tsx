'use client'

// La isla de comentarios de una guía de misión (DESIGN.md, Quest comments). La guía sigue
// siendo ISR; esto lo carga PageEnhancements con `import()` cuando el lector se acerca a la
// sección y lo pinta con un portal. React y fetch, sin librerías ni react-dom/client: las guías
// viven cerca del presupuesto de 155 KB de JavaScript. De src/components/ui/ solo entran el
// diálogo y el aviso, que son uno para toda la web.
import { useId, useRef, useState } from 'react'

import { Dialog } from '@/components/ui/Dialog'
import { showToast } from '@/components/ui/toast'
import { welcomeHref } from '@/lib/members/client/character'
import { entrarHref } from '@/lib/members/client/next-path'

import { CommentItem } from './CommentItem'
import { Composer } from './Composer'
import { ReportForm } from './ReportForm'
import { commentStrings as s } from './strings'
import type { PublicComment } from './types'
import { useComments } from './use-comments'
import { useNow } from './use-now'

import './comments.css'

type ReportRequest = { comment: PublicComment; opener: HTMLElement | null; key: number }

export function CommentsIsland({ guideId }: { guideId: number }) {
  const {
    list,
    entries,
    viewer,
    state,
    unsure,
    checking,
    leaving,
    more,
    hasMore,
    retryAll,
    recheck,
    showMore,
    post,
    edit,
    remove,
    reported,
  } = useComments(guideId)
  const [request, setRequest] = useState<ReportRequest | null>(null)
  const now = useNow()
  const [reporting, setReporting] = useState(false)
  const [sendingReport, setSendingReport] = useState(false)
  const reportTitle = useId()
  const opened = useRef(0)

  const signedIn = viewer?.signedIn === true
  const here = () => `${location.pathname}${location.search}#comentarios`

  return (
    <div className="cmts-island" aria-busy={state === 'loading' || checking}>
      {unsure && (
        <div className="card cmt-gate" role="alert">
          <p>{s.errors.account}</p>
          <button
            type="button"
            className="cmt-btn"
            data-tone="primary"
            aria-disabled={checking}
            onClick={() => !checking && void recheck()}
          >
            {checking ? s.loadingMore : s.retry}
          </button>
        </div>
      )}
      {viewer && !viewer.signedIn && (
        <div className="card cmt-gate">
          <p>
            <strong>{s.gate.lead}</strong>
            {s.gate.rest}
          </p>
          <a className="cmt-btn" data-tone="primary" href={entrarHref(here())}>
            {s.gate.enter}
          </a>
        </div>
      )}
      {viewer?.signedIn && viewer.canWrite && viewer.author && (
        <Composer author={viewer.author} onPost={post} />
      )}
      {viewer?.signedIn && viewer.canWrite && !viewer.author && (
        <div className="card cmt-gate">
          <p>
            <strong>{s.character.lead}</strong>
            {s.character.rest}
          </p>
          <a className="cmt-btn" data-tone="primary" href={welcomeHref(here())}>
            {s.character.create}
          </a>
        </div>
      )}
      {viewer?.signedIn && !viewer.canWrite && (
        <p className="card cmt-gate cmt-gate--note">{s.blocked}</p>
      )}

      {state === 'loading' && <p className="cmt-note">{s.loading}</p>}
      {state === 'error' && (
        <div className="card cmt-gate" role="alert">
          <p>{s.errors.load}</p>
          <button type="button" className="cmt-btn" data-tone="primary" onClick={retryAll}>
            {s.retry}
          </button>
        </div>
      )}
      {state === 'ready' && (
        <>
          <ol className="cmt-list" ref={list} tabIndex={-1} aria-label={s.list}>
            {entries.map((entry) => (
              <CommentItem
                key={entry.c.id}
                entry={entry}
                signedIn={signedIn}
                now={now}
                leaving={leaving.has(entry.c.id)}
                onEdit={edit}
                onDelete={remove}
                onReport={(comment, opener) => {
                  setRequest({ comment, opener, key: ++opened.current })
                  setReporting(true)
                }}
              />
            ))}
          </ol>
          {entries.length === 0 && <p className="cmt-note">{s.empty}</p>}
          {hasMore && (
            <button
              type="button"
              className="cmt-btn cmt-more"
              data-tone="ghost"
              disabled={more}
              onClick={showMore}
            >
              {more ? s.loadingMore : s.more}
            </button>
          )}
        </>
      )}

      {/* Cerrado, el contenido sigue ahí, para verlo salir. */}
      <Dialog
        open={reporting}
        busy={sendingReport}
        className="cmt-report"
        titleId={reportTitle}
        onClose={() => {
          setReporting(false)
          const opener = request?.opener
          if (opener?.isConnected) opener.focus()
        }}
      >
        {request && (
          <ReportForm
            key={request.key}
            comment={request.comment}
            titleId={reportTitle}
            sending={sendingReport}
            setSending={setSendingReport}
            close={() => setReporting(false)}
            onSent={(id) => {
              reported(id)
              showToast(s.report.thanks)
            }}
          />
        )}
      </Dialog>
    </div>
  )
}
