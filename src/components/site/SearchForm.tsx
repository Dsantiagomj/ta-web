import { SearchIcon } from './icons'
import { MAX_QUERY_LENGTH } from './search-page'
import { searchPageStrings as s } from './search-page-strings'

// No es buscar-q: ese id es el del campo del diálogo de la cabecera, que está en cada página.
const INPUT_ID = 'buscar-pagina'

/**
 * El formulario que envía lo buscado a /buscar, sin JavaScript: el de /buscar y el de la 404.
 * Una vez por página (el id del campo es fijo).
 */
export function SearchForm({ query = '' }: { query?: string }) {
  return (
    <form className="srch__f" role="search" aria-label={s.form} action="/buscar">
      <label className="srch__l" htmlFor={INPUT_ID}>
        {s.label}
      </label>
      <div className="srch__bar">
        <SearchIcon className="srch__i" />
        <input
          id={INPUT_ID}
          type="search"
          name="q"
          defaultValue={query}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={MAX_QUERY_LENGTH}
        />
        <button className="srch__b" type="submit">
          {s.submit}
        </button>
      </div>
    </form>
  )
}
