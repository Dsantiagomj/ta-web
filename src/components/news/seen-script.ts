import { NEWS_SEEN_KEY } from '@/lib/browser-storage/news-keys'
import { NEWS_ATTRIBUTE } from '@/lib/news/seen'

import { newsStrings } from './strings'

// Lo nuevo desde la última visita. Las páginas son las mismas para todos (ISR), así que lo dice el
// navegador: dos scripts en línea y en ES5, como el de la tarjeta de Torre (site/footer-live.ts),
// que no suman al presupuesto de JavaScript. Corren antes que ningún módulo y no importan nada.

const s = newsStrings.seen

/**
 * El de la cabecera: con algo publicado después de lo último que vio, lo dice en <html> y el CSS
 * enciende el punto. En la primera visita apunta que está al día.
 */
export const newsNoticeFunction = `function (latest) {
  try {
    var seen = localStorage.getItem('${NEWS_SEEN_KEY}');
    if (!seen) localStorage.setItem('${NEWS_SEEN_KEY}', latest + ' ' + latest);
    else if (seen.split(' ')[0] < latest) document.documentElement.setAttribute('${NEWS_ATTRIBUTE}', latest);
  } catch (error) {}
}`

export const newsNoticeScript = (latest: string) => `(${newsNoticeFunction})('${latest}');`

/**
 * El de /novedades: escribe «Nuevo» en los días de después de la última visita y una raya donde
 * acaban. Los huecos llegan vacíos y React no mira lo de dentro (dangerouslySetInnerHTML).
 */
export const newsMarksFunction = `function (main) {
  if (!main) return;
  var marks = main.querySelectorAll('.nv-new'), lines = main.querySelectorAll('.nv-seen');
  var latest = marks.length ? marks[0].getAttribute('data-day') : '', since = latest, i;
  if (!latest) return;
  try {
    since = (localStorage.getItem('${NEWS_SEEN_KEY}') || '').split(' ')[1] || latest;
    localStorage.setItem('${NEWS_SEEN_KEY}', latest + ' ' + latest);
  } catch (error) {}
  document.documentElement.removeAttribute('${NEWS_ATTRIBUTE}');
  if (since >= latest) return;
  for (i = 0; i < marks.length; i++) {
    if (marks[i].getAttribute('data-day') > since) marks[i].textContent = '${s.mark}';
  }
  for (i = 0; i < lines.length; i++) {
    if (lines[i].getAttribute('data-day') <= since) {
      lines[i].textContent = '${s.until}';
      return;
    }
  }
}`

/** Va al final de <main>, que es donde lo busca. */
export const newsMarksScript = `(${newsMarksFunction})(document.currentScript && document.currentScript.parentNode);`
