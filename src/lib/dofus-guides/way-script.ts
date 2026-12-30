import { questWayStrings as s } from '@/components/dofus/quest-way-strings'
import { DOFUS_WAY_KEY } from '@/lib/browser-storage/dofus-keys'

import { tripScript } from './travel-script'

/**
 * Una misión que se abre desde la guía de un Dofus, o desde otra misión de su camino (DESIGN.md, Quest inside a
 * Dofus path): llena los huecos de la barra y de las migas (QuestWay.tsx) con el camino que apuntó la guía
 * (way.ts), y dice qué piezas viajan. `html[data-dofus]` lo enseña y avisa a la isla del final
 * (quest-way.ts). Si se llega de otra parte, la página se queda como siempre.
 */
export const wayScript = tripScript(`
  var way, at = -1, before = false, here = location.pathname, i;
  try { way = JSON.parse(sessionStorage.getItem('${DOFUS_WAY_KEY}')); } catch (error) {}
  function indexOf(href) {
    for (var n = 0; n < way.quests.length; n++) if (way.quests[n].hrefs.indexOf(href) > -1) return n;
    return -1;
  }
  function onWay(href) {
    return href === '/' + way.slug || indexOf(href) > -1 || way.before.indexOf(href) > -1;
  }
  if (way && way.quests && way.before) {
    var kind = (performance.getEntriesByType('navigation')[0] || {}).type;
    if (onWay(from) || kind === 'reload' || kind === 'back_forward') {
      at = indexOf(here);
      before = at < 0 && way.before.indexOf(here) > -1;
    }
  }
  function parts(href, out) {
    if ((at < 0 && !before) || !onWay(href)) return {};
    var end = out && pressed && pressed.matches('.fin__next') && seen('.fin__title');
    var egg = end && one('.fin__giver--egg img') ? '.fin__giver--egg img' : '.dbar__egg img';
    return {
      egg: egg, bar: '.dbar', steps: '#contenido',
      place: end ? '.fin__land' : seen('.zone-top') && '.zone-top'
    };
  }
  var SVG = 'http://www.w3.org/2000/svg';
  function make(tag, name, text) {
    var el = d.createElement(tag);
    if (name) el.className = name;
    if (text) el.textContent = text;
    return el;
  }
  function link(href, name, text) {
    var a = make('a', name, text);
    a.setAttribute('href', href);
    return a;
  }
  function chevron(name) {
    var svg = d.createElementNS(SVG, 'svg'), line = d.createElementNS(SVG, 'path');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', name);
    line.setAttribute('d', 'M10 3.5 5.5 8l4.5 4.5');
    svg.appendChild(line);
    return svg;
  }
  var bar = one('.dbar--quest'), crumbs = one('.crumbs--way');
  if (bar && crumbs && (at > -1 || before)) {
    var guide = '/' + way.slug, quest = way.quests[at], single = way.stops.every(function (stop) {
      return stop.id.charAt(0) === 'm';
    });
    var back = quest ? guide + '#' + quest.id : guide;
    root.setAttribute('data-dofus', way.slug);
    bar.setAttribute('aria-label', ${JSON.stringify(s.bar)} + way.name);
    if (way.color) bar.style.setProperty('--egg', way.color);

    var list = make('ol', 'dbar__stops');
    list.setAttribute('role', 'list');
    var add = function (a, name, label) {
      var li = make('li');
      if (name) li.className = name;
      a.title = label;
      a.appendChild(make('span', 'sr-only', label));
      li.appendChild(a);
      list.appendChild(li);
      return li;
    };
    var point = function (one, inside) {
      var on = one === quest;
      var a = link(on ? here : one.hrefs[0] || guide + '#' + one.id);
      if (on) a.setAttribute('aria-current', 'page');
      a.setAttribute('data-quest', one.id);
      if (inside) { a.appendChild(make('i')); add(a, 'dbar__quest', one.title); }
      return a;
    };
    var number = function (a, n) {
      var span = make('span', 'dbar__n', String(n + 1));
      span.setAttribute('aria-hidden', 'true');
      a.appendChild(span);
      return a;
    };
    var start = link(guide, 'dbar__start');
    if (before) start.setAttribute('aria-current', 'page');
    add(start, '', ${JSON.stringify(s.start)});
    way.stops.forEach(function (stop, n) {
      var own = way.quests.filter(function (one) { return (single ? one.id : one.stop) === stop.id; });
      if (single && own[0]) return add(number(point(own[0]), n), '', stop.name);
      var a = number(link(guide + '#' + stop.id), n);
      a.setAttribute('data-stop', stop.id);
      var li = add(a, '', stop.name);
      if (!quest || quest.stop !== stop.id) return;
      li.setAttribute('data-here', '');
      own.forEach(function (one) { point(one, true); });
    });
    var end = link(guide + '#fin', 'dbar__egg'), egg = make('img');
    egg.alt = '';
    egg.src = way.egg;
    end.appendChild(egg);
    add(end, '', ${JSON.stringify(s.end)});

    var inside = make('div', 'dbar__in'), up = link(back, 'dbar__back');
    up.appendChild(chevron('dbar__chev'));
    up.appendChild(make('span', '', way.name));
    inside.appendChild(up);
    inside.appendChild(list);
    bar.appendChild(inside);

    var trail = make('ol');
    trail.setAttribute('role', 'list');
    var stop = !single && quest && way.stops.filter(function (one) { return one.id === quest.stop; })[0];
    [['/guias-dofus', ${JSON.stringify(s.index)}], [stop ? guide : back, way.name]]
      .concat(stop ? [[back, stop.name]] : [])
      .forEach(function (crumb, n, all) {
        var li = make('li'), a = link(crumb[0]);
        if (n === all.length - 1) a.appendChild(chevron('crumbs__chev'));
        a.appendChild(d.createTextNode(crumb[1]));
        li.appendChild(a);
        trail.appendChild(li);
      });
    crumbs.appendChild(trail);

    var now = list.querySelector('[aria-current]');
    if (now && innerWidth < 1024) {
      list.scrollLeft = now.parentNode.offsetLeft - list.clientWidth / 2 + now.offsetWidth / 2;
    }
  }`)
