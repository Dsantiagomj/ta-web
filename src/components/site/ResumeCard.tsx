import type { CSSProperties } from 'react'

import { sinceText, type ResumeEntry } from '@/lib/resume/record'
import { resumeStrings as s } from '@/lib/resume/strings'

/**
 * «Seguir donde ibas» en el menú de la cuenta (PREM-8; DESIGN.md, Resume card): lo último que
 * tocó el personaje activo, con su barra y hace cuánto. Abre la página en ese paso (`#paso-N`,
 * que las checklists y las guías ya entienden). Navegación completa, como las demás filas.
 */
export function ResumeCard({ entry, now }: { entry: ResumeEntry; now: number }) {
  const position = s.position(entry.n, entry.total)
  const when = sinceText(entry.at, now)
  const fill = { '--resume': `${(entry.n / entry.total) * 100}%` } as CSSProperties
  return (
    <a
      className="acct-resume"
      href={`${entry.path}#paso-${entry.n}`}
      aria-label={s.label(entry.title, position, when)}
    >
      <span className="acct-resume__eyebrow">{s.eyebrow}</span>
      <span className="acct-resume__title">{entry.title}</span>
      {entry.step && <span className="acct-resume__step">{s.step(entry.n, entry.step)}</span>}
      <span className="acct-resume__bar" style={fill} />
      <span className="acct-resume__meta">
        <span>{position}</span>
        <span>{when}</span>
      </span>
    </a>
  )
}
