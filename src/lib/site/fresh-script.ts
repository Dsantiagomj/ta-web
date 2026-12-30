import { deployedCommit } from '../deploy/commit'
import { GAMES_PATH } from '../games/path'

/** Cada cuánto, como mucho, pregunta una pestaña abierta si hay versión nueva. */
export const FRESH_EVERY_MS = 60 * 60 * 1000

const HEALTH_PATH = '/api/health'

/**
 * El script inline del <head> que pone al día una pestaña con una versión anterior de la web: la que
 * lleva días abierta, o la que el navegador restauró de su caché, seguía con el JavaScript de antes y
 * pedía rutas que ya no existen. Pregunta a /api/health qué commit está desplegado:
 * - al volver a la pestaña, si pasó una hora desde la última vez;
 * - al cargar, solo si el navegador sacó la página de su caché sin preguntar (`transferSize` 0).
 * Si es otro, recarga. La CDN puede tardar en soltar la página de antes, así que una página que ya
 * viene de recargar no pregunta al cargar: como mucho, una recarga por hora, nunca en bucle.
 *
 * Nunca recarga lo que el lector perdería: algo escrito, un formulario tocado (una oferta se arma
 * solo con botones), un diálogo o un vídeo abierto, la ventana «Encima del juego» o una partida. Una
 * casilla suelta sí deja recargar: el progreso ya está guardado.
 * Inline y en ES5, como el de modo: no suma nada al presupuesto de scripts. Sin commit conocido (en
 * local) no hay script.
 */
export function freshScript(env: Record<string, string | undefined>): string | undefined {
  const commit = deployedCommit(env)
  if (!commit) return undefined
  // Un «<» no puede cerrar la etiqueta: el valor sale del entorno.
  const mine = JSON.stringify(commit).replace(/</g, '\\u003c')
  return `(function () {
  var asked = Date.now(), typed = false, busy = false;
  function free() {
    var overlay = window.documentPictureInPicture;
    return !document.hidden && !typed && location.pathname.indexOf('${GAMES_PATH}/') !== 0 &&
      !(overlay && overlay.window) && !document.querySelector('dialog[open], .enc-open[data-open], .enc-scene[data-open], iframe[src*="youtube"]');
  }
  function check() {
    if (busy || !free()) return;
    busy = true;
    asked = Date.now();
    fetch('${HEALTH_PATH}', { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (now) {
        busy = false;
        var commit = now && now.commit;
        if (!commit || commit === ${mine} || !free()) return;
        location.reload();
      })
      .catch(function () { busy = false; });
  }
  function back() {
    if (Date.now() - asked >= ${FRESH_EVERY_MS}) check();
  }
  addEventListener('input', function (event) {
    if (event.target.type !== 'checkbox') typed = true;
  }, true);
  addEventListener('click', function (event) {
    if (event.target.closest && event.target.closest('form')) typed = true;
  }, true);
  document.addEventListener('visibilitychange', back);
  addEventListener('pageshow', function (event) {
    var nav = performance.getEntriesByType('navigation')[0];
    if (event.persisted) back();
    else if (nav && nav.transferSize === 0 && nav.type !== 'reload') check();
  });
})();`
}
