// Textos de la pestaña Perfil de /cuenta. Los errores de /api/auth/* que ya conocen las
// pantallas de /entrar salen de `auth-strings.ts` (vía `messageFor`); aquí van los de Perfil.
export const perfilStrings = {
  nameHeading: 'Tú',
  nameLabel: 'Nombre visible',
  nameHint: 'Hasta 40 caracteres.',
  nameSave: 'Guardar',
  nameSaving: 'Guardando…',
  nameSaved: 'Nombre guardado.',
  nameEmpty: 'Escribe un nombre.',
  nameTooLong: 'El nombre admite 40 caracteres como máximo.',

  accessHeading: 'Acceso',
  emailLabel: 'Correo',
  emailVerified: 'Verificado',
  emailChange: 'Cambiar correo',
  emailNewLabel: 'Correo nuevo',
  emailHint:
    'Te enviamos un enlace a tu correo de ahora; al abrirlo, mandamos otro a la dirección nueva. Hasta confirmar los dos, tu correo sigue siendo el de ahora.',
  emailSend: 'Enviar enlace',
  emailSending: 'Enviando…',
  emailSame: 'Ese ya es tu correo. Escribe otro.',
  emailPending: (current: string, next: string) =>
    `Te hemos enviado un enlace a tu correo de ahora, ${current}. Ábrelo para confirmar el cambio; después te escribiremos a ${next} para que lo confirmes también. Tu correo no cambia hasta entonces.`,

  passwordLabel: 'Contraseña',
  passwordNote: 'Al cambiarla cerramos tus sesiones en los demás dispositivos.',
  passwordChange: 'Cambiar contraseña',
  passwordCurrent: 'Contraseña actual',
  passwordNew: 'Contraseña nueva',
  passwordHint: 'Al menos 10 caracteres.',
  passwordSave: 'Guardar contraseña',
  passwordSaving: 'Guardando…',
  passwordCurrentEmpty: 'Escribe tu contraseña actual.',
  passwordCurrentWrong: 'La contraseña actual no es correcta.',
  passwordTooShort: 'La contraseña nueva necesita al menos 10 caracteres.',
  passwordSameAsOld: 'La contraseña nueva tiene que ser distinta de la actual.',
  passwordSaved: 'Contraseña cambiada. Hemos cerrado tus sesiones en los demás dispositivos.',
  passwordSocialOnly: (providers: string) =>
    `Entras con ${providers}, así que esta cuenta no tiene contraseña.`,
  passwordSocialFallback: 'un proveedor',
  accountsLoading: 'Cargando…',
  accountsFailed: 'No hemos podido cargar tus formas de entrar.',
  accountsRetry: 'Reintentar',

  linkedHeading: 'Cuentas vinculadas',
  linkedLead:
    'Vincula otra forma de entrar mientras tienes la sesión abierta. Solo la usamos para que entres, nunca publicamos nada.',
  linkedYes: 'Vinculada',
  linkedNo: 'Sin vincular',
  link: (provider: string) => `Vincular ${provider}`,
  linking: 'Abriendo…',
  unlink: 'Desvincular',
  unlinking: 'Quitando…',
  unlinkLast: 'Es tu única forma de entrar. Vincula otra antes de desvincularla.',
  unlinked: (provider: string) => `${provider} desvinculada.`,
  linkFailedReturn: {
    account_already_linked_to_different_user:
      'Esa cuenta ya está vinculada a otro miembro. Usa otra.',
    email_does_not_match:
      'El correo de esa cuenta no es el de la tuya. Vincula una cuenta con el mismo correo.',
    email_not_verified:
      'Ese proveedor no tiene el correo verificado, así que no se puede vincular.',
  } as Record<string, string>,
  unlinkNotFresh:
    'Por seguridad, quitar una forma de entrar pide haber entrado hace poco. Cierra sesión, vuelve a entrar e inténtalo otra vez.',
  linkFailedGeneric: 'No hemos podido vincular esa cuenta. Inténtalo otra vez.',
} as const

/** Los códigos de /api/auth/* que Perfil traduce a su manera (el resto, por `messageFor`). */
export const perfilErrorByCode: Record<string, string> = {
  INVALID_PASSWORD: perfilStrings.passwordCurrentWrong,
  EMAIL_CAN_NOT_BE_UPDATED: perfilStrings.emailSame,
  SESSION_NOT_FRESH: perfilStrings.unlinkNotFresh,
  FAILED_TO_UNLINK_LAST_ACCOUNT: perfilStrings.unlinkLast,
}
