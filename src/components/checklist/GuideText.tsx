import { GAME_ICONS } from '@/components/game/game-icons'
import type { MentionPart } from '@/lib/checklists/mentions'
import type { StepView, TextPart } from '@/lib/checklists/page'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

/**
 * Una misión o un logro citados: su icono y la comilla de apertura juntos (no se separan al
 * partir la línea), el nombre, enlazado si tiene página, y la de cierre. El lector de pantalla
 * oye el tipo, salvo que el texto ya lo diga delante.
 */
function Mention({ part }: { part: MentionPart }) {
  // Una página que no es misión ni logro lleva solo el nombre enlazado, sin icono.
  if (part.kind === 'page') {
    return (
      <>
        {part.open}
        {part.href ? <a href={part.href}>{part.text}</a> : part.text}
        {part.close}
      </>
    )
  }
  return (
    <>
      <span className="ck-ref">
        {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en WebP */}
        <img
          className="ck-ref__i"
          src={GAME_ICONS[part.kind].src}
          width={GAME_ICONS[part.kind].size}
          height={GAME_ICONS[part.kind].size}
          alt=""
          loading="lazy"
          decoding="async"
        />
        {!part.said && <span className="sr-only">{s.mentionKind[part.kind]} </span>}
        {part.open}
      </span>
      {part.href ? <a href={part.href}>{part.text}</a> : part.text}
      {part.close}
    </>
  )
}

function Parts({ parts }: { parts: TextPart[] }) {
  return parts.map((part, index) =>
    typeof part === 'string' ? part : <Mention key={index} part={part} />,
  )
}

/** El texto de Torre tal cual, con su rojo («detente aquí») y su verde («aquí se resuelve»). */
export function GuideText({ step }: { step: StepView }) {
  return (
    <p className="ck-text">
      {step.segments.map((segment, index) => (
        <span key={index}>
          {index > 0 && ' '}
          {segment.kind === 'plain' ? (
            <Parts parts={segment.parts} />
          ) : (
            <mark className={`hl hl--${segment.kind}`}>
              <Parts parts={segment.parts} />
            </mark>
          )}
        </span>
      ))}
    </p>
  )
}
