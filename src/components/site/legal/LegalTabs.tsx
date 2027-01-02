import { legalStrings } from './legal-strings'
import type { LegalTab } from './legal-tabs'

/** En un teléfono las pestañas no caben: la abierta entra en pantalla antes de pintarse. */
const showCurrent = `(function (nav) {
  var open = nav && nav.querySelector('[aria-current]');
  if (open) nav.scrollLeft = open.offsetLeft + open.offsetWidth - nav.clientWidth;
})(document.currentScript && document.currentScript.parentNode);`

/** Las pestañas entre las páginas legales. Son enlaces: cada una tiene su dirección. */
export const LegalTabs = ({ tabs }: { tabs: LegalTab[] }) => (
  <nav className="lg-tabs" aria-label={legalStrings.tabs}>
    <ul role="list">
      {tabs.map(({ name, href, current }) => (
        <li key={href}>
          <a href={href} aria-current={current ? 'page' : undefined}>
            {name}
            {current && <i aria-hidden="true" />}
          </a>
        </li>
      ))}
    </ul>
    <script dangerouslySetInnerHTML={{ __html: showCurrent }} />
  </nav>
)
