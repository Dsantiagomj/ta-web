import {
  DEFAULT_MODE,
  FREE_THEMES,
  MODE_COOKIE,
  MODE_COOKIE_ATTRIBUTES,
  THEME_COOKIE,
  THEMES,
} from './theme'
import { PREMIUM_HINT_COOKIE } from './premium-themes'
import { SESSION_HINT_COOKIE } from '../site/session-hint'
import { CHARACTER_KEY, NOTICE_CLOSED_KEY } from '../browser-storage/keys'
import { CHARACTER_HEADS } from '../site/character-head'

const allThemes = THEMES.join('|')
const freeThemes = FREE_THEMES.join('|')

// Script inline del <head>: fija data-mode y data-theme antes del primer pintado. El
// servidor no lee las cookies (las páginas se generan una vez y la CDN las guarda), así que
// pinta siempre Amakna oscuro y este script es quien aplica la elección del visitante: la
// cookie o, si falta, el valor de localStorage, que vuelve a escribir como cookie. Un tema
// desconocido no se toca: se queda el de por defecto (Amakna). Un tema de Premium (Bonta, Brâkmar,
// Ocre) se guarda igual, pero solo se pinta con la pista de Premium (la cookie ta-premium=1, que
// escribe applyPremium, en picker-ui.ts, cuando /api/me dice premium); la pista también marca data-premium
// para el selector. No es una comprobación: /api/me la hace en cada página y quita el tema y la
// pista si el miembro ya no es Premium (AGENTS.md, Theme and mode). Con la misma regla, el indicio
// de sesión (ta-member=1) marca data-member: la guía guarda ya el sitio de los botones de la
// cuenta, que llegan con /api/me, y al llegar no empujan lo de abajo. La cabecera esconde «Entrar»
// (scenes/account.css) y pinta en su sitio la cara del personaje activo, que se deja en --acct-face:
// quien tiene sesión nunca se ve fuera de ella al cambiar de página. Con una imagen subida (photo),
// cuya dirección no se guarda aquí, queda el hueco solo.
// No toca <meta name="theme-color">: React compara el contenido de las metas del <head> al
// hidratar y, si el script lo ha cambiado, pinta otra y deja las dos. La barra del navegador
// la pone al día ModeToggle al montarse.
// También marca data-js: hay JavaScript, así que la bolsa de recompensas de la guía empieza
// cerrada desde el primer pintado (sin él, su lista se ve abierta).
// Con la cookie «system» (S7), data-mode es el del sistema (prefers-color-scheme) y lo sigue si
// cambia con la página abierta, mientras data-mode-pref siga diciendo «system».
// Y marca data-notice-closed con el aviso de la portada que el visitante cerró: la regla que
// llega con el aviso (noticeClosedStyle) lo esconde antes de pintarlo.
// Con la pista de Premium y dos o más personajes apuntados (character.ts), marca data-team: la guía
// guarda el sitio de «¿Con quién juegas?», cuyas caras llegan con su isla.
// Sus tres catch van vacíos a propósito: sin acceso a localStorage no hay nada guardado que leer, y
// este script corre antes que Sentry.
export const modeScript = `(function () {
  var d = document.documentElement;
  d.setAttribute('data-js', '');
  function pick(name, pattern) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=(' + pattern + ')(?:;|$)'));
    if (m) return m[1];
    try {
      var stored = localStorage.getItem(name);
      if (stored && new RegExp('^(' + pattern + ')$').test(stored)) {
        document.cookie = name + '=' + stored + '; ${MODE_COOKIE_ATTRIBUTES}';
        return stored;
      }
    } catch (e) {}
    return null;
  }
  var pref = pick('${MODE_COOKIE}', 'dark|light|system') || '${DEFAULT_MODE}';
  if (pref === 'system') {
    var query = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null;
    var follow = function () {
      if (d.getAttribute('data-mode-pref') === 'system') {
        d.setAttribute('data-mode', query && query.matches ? 'light' : 'dark');
      }
    };
    d.setAttribute('data-mode-pref', 'system');
    follow();
    if (query && query.addEventListener) query.addEventListener('change', follow);
  } else {
    d.setAttribute('data-mode', pref);
  }
  var premium = /(?:^|; )${PREMIUM_HINT_COOKIE}=1(?:;|$)/.test(document.cookie);
  if (premium) d.setAttribute('data-premium', '');
  var member = premium || /(?:^|; )${SESSION_HINT_COOKIE}=1(?:;|$)/.test(document.cookie);
  if (member) d.setAttribute('data-member', '');
  try {
    var who = member && JSON.parse(localStorage.getItem('${CHARACTER_KEY}'));
    if (premium && who.list.length > 1) d.setAttribute('data-team', '');
    var active = who.list.filter(function (c) { return c.id === who.active; })[0];
    if (!who.photo && new RegExp('^${CHARACTER_HEADS}[a-z-]+[.]webp$').test(active.head)) {
      d.style.setProperty('--acct-face', 'url(' + active.head + ')');
    }
  } catch (e) {}
  var theme = pick('${THEME_COOKIE}', '${allThemes}');
  if (theme && (premium || new RegExp('^(${freeThemes})$').test(theme))) d.setAttribute('data-theme', theme);
  try {
    var closed = localStorage.getItem('${NOTICE_CLOSED_KEY}');
    if (closed && /^[a-z0-9]+$/.test(closed)) d.setAttribute('data-notice-closed', closed);
  } catch (e) {}
})();`
