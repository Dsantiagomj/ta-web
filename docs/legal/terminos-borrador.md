# Terms of use (accounts): draft for Torre and Daniel

**Status: published on 2026-12-12. The quest-comments clauses (section 5, task CMT-5) were published on 2026-12-13.** Checked against the code on 2026-12-12. Not legal advice. A quick check by the gestor is recommended (T0.2), and a lawyer's review if the business grows.

Task LEGAL-2 of `cuentas-premium`. Target: the Payload page with slug `terminos`, which the sign-up acceptance line (LEGAL-3) links to. It points to the privacy policy page, slug `politica-de-privacidad` (LEGAL-1). Everything below the horizontal rule is the page copy, in Spanish. Publish it together with the privacy policy and the cookie policy (`politica-de-cookies-borrador.md`) before accounts open to testers (beta gate). Once a published page has the slug `terminos`, the sign-in and sign-up screens link «los términos» to it on their own (`signUpLegalLinks` in `src/components/site/nav.ts`); until then that text has no link. The footer lists only the legal notice, cookies and privacy; adding the terms there is a small code change.

Premium and payments are on hold since 2026-12-11, so this version covers the site and member accounts only. The subscription draft (Premium, renewal, withdrawal, refunds) is kept in `terminos-suscripcion-borrador.md` and comes back when the hold lifts. Quest comments (Wave E) add section 5 and touch sections 2, 6 and 9 (task CMT-5). Sections from 5 on shift by one; nothing links to section numbers.

**Approved by the owner on 2026-12-30:** the section «Premium por donar en Ko-fi», without a number so the ones after it keep theirs. The migration `20261230_150000_legal_texts_support` publishes it with the release that carries the donations. The same day the owner corrected the minimum to 4 euros (it was 3,99 dollars or euros); `20261230_200000_legal_texts_support_minimum` publishes that.

**Approved by the owner on 2027-01-02:** the days by amount in that section. `20270102_170000_legal_texts_support_tiers` publishes them.

## Note for Torre

### Published values

Published on 2026-12-12 by Daniel's session, with the contact address torrentearcano@gmail.com and Torre's full name as controller (taken from his panel account; it stays as `[NOMBRE DE TORRE]` here because the repository is public). No NIF or postal address is published, as on the earlier legal pages.

The notice period for changes to the terms is 15 days.

### Open decisions (none blocks publishing)

1. **Jurisdiction.** The text uses Spanish law and the courts of the consumer's domicile, which is the safe default for consumers in Spain and the EU. Members outside the EU keep their local consumer rights.
2. **Sign-up with Google or Discord.** These members never tick the acceptance checkbox. The sign-in and sign-up screens show «Al continuar con Google o Discord aceptas los términos y la política de privacidad.» next to those buttons (`socialConsent` in `entrar-strings.ts`); the intro below says the same. This is the usual practice.
3. **Dofus and Ankama.** The text says the site is unofficial and Dofus belongs to Ankama. When Premium comes back, check that Ankama's fan-site policy allows paid features that use its names and images.

### Claims not grounded in code

- Spanish consumer-law details are summarized in plain words and not checked by a lawyer.

---

# Términos de uso

**Última actualización: 12 de diciembre de 2026**

Estas condiciones regulan el uso de torrentearcano.com y de las cuentas de miembro. Están escritas para que se entiendan sin conocimientos legales. Al crear una cuenta, también si entras con Google o Discord, aceptas estas condiciones. Si solo lees las guías, no necesitas aceptar nada.

## 1. Quién está detrás del sitio

- **Titular:** [NOMBRE DE TORRE] (Torrente Arcano).
- **Contacto:** torrentearcano@gmail.com.
- **Sitio:** torrentearcano.com.

## 2. Qué es Torrente Arcano

Torrente Arcano es un sitio de guías de Dofus en español, hecho por Torre y por quienes lo ayudan.

- **Gratis, sin cuenta:** las guías, las checklists y el resto del contenido público.
- **Con cuenta (gratis):** guardar tu progreso en la nube, sincronizarlo entre dispositivos, ponerle nombre a tu personaje y comentar en las guías.

**Sitio no oficial.** Torrente Arcano no está afiliado a Ankama ni lo respalda. Dofus es una marca de Ankama. Los nombres, las imágenes y los datos del juego pertenecen a sus dueños y se usan para explicar el juego.

## 3. Tu cuenta

- **Edad mínima: 14 años.** Si eres menor de esa edad, no puedes crear una cuenta. Si descubrimos una, la cerramos.
- **Una persona, una cuenta.** No compartas tu cuenta ni la vendas.
- **Datos ciertos.** Usa un correo tuyo y que puedas leer. Lo necesitamos para verificarte y para recuperar tu cuenta.
- **Tus credenciales.** Cuida tu clave y las cuentas de Google o Discord con las que entras. Lo que ocurra con tu cuenta por no cuidarlas es responsabilidad tuya. Si crees que alguien entró, cambia tu clave y escríbenos.

## 4. Uso aceptable

Puedes usar el sitio para tu propio uso personal. No puedes:

- intentar entrar a cuentas ajenas, ni probar o saltarte las medidas de seguridad;
- sobrecargar el sitio, ni usar bots o programas para extraer contenido de forma masiva;
- crear cuentas falsas o en masa, ni eludir los límites de uso;
- usar el sitio para algo ilegal ni para molestar a otras personas.

## 5. Comentarios

Puedes comentar en las guías con tu cuenta. Los comentarios son públicos y se muestran con el nombre de tu personaje principal (ver la [política de privacidad](/politica-de-privacidad)).

