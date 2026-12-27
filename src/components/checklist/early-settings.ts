import { CHECKLIST_SETTINGS_KEY, PROGRESS_KEY } from '@/lib/browser-storage/keys'

/**
 * Los ajustes que cambian el primer pintado (settings.ts), en <html> antes de que se pinte la lista:
 * la lista compacta, el tamaño y si la checklist se abre en el siguiente paso. Sin esto, quien
 * vuelve vería el paso 1 y, un momento después, el suyo. El primer paso hecho basta para saber que
 * el siguiente es otro, sin el motor del progreso: el CSS enseña el esqueleto (checklist-step.css) y
 * la isla, al llegar, abre el que es. Va en línea y corre antes que ningún módulo, así que lee
 * localStorage a mano, como mode-script.ts; su catch va vacío a propósito: sin nada que leer, valen
 * los ajustes de fábrica.
 */
export const earlySettingsScript = (firstStepId: string) =>
  `(function(){var d=document.documentElement;function g(k){try{return JSON.parse(localStorage.getItem(k))||{}}catch(e){return{}}}var s=g('${CHECKLIST_SETTINGS_KEY}');if(s.list==='compact')d.setAttribute('data-ck-list',s.list);if(s.size==='1'||s.size==='3')d.setAttribute('data-ck-size',s.size);var t=(g('${PROGRESS_KEY}').steps||{})[${JSON.stringify(firstStepId).replaceAll('<', '\\u003c')}];if(s.open!=='first'&&t&&t.done===true&&!/^#paso-\\d/.test(location.hash))d.setAttribute('data-ck-opens-next','')})()`
