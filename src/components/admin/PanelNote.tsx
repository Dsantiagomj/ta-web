/**
 * Una nota que explica una vez lo que vale para toda una parte del formulario, como «Todo esto
 * lo trae DofusDB» (odd/tasks/panel-escritura.md, S2), en lugar de repetirlo en cada campo. Va
 * como campo `ui` y no guarda nada.
 */
export function PanelNote({ title, text }: { title: string; text?: string }) {
  return (
    <div className="ta-note" role="note">
      <strong>{title}</strong>
      {text ? ` ${text}` : null}
    </div>
  )
}
