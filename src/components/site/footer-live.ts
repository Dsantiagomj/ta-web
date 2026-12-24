import { LIVE_API_PATH } from '@/lib/site/live'

// La tarjeta de Torre del pie (DESIGN.md, Layout: Footer). Las páginas se guardan un día, así
// que el servidor la pinta con dónde emite y un script inline pregunta a /api/directo cuando el
// pie se acerca a la pantalla. Inline y sin React: las páginas de guía y /metalogros están a
// pocos bytes del presupuesto de 155 KB de script (lighthouserc.cjs), y una isla o un import()
// desde la cabecera lo pasaban. La tarjeta va en un dangerouslySetInnerHTML (SiteFooter.tsx):
// React no compara ni toca lo de dentro al hidratar, así que el script puede cambiarla aunque
// llegue antes que la hidratación.

/** Lo que dice la tarjeta: sus textos de «Ajustes del sitio» y los de su versión en directo. */
export interface FooterLiveTexts {
  title: string
  text: string
  twitchUrl: string
  liveTitle: string
  liveWatch: string
  newTab: string
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c])

/** La tarjeta sin directo, como HTML: los textos llegan del panel, así que van escapados. */
export function liveCardHtml({ title, text }: Pick<FooterLiveTexts, 'title' | 'text'>): string {
  return (
    '<div class="card live-card"><span class="live-card__dot" aria-hidden="true"></span><p>' +
    `<span class="live-card__t">${escape(title)}</span>` +
    `<span class="live-card__d">${escape(text)}</span></p></div>`
  )
}

/**
 * La función del script, como texto (ES5, como el de modo: src/lib/theme/mode-script.ts). Recibe
 * el contenedor de la tarjeta, con sus textos en data-live-*. Cuando el pie está a 600px de la
 * pantalla pregunta una vez a /api/directo; solo `live: true` cuenta, y un `title` de texto no
 * vacío es el título del directo (parseLiveResponse, src/lib/site/live.ts). En directo cambia la
 * tarjeta por el enlace a su Twitch, en otra pestaña y avisado (NewTab.tsx). Un error, o sin
 * directo, la deja como estaba.
 */
export const footerLiveFunction = `function (box) {
  if (!box || typeof IntersectionObserver !== 'function' || typeof fetch !== 'function') return;
  var d = box.dataset;
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function show(state) {
    if (!state || state.live !== true) return;
    var name = typeof state.title === 'string' ? state.title.trim() : '';
    var dot = el('span', 'live-card__dot');
    dot.setAttribute('aria-hidden', 'true');
    var link = el('a', 'live-card__t', d.liveTitle);
    link.href = d.liveUrl;
    link.target = '_blank';
    link.rel = 'noopener';
    link.appendChild(el('span', 'sr-only', d.liveNewTab));
    link.setAttribute('aria-describedby', 'live-card-d');
    var p = el('p');
    p.appendChild(link);
    var about = el('span', 'live-card__d', name ? '«' + name + '»' : d.liveWatch);
    about.id = 'live-card-d';
    p.appendChild(about);
    var card = el('div', 'card live-card live-card--on');
    card.appendChild(dot);
    card.appendChild(p);
    box.replaceChildren(card);
  }
  var near = new IntersectionObserver(function (entries) {
    if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
    near.disconnect();
    fetch('${LIVE_API_PATH}', { headers: { accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(show)
      .catch(function () {});
  }, { rootMargin: '600px 0px' });
  near.observe(box);
}`

/** El script inline que va justo después de la tarjeta: la encuentra como su hermano anterior. */
export const footerLiveScript = `(${footerLiveFunction})(document.currentScript && document.currentScript.previousElementSibling);`
