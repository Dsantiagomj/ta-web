import { TRAVEL_ATTRIBUTE, TRAVEL_END } from './travel'

const INDEX = '/guias-dofus'

/**
 * El viaje entre el índice de las guías de Dofus y la guía de uno, y entre dos guías (DESIGN.md, Dofus
 * guides index: Travel). El navegador cruza las dos páginas con una transición de vista: aquí se dice
 * qué piezas son la misma en las dos (el huevo, su lugar y su nombre) y cuáles se van o llegan. Los
 * tiempos están en dofus-travel.pcss. Entre otras páginas no se nombra nada.
 *
 * Al volver al índice, la escena enseña el Dofus del que se viene: su tarjeta, más abajo, ya trae el
 * lugar, el huevo, el nombre y el color. Lo demás lo pone la isla (DofusScene.tsx), que busca
 * `data-from`. Funciona también sin transiciones de vista.
 *
 * Los nombres van en una hoja suya, no en las piezas: React las hidrata mientras viajan.
 * Inline y en ES5, como el de modo: tiene que correr antes de la primera pintura (`pagereveal`) y no
 * suma nada al presupuesto de scripts.
 */
export const travelScript = `(function () {
  var d = document, root = d.documentElement, sheet = d.createElement('style'), pressed;
  function one(selector) { return d.querySelector(selector); }
  function path(url) {
    if (!url) return '';
    var to = new URL(url, location.href);
    return to.origin === location.origin ? to.pathname : '';
  }
  function to(href) { return 'a[href=' + JSON.stringify(href) + ']'; }
  function seen(selector) {
    var el = one(selector), box = el && el.getBoundingClientRect();
    return !!box && box.height > 0 && box.bottom > 40 && box.top < innerHeight - 40;
  }
  function inIndex(href) {
    var scene = one('.dscene'), card = '.dgal__cell > ' + to(href);
    if (!scene || !one(card)) return {};
    if ('/' + scene.getAttribute('data-dofus') === href && seen('.dscene__egg')) return {
      egg: '.dscene__egg', place: '.dscene__back', name: '.dscene__n', facts: '.dscene__txt',
      steps: '.dscene__steps', trail: '.dscene__trail', row: '.dscene__row'
    };
    return seen(card)
      ? { egg: card + ' .dgal__egg', place: card + ' .dgal__place', name: card + ' .dgal__n' }
      : {};
  }
  function inGuide(href) {
    if (href !== '${INDEX}' && !one('.deggs ' + to(href))) return {};
    // A una parada (#p3) se llega por el camino, aunque aún no se haya bajado hasta ella.
    if (scrollY < innerHeight * 0.7 && location.hash.length < 2) return {
      egg: '.dback__egg', place: '.dback__stage', name: '.darr__n',
      facts: '.darr__id', steps: '.darr__side', row: '.dbar'
    };
    var wide = seen('.dback__stage');
    return {
      egg: wide ? '.dback__egg' : '.dend__egg', place: wide ? '.dback__stage' : '.dend__scene',
      steps: '.dguide__in', row: '.dbar'
    };
  }
  function parts(href) { return !href ? {} : one('.dguide') ? inGuide(href) : inIndex(href); }
  function wear(set, way) {
    var css = '';
    for (var key in set) {
      css += set[key] + '{view-transition-name:dofus-' + (/egg|place|name/.test(key) ? '' : way + '-') + key + '}';
    }
    sheet.textContent = css;
    if (css) d.head.appendChild(sheet);
  }
  function off() { sheet.remove(); }

  var back = window.navigation && navigation.activation;
  var from = path(back && back.from ? back.from.url : d.referrer);
  var scene = one('.dscene'), card = scene && from && one('.dgal__cell > ' + to(from));
  if (card && '/' + scene.getAttribute('data-dofus') !== from) {
    var place = scene.querySelector('.dscene__place img'), art = card.querySelector('.dgal__place img');
    var color = card.parentNode.style.getPropertyValue('--egg');
    if (place && art) { place.srcset = art.srcset; place.src = art.src; }
    scene.querySelector('.dscene__egg img').src = card.querySelector('.dgal__egg img').src;
    scene.querySelector('.dscene__n').textContent = card.querySelector('.dgal__n').textContent;
    if (color) scene.style.setProperty('--egg', color);
    else scene.style.removeProperty('--egg');
    scene.setAttribute('data-dofus', from.slice(1));
    scene.setAttribute('data-from', '');
  }
  addEventListener('click', function (event) {
    pressed = event.target.closest && event.target.closest('a[href]');
  }, true);
  addEventListener('pageswap', function (event) {
    if (!event.viewTransition) return;
    var next = event.activation && event.activation.entry;
    var href = path(next ? next.url : pressed && pressed.href), set = parts(href);
    var egg = '.deggs ' + to(href);
    if (scrollY >= innerHeight * 0.7 && seen(egg)) set.egg = egg;
    wear(set, 'out');
  });
  addEventListener('pagereveal', function (event) {
    if (!event.viewTransition) return;
    var set = parts(from);
    if (!set.egg) return;
    wear(set, 'in');
    root.setAttribute('${TRAVEL_ATTRIBUTE}', '');
    var end = function () {
      off();
      root.removeAttribute('${TRAVEL_ATTRIBUTE}');
      dispatchEvent(new Event('${TRAVEL_END}'));
    };
    event.viewTransition.finished.then(end, end);
  });
  addEventListener('pageshow', function (event) {
    if (event.persisted) off();
  });
})();`
