import { Disclosure } from '@/components/ui/Disclosure'
import type { PageHeading } from '@/lib/pages/outline'

import { legalStrings as s } from './legal-strings'
import { tocScript } from './toc-script'

const Links = ({ headings }: { headings: PageHeading[] }) => (
  <ol role="list">
    {headings.map(({ id, text }) => (
      <li key={id}>
        {/* El script marca dónde está el lector, a veces antes de que React llegue. */}
        <a href={`#${id}`} suppressHydrationWarning>
          {text}
        </a>
      </li>
    ))}
  </ol>
)

/** «En esta página» plegado, bajo el título: en el teléfono y la tableta. */
export const FoldedToc = ({ headings }: { headings: PageHeading[] }) => (
  <Disclosure className="lg-fold" summary={s.toc}>
    <Links headings={headings} />
  </Disclosure>
)

/** «En esta página» al lado del texto, que sigue a la vista: en una pantalla ancha. */
export const SideToc = ({ headings }: { headings: PageHeading[] }) => (
  <nav className="lg-toc" aria-labelledby="lg-toc-t">
    <p id="lg-toc-t">{s.toc}</p>
    <Links headings={headings} />
    <script dangerouslySetInnerHTML={{ __html: tocScript }} />
  </nav>
)