- **Eres responsable de lo que escribes.** Escribe sobre la guía y el juego, con respeto.
- **No se permite:** insultar, acosar o amenazar; el contenido sexual, violento o que discrimine; el spam y la publicidad; los enlaces a trampas, bots o venta de cuentas u objetos; los datos personales de otras personas; hacerse pasar por otra persona; y cualquier contenido ilegal o que infrinja derechos de otros.
- **Límites.** Un comentario tiene un máximo de 1000 caracteres de texto. Puedes publicar hasta 5 por hora. Puedes editar un comentario durante 15 minutos después de publicarlo y borrarlo cuando quieras.
- **Reportes.** Si un comentario incumple estas normas, usa «Reportar». Si crees que es ilegal, también puedes escribirnos a torrentearcano@gmail.com.
- **Moderación.** Los comentarios se publican al momento y se revisan después. Cuando un comentario recibe tres reportes se oculta hasta que un moderador lo revisa. Los moderadores pueden ocultar o borrar comentarios que incumplan estas normas y bloquear la cuenta que los escribe para que no pueda volver a comentar.
- **Si no estás de acuerdo** con que ocultemos o borremos un comentario tuyo, o con un bloqueo, escríbenos y lo revisaremos.

## 6. Contenido y propiedad intelectual

- Las guías, textos, ilustraciones propias, estructura y diseño del sitio son de Torre y de sus autores. Puedes consultarlas y enlazarlas. No puedes copiarlas ni redistribuirlas sin permiso por escrito, salvo citas breves con enlace al sitio.
- Lo que tú guardas en tu cuenta (tu progreso y el nombre de tu personaje) es tuyo. Nos das permiso para guardarlo y mostrártelo, solo para dar el servicio.
- Tus comentarios también son tuyos. Al publicarlos nos das permiso, gratis y sin exclusiva, para guardarlos y mostrarlos en el sitio mientras no los borres.
- Los elementos de Dofus pertenecen a Ankama, como dice el apartado 2.

## 7. Disponibilidad del servicio

Hacemos lo posible por tener el sitio siempre disponible, pero no garantizamos que funcione sin interrupciones ni errores. Puede haber paradas por mantenimiento, fallos de proveedores o causas ajenas a nosotros. Las guías se basan en el juego, que cambia: pueden quedar desactualizadas, y no garantizamos que sean exactas en todo momento.

## Premium por donar en Ko-fi

- **Qué da Premium.** Una donación en Ko-fi da Premium según su importe: 30 días desde 4 euros, 3 meses (90 días) desde 10, 6 meses (180 días) desde 19 y 12 meses (365 días) desde 36. Si lo que sobra llega a otro de esos importes, también suma: 14 euros dan 120 días. Las cuotas de una membresía de Ko-fi cuentan igual. Las donaciones más pequeñas se agradecen igual, pero no dan Premium ni se suman entre sí.
- **Cómo se cuentan los días.** Los días de cada donación se suman a los que te quedan. Premium no se renueva solo desde esta web: cuando se acaban los días, tu cuenta vuelve a ser gratis y conservas tu progreso.
- **De quién es cada donación.** Lo sabemos por tu código en el mensaje o por el correo de tu cuenta. Si donaste y no te llegó Premium, escríbenos antes de 90 días a torrentearcano@gmail.com.
- **Pagos y devoluciones.** El pago lo gestiona Ko-fi con sus propias condiciones, y una membresía se cancela allí. Si te devuelven un pago, podemos retirar los días que dio.

## 8. Cambios en el servicio

Podemos añadir, cambiar o quitar funciones. Si un cambio afecta a lo que guardas en tu cuenta, te avisaremos antes.

## 9. Terminar tu cuenta

**Por ti.** Puedes cerrar tu cuenta cuando quieras, desde la sección Privacidad de tu cuenta o escribiéndonos. Tus datos se tratan según la [política de privacidad](/politica-de-privacidad): los borramos en los plazos que ahí se indican.

**Por nosotros.** Podemos suspender o cerrar una cuenta si:

- incumples estas condiciones (apartados 3, 4 y 5);
- hay un uso que daña el sitio, a otras personas o a nuestros proveedores;
- vemos señales de fraude;
- hay una obligación legal que nos obliga a hacerlo.

Si el problema son solo tus comentarios, podemos bloquearte para comentar sin cerrar la cuenta.

Antes de cerrar, te avisaremos por correo y te daremos la oportunidad de responder, salvo que haya un riesgo para el sitio o para otras personas.

## 10. Tus datos

Cómo tratamos tus datos está en la [política de privacidad](/politica-de-privacidad). Allí puedes ver qué guardamos, con quién lo compartimos, cuánto tiempo y cómo ejercer tus derechos.

## 11. Responsabilidad

El sitio se ofrece como es: guías de ayuda para un juego, sin garantía de resultados dentro de él. En lo que permite la ley, no respondemos de daños indirectos ni de pérdidas de ganancias o de datos.

Esto **no limita** los derechos que la ley te da como consumidor, ni nuestra responsabilidad por dolo, por negligencia grave o por lo que la ley no permita limitar.

## 12. Cambios en estos términos

Si cambiamos algo importante, te lo avisaremos en el sitio o por correo, con **15 días** de antelación cuando sea posible, antes de que el cambio se aplique. Si no estás de acuerdo, puedes cerrar tu cuenta antes de esa fecha. Si sigues usando el sitio después, entendemos que aceptas el cambio. La fecha de arriba indica la última revisión.

## 13. Ley aplicable y jurisdicción

Estas condiciones se rigen por la ley española. Si eres consumidor, puedes acudir a los juzgados y tribunales de tu domicilio, y mantienes los derechos que te dé la ley de tu país de residencia. Antes de ir a juicio, escríbenos a torrentearcano@gmail.com: casi siempre se resuelve hablando.

## 14. Contacto

Para dudas o reclamaciones: torrentearcano@gmail.com.
