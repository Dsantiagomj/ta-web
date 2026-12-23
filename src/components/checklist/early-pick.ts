/**
 * El clic en un paso antes de que llegue la isla (checklist-ui.ts). La lista enlaza la página de
 * cada paso, para quien navega sin JavaScript; con ella, ir hasta esa página para volver sería un
 * rodeo: el clic deja `#paso-N` en la dirección, el CSS enseña el esqueleto de ese paso
 * (checklist.css, :target) y la isla lo abre al arrancar. Pasados los 12 s del esqueleto, la isla
 * ya no llega (no se pudo descargar): el enlace vuelve a llevar a la página del paso. Va en línea
 * en la página.
 */
export const earlyPickScript = `document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-pick]');if(!a||performance.now()>12e3||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||document.querySelector('.ck[data-ck-ready]'))return;e.preventDefault();location.hash='paso-'+a.dataset.pick})`
