import { Icon } from './Icon'
import './choice-picker.css'

export interface Choice { id: string; title: string; detail?: string }

export function ChoicePicker({ hint, choices, disabled, label, onChoose }: { hint: string; choices: Choice[]; disabled?: boolean; label: string; onChoose: (id: string) => void }) {
  return <div className="choice-picker">
    <p className="field-help">{hint}</p>
    <ul aria-label={label}>{choices.map(choice => <li key={choice.id}><button type="button" className="choice-option" disabled={disabled} onClick={() => onChoose(choice.id)}><strong>{choice.title}</strong>{choice.detail && <small>{choice.detail}</small>}<Icon name="arrow" size={16} /></button></li>)}</ul>
  </div>
}
