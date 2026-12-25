// Al tocar una fila del ejemplo (`data-post`), enseña lo suyo (`data-sample`). Va escrito en la página,
// como el del modo claro (mode-script.ts): responde desde el primer pintado y no suma ningún archivo a
// una página que va cerca de su tope. No corre al navegar sin recargar; aquí se llega siempre con `<a>`.
// Las filas y lo que abren las pinta el servidor y no cambian más: basta con mover sus atributos.
export const sampleFunction = `function (panes) {
  if (!panes) return;
  var each = function (selector, run) { Array.prototype.forEach.call(panes.querySelectorAll(selector), run); };
  panes.addEventListener('click', function (event) {
    var button = event.target.closest('button');
    var row = button && button.closest('[data-post]');
    if (!row) return;
    each('[data-post]', function (one) {
      one.toggleAttribute('data-open', one === row);
      var its = one.querySelector('button');
      if (one === row) its.setAttribute('aria-current', 'true');
      else its.removeAttribute('aria-current');
    });
    each('[data-sample]', function (one) {
      one.hidden = one.getAttribute('data-sample') !== row.getAttribute('data-post');
      if (one.hidden) return;
      one.querySelector('.tb-th__t').focus({ preventScroll: true });
      one.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        block: 'nearest'
      });
    });
  });
}`

/** El script que va justo después del ejemplo: lo encuentra como su hermano anterior. */
export const sampleScript = `(${sampleFunction})(document.currentScript && document.currentScript.previousElementSibling);`
