import { ALL_CAPABILITIES, CAPABILITY_LABELS, type Capability } from './user-capabilities'

export function UserCapabilities({ value, onChange, legend = 'Funciones del usuario' }: { value: Capability[]; onChange: (value: Capability[]) => void; legend?: string }) {
  return <fieldset className="choice-group">
    <legend>{legend}</legend>
    <p className="field-help">Determinan en qué listas de candidatos aparece la persona. Aun con varias funciones, nadie puede elaborar, revisar y aprobar el mismo documento.</p>
    <div className="choice-chip-grid">
      {ALL_CAPABILITIES.map(capability => <label className="check choice-chip" key={capability}>
        <input type="checkbox" checked={value.includes(capability)} onChange={event => onChange(event.target.checked ? ALL_CAPABILITIES.filter(item => item === capability || value.includes(item)) : value.filter(item => item !== capability))} />
        {CAPABILITY_LABELS[capability]}
      </label>)}
    </div>
    {value.length === 0 && <p className="error" role="alert">Seleccione al menos una función.</p>}
  </fieldset>
}
