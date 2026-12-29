/**
 * El script de la mano de cartas, como texto (ES5, como el de la tarjeta de Torre: footer-live.ts,
 * que cuenta por qué el pie no lleva React). Recibe la escena. Si está por debajo de la pantalla,
 * guarda las cartas (data-wait) y las reparte al llegar (data-deal); el portal late mientras se
 * ve (data-seen). Con el ratón o el teclado en una carta, el zaap abre su paisaje, que se pide en
 * ese momento: dos imágenes se turnan para cruzar de uno a otro.
 */
export const handFunction = `function (scene) {
  if (!scene || typeof IntersectionObserver !== 'function') return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var list = scene.querySelector('.hand__cards');
  var trips = scene.querySelectorAll('.hand__trip');
  var map = scene.querySelector('.hand__map');
  if (!map.complete) {
    map.setAttribute('data-late', '');
    map.onload = map.onerror = function () { map.removeAttribute('data-late'); };
  }
  if (!still && scene.getBoundingClientRect().top > innerHeight) scene.setAttribute('data-wait', '');
  new IntersectionObserver(function (entries) {
    var on = entries[entries.length - 1].isIntersecting;
    scene.toggleAttribute('data-seen', on && !still);
    if (!on || !scene.hasAttribute('data-wait')) return;
    scene.removeAttribute('data-wait');
    scene.setAttribute('data-deal', '');
  }, { threshold: 0.3 }).observe(scene);

  var wanted = '';
  var turn = 0;
  var timer;
  function show(img) {
    trips.forEach(function (each) { each.toggleAttribute('data-on', each === img); });
    scene.toggleAttribute('data-away', !!img);
  }
  function travel(link) {
    var land = link.getAttribute('data-land');
    clearTimeout(timer);
    if (land === wanted) return;
    timer = setTimeout(function () {
      wanted = land;
      turn = 1 - turn;
      var img = trips[turn];
      img.srcset = link.getAttribute('data-land-set') || '';
      img.src = land;
      img.decode().then(function () { if (wanted === land) show(img); }, function () {});
    }, 90);
  }
  function home() {
    clearTimeout(timer);
    timer = setTimeout(function () { wanted = ''; show(null); }, 260);
  }
  list.addEventListener('pointerover', function (event) {
    var link = event.target.closest('a');
    if (link && event.pointerType === 'mouse') travel(link);
  });
  list.addEventListener('pointerleave', home);
  list.addEventListener('focusin', function (event) {
    if (event.target.matches(':focus-visible')) travel(event.target);
  });
  list.addEventListener('focusout', home);
}`

/** El script inline que va justo después de la escena: la encuentra como su hermana anterior. */
export const handScript = `(${handFunction})(document.currentScript && document.currentScript.previousElementSibling);`
