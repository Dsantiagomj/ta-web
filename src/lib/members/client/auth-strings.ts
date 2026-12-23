// Los textos de los errores de /api/auth/*. Un solo sitio: las pantallas de /entrar los
// muestran tal cual y no inventan los suyos. Sin cifras ni promesas de lo que no existe.
export const authStrings = {
  invalidCredentials:
    'No hemos podido entrar. El correo o la contraseña no coinciden; revísalos e inténtalo otra vez.',
  emailNotVerified:
    'Todavía no has verificado tu correo. Abre el enlace que te enviamos o pide uno nuevo.',
  passwordTooShort: 'La contraseña es demasiado corta. Usa al menos 10 caracteres.',
  passwordTooLong: 'La contraseña es demasiado larga. Acórtala e inténtalo otra vez.',
  passwordPwned:
    'Esa contraseña aparece en filtraciones de datos conocidas. Elige otra que no uses en ningún sitio más.',
  userExists: 'Ya existe una cuenta con ese correo. Prueba a entrar o a recuperar tu contraseña.',
  invalidEmail: 'Ese correo no parece válido. Revísalo e inténtalo otra vez.',
  signUpClosed:
    'Por hoy ya no podemos crear más cuentas con correo y contraseña. Puedes crear la tuya con Google o Discord, o volver a intentarlo mañana.',
  deviceLimit:
    'Desde este navegador ya se han hecho varios registros hace poco, así que no podemos crear otra cuenta. Entra con una de las que ya tienes.',
  memberBlocked: 'Esta cuenta está bloqueada y no puede entrar.',
  termsNotAccepted:
    'Para crear tu cuenta marca que aceptas los términos y la política de privacidad.',
  betaSuffix: ' Estamos en una beta cerrada: solo entran las personas invitadas.',
  invalidName:
    'El nombre no vale: usa de 1 a 40 caracteres visibles, sin saltos de línea ni caracteres de control.',
  betaClosed:
    'Tu correo está verificado, pero ahora mismo solo entran las personas invitadas a la beta cerrada.',
  invalidToken: 'Este enlace ya no sirve. Pide uno nuevo y ábrelo antes de que caduque.',
  captchaFailed:
    'No hemos podido comprobar que eres una persona. Recarga la página e inténtalo otra vez.',
  rateLimited: 'Demasiados intentos seguidos. Espera un momento e inténtalo otra vez.',
  generic: 'Algo ha fallado de nuestro lado. Inténtalo otra vez en un momento.',
} as const
