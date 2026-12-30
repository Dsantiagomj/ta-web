import { DOFUS_WAY_KEY } from '@/lib/browser-storage/dofus-keys'

import { ARRIVAL_PLACE_ID, TRAVEL_ATTRIBUTE, TRAVEL_END } from './travel'

const INDEX = '/guias-dofus'

/**
 * Lo que comparten los viajes entre las páginas de un Dofus: la galería, su guía y sus misiones. El
 * navegador cruza las dos páginas con una transición de vista; `body` define `parts(href, out)`, qué
 * piezas de esta página viajan a la otra o desde ella. Los tiempos están en dofus-travel.pcss. Entre
 * otras páginas no se nombra nada.
 *
 * Los nombres van en una hoja suya, no en las piezas: React las hidrata mientras viajan.
 * Inline y en ES5, como el de modo: tiene que correr antes de la primera pintura (`pagereveal`) y no
 * suma nada al presupuesto de scripts.
 */
export const tripScript = (body: string) => `(function () {
  var d = document, root = d.documentElement, sheet = d.createElement('style'), pressed;
  function one(selector) { return d.querySelector(selector); }
  function path(url) {
    if (!url) return '';
    var to = new URL(url, location.href);
    return to.origin === location.origin ? to.pathname : '';
  }
  function to(href) { return 'a[href=' + JSON.stringify(href) + ']'; }
  function inView(el) {
    var box = el && el.getBoundingClientRect();
    return !!box && box.height > 0 && box.bottom > 40 && box.top < innerHeight - 40;
  }
  function seen(selector) { return inView(one(selector)); }
  // Lo que es la misma pieza en las dos páginas no dice si se va o llega.
  function named(key, way) {
    return /^(title|giver)$/.test(key) ? 'quest-' + key
      : 'dofus-' + (/^(egg|place|name|bar)$/.test(key) ? '' : way + '-') + key;
  }
  function wear(set, way) {
    var css = '';
    for (var key in set) {
      if (set[key]) css += set[key] + '{view-transition-name:' + named(key, way) + '}';
    }
    sheet.textContent = css;
    if (css) d.head.appendChild(sheet);
    return css;
  }
  var trip, from;
  // De dónde se llega: una página guardada vuelve a enseñarse desde otra, sin correr esto otra vez.
  function arrive() {
    trip = window.navigation && navigation.activation;
    from = path(trip && trip.from ? trip.from.url : d.referrer);
  }
  arrive();
  ${body}
  addEventListener('click', function (event) {
    pressed = event.target.closest && event.target.closest('a[href]');
  }, true);
  addEventListener('pageswap', function (event) {
    if (!event.viewTransition) return;
    var next = event.activation && event.activation.entry;
    var href = path(next ? next.url : pressed && pressed.href);
    wear(href ? parts(href, true) : {}, 'out');
  });
  addEventListener('pagereveal', function (event) {
    arrive();
    if (!event.viewTransition || !from) return;
    // El navegador aún no ha bajado hasta el #: las piezas se buscan donde van a estar.
    var target = trip && trip.navigationType === 'push' && d.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'instant' });
    if (!wear(parts(from, false), 'in')) return;
    root.setAttribute('${TRAVEL_ATTRIBUTE}', '');
    var end = function () {
      sheet.remove();
      root.removeAttribute('${TRAVEL_ATTRIBUTE}');
      dispatchEvent(new Event('${TRAVEL_END}'));
    };
    event.viewTransition.finished.then(end, end);
  });
  addEventListener('pageshow', function (event) {
    if (event.persisted) sheet.remove();
  });
})();`

/**
 * El viaje entre el índice de las guías de Dofus, la guía de uno, otra guía y sus misiones (DESIGN.md,
 * Dofus guides index: Travel): qué piezas son la misma en las dos páginas (el huevo, su lugar, su nombre,
 * la barra, quien da la misión y su título) y cuáles se van o llegan.
 *
 * Al volver al índice, la escena enseña el Dofus del que se viene: su tarjeta, más abajo, ya trae el
 * lugar, el huevo, el nombre y el color. Lo demás lo pone la isla (DofusScene.tsx), que busca
 * `data-from`. Al volver de una misión, la guía enseña ya su lugar, hasta que la isla lo cambie
 * (path-island.ts). Funciona también sin transiciones de vista.
 */
export const travelScript = tripScript(`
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
  // La fila de una misión en la guía: la que se pulsó o la que se ve.
  function rowOf(href) {
    var rows = d.querySelectorAll('.dquest ' + to(href) + ', .dprep__quest ' + to(href)), row;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i] === pressed) return rows[i];
      if (!row && inView(rows[i])) row = rows[i];
    }
    return row || rows[0];
  }
  function inGuide(href, out) {
    var wide = seen('.dback__stage');
    var egg = wide ? '.dback__egg' : seen('.dend__egg') ? '.dend__egg' : '';
    var link = rowOf(href);
    if (link) {
      var row = link.closest('li');
      var at = row.id ? '#' + row.id : '.dprep__quest:has(' + to(href) + ')';
      // Una previa no está en ninguna parada, y un :has() dentro de otro no vale.
      var there = row.id && '.dstop:has(' + at + ') .dstop__place';
      return {
        title: inView(row) && at + (row.id ? ' .dquest__name' : ' .dprep__t > span'),
        giver: inView(row) && at + ' .dquest__npc img',
        egg: egg || '.dbar__egg img', place: wide ? '.dback__stage' : there && seen(there) && there,
        bar: '.dbar', steps: '.dguide__in'
      };
    }
    var next = '.deggs ' + to(href);
    if (href !== '${INDEX}' && !one(next)) return {};
    // A una parada (#p3) se llega por el camino, aunque aún no se haya bajado hasta ella.
    var set = scrollY < innerHeight * 0.7 && location.hash.length < 2 ? {
      egg: '.dback__egg', place: '.dback__stage', name: '.darr__n',
      facts: '.darr__id', steps: '.darr__side', row: '.dbar'
    } : {
      egg: egg || '.dend__egg', place: wide ? '.dback__stage' : '.dend__scene',
      steps: '.dguide__in', row: '.dbar'
    };
    if (out && scrollY >= innerHeight * 0.7 && seen(next)) set.egg = next;
    return set;
  }
  function parts(href, out) { return one('.dguide') ? inGuide(href, out) : inIndex(href); }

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
  var back = one('.dguide') && from && location.hash && rowOf(from), scenes = [];
  try {
    scenes = back ? JSON.parse(sessionStorage.getItem('${DOFUS_WAY_KEY}')).scenes : [];
  } catch (error) {}
  var there = scenes[back && back.closest('li').getAttribute('data-scene')];
  if (there) {
    var fits = there.split(', ').filter(function (one) {
      return parseInt(one.split(' ')[1], 10) >= innerWidth * (window.devicePixelRatio || 1);
    });
    var preset = d.createElement('style');
    preset.id = '${ARRIVAL_PLACE_ID}';
    preset.textContent = '.dback__place:first-child img{content:url('
      + JSON.stringify((fits[0] || there.split(', ').pop()).split(' ')[0]) + ')}';
    d.head.appendChild(preset);
  }`)
