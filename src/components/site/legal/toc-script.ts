/**
 * Marca en «En esta página» el apartado que se lee: el último cuyo título ya pasó por arriba. En
 * línea y en ES5, como el de la tarjeta de Torre (footer-live.ts): las páginas de /<slug> van
 * justas de JavaScript. Sin él, el índice son sus enlaces.
 */
export const tocFunction = `function (nav) {
  if (!nav) return;
  var links = nav.querySelectorAll('a'), on = null, waiting = false;
  function mark() {
    waiting = false;
    var now = links[0], i, title;
    for (i = 0; i < links.length; i++) {
      title = document.getElementById(links[i].getAttribute('href').slice(1));
      if (title && title.getBoundingClientRect().top < 140) now = links[i];
    }
    if (now === on) return;
    if (on) on.removeAttribute('aria-current');
    if (now) now.setAttribute('aria-current', 'location');
    on = now;
  }
  addEventListener('scroll', function () {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(mark);
  }, { passive: true });
  mark();
}`

export const tocScript = `(${tocFunction})(document.currentScript && document.currentScript.parentNode);`
