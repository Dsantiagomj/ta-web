// Cuánto dura lo leído de Postgres con unstable_cache (AGENTS.md, Next rules, Revalidate on
// publish). Las páginas se regeneran cada día (su `revalidate`), pero regenerar solo
// lee esta caché: mientras nadie publique, la base no recibe consultas.
//
// Lo que cambia lo leído es la etiqueta, que los hooks del panel caducan al guardar. Lo que se
// escribe fuera del servidor (la importación, pnpm data:quests, pnpm seed:site-copy) no puede
// avisarle: se ve como mucho tras este tiempo, o al desplegar, que arranca con la caché vacía.
// Reiniciar no basta: la caché está en el disco del contenedor, que un reinicio conserva.

/** Un día, en segundos. */
export const DATA_CACHE_REVALIDATE = 86400
