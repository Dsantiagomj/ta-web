import { Disclosure } from '@/components/ui/Disclosure'

import { importStrings } from './import-strings'

const s = importStrings.howTo

/** Un texto con lo que va entre «**» en negrita. */
const Rich = ({ children }: { children: string }) =>
  children.split('**').map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part))

/** Cómo hacer las capturas: tres pasos y lo que ahorra trabajo. */
export function HowTo() {
  return (
    <section className="imp-how" aria-labelledby="imp-how-h">
      <h2 className="imp-h" id="imp-how-h">
        {s.title}
      </h2>
      <ol className="imp-how__steps">
        {s.steps.map((step) => (
          <li key={step}>
            <span>
              <Rich>{step}</Rich>
            </span>
          </li>
        ))}
      </ol>
      <Disclosure
        className="imp-how__fewer"
        summaryClassName="imp-how__more"
        summary={<span>{s.fewer}</span>}
      >
        <ul>
          {s.fewerTips.map((tip) => (
            <li key={tip}>
              <Rich>{tip}</Rich>
            </li>
          ))}
        </ul>
      </Disclosure>
    </section>
  )
}
