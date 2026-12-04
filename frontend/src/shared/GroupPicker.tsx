import { useState } from 'react'
import { groupTypeLabels, type Group } from './api'
import { Icon, type IconName } from './Icon'
import './choice-picker.css'

const sectionLabels: Record<string, string> = { COMMISSION: 'Comisiones', CLUB: 'Clubes', UNIT: 'Unidades académicas', OTHER: 'Otros' }
const sectionIcons: Record<string, IconName> = { COMMISSION: 'users', CLUB: 'flag', UNIT: 'building', OTHER: 'briefcase' }

/** Searchable institutional group chooser, grouped by group type. */
export function GroupPicker({ groups, hint, disabled, onChoose }: { groups: Group[]; hint: string; disabled?: boolean; onChoose: (id: string) => void }) {
  const [search, setSearch] = useState('')
  const query = search.trim().toLocaleLowerCase('es')
  const visible = groups.filter(g => g.name.toLocaleLowerCase('es').includes(query))
  const sections = Object.entries(sectionLabels)
    .map(([kind, label]) => ({ kind, label, items: visible.filter(g => kind === 'OTHER' ? !(g.group_type in sectionLabels) || g.group_type === 'OTHER' : g.group_type === kind) }))
    .filter(section => section.items.length > 0)
  return <div className="choice-picker group-picker">
    <div className="group-picker-search"><label>Buscar grupo<input type="search" value={search} maxLength={160} onChange={e => setSearch(e.currentTarget.value)} placeholder="Nombre de la comisión, club o unidad" /></label><p className="field-help">{hint}</p></div>
    <div role="list" aria-label="Grupos institucionales">{sections.map(section => <section role="listitem" key={section.kind} className="group-picker-section" aria-label={section.label}>
      <h4><Icon name={sectionIcons[section.kind]} size={16} />{section.label}<span className="group-picker-count">{section.items.length}</span></h4>
      <ul>{section.items.map(g => <li key={g.id}><button type="button" className="choice-option" disabled={disabled} onClick={() => onChoose(g.id)}><strong>{g.name}</strong><small>{(groupTypeLabels[g.group_type] ?? g.group_type) + (g.active ? '' : ' · Inactivo')}</small><Icon name="arrow" size={18} /></button></li>)}</ul>
    </section>)}</div>
    {sections.length === 0 && <p className="empty-state">Ningún grupo coincide con la búsqueda.</p>}
  </div>
}
