import { confirmAction } from '../shared/confirm-action'
import { ActionForm } from '../shared/ActionForm'
import { Toast } from '../shared/Toast'
import { useEffect, useState } from 'react'
import { api, groupTypeLabels, type Group, type User } from '../shared/api'
import { Icon, type IconName } from '../shared/Icon'
import '../shared/choice-picker.css'
import './workflow-admin.css'

interface Stage { positionLabel?: string; positionId?: string | null; id: string; label: string; action: string; recipientKind: string; assigneeIds: string[]; groupRole: string | null; recipientLabel: string; requiresSignature: boolean }
interface Definition { name: string; stages: Stage[]; requiresQuipux?: boolean; completionStatus?: 'APPROVED' | 'VALIDATED' }
interface Revision { id: string; revisionNumber: number; definition: Definition; configuredBy: string; configuredAt: string }
interface State { rowVersion: number; groupActive: boolean; draft: Definition; current: Revision | null; revisions: Revision[]; blockers: string[] }
interface Position { id: string; code: string; name: string; active: boolean }
type TemplateKind = 'APPROVAL' | 'VALIDATION'

const ACTION_VERBS: Record<string, string> = { REVIEW: 'revisar', VALIDATE: 'validar', APPROVE: 'aprobar' }
/** Accounts without explicit capability flags keep every function. */
function capable(user: User, action: string) {
  return (action === 'APPROVE' ? user.can_approve : action === 'VALIDATE' ? user.can_validate : user.can_review) !== false
}

/** Starting points from the 2026 meetings; participants stay empty because the official reviewer/approver matrix is pending. */
function templateDefinition(kind: TemplateKind, positions: Position[], name: string): Definition {
  const stage = (label: string, action: string, positionCode?: string): Stage => {
    const position = positions.find(p => p.active && p.code === positionCode)
    return { id: crypto.randomUUID(), label, action, recipientKind: position ? 'POSITION' : 'PERSON', positionId: position?.id ?? null, positionLabel: position?.name ?? '', assigneeIds: [], groupRole: null, recipientLabel: '', requiresSignature: true }
  }
  return kind === 'VALIDATION'
    ? { name: name || 'Validación interna para trámite externo', completionStatus: 'VALIDATED', requiresQuipux: false, stages: [stage('Validación', 'VALIDATE', 'SUBDEAN')] }
    : { name: name || 'Revisión y aprobación interna', completionStatus: 'APPROVED', requiresQuipux: false, stages: [stage('Revisión', 'REVIEW'), stage('Aprobación', 'APPROVE')] }
}

const groupSectionLabels: Record<string, string> = { COMMISSION: 'Comisiones', CLUB: 'Clubes', UNIT: 'Unidades académicas', OTHER: 'Otros' }
const groupSectionIcons: Record<string, IconName> = { COMMISSION: 'users', CLUB: 'flag', UNIT: 'building', OTHER: 'briefcase' }

export function WorkflowAdministration({ groups, users, suggestedQuery, onDirtyChange }: { groups: Group[]; users: User[]; suggestedQuery: string; onDirtyChange: (dirty: boolean) => void }) {
  const [groupSearch, setGroupSearch] = useState('')
  const [group, setGroup] = useState(''); const [type, setType] = useState('T1'); const [state, setState] = useState<State | null>(null)
  const [draft, setDraft] = useState<Definition>({ name: '', stages: [] }); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false), [refresh, setRefresh] = useState(0)
  const [revision, setRevision] = useState<Revision | null>(null)
  const [positions, setPositions] = useState<Position[]>([])
  useEffect(() => { let active = true; api<Position[]>('/admin/positions').then(p => { if (active) setPositions(p) }).catch(e => { if (active) setError(e.message) }); return () => { active = false } }, [])
  const [search, setSearch] = useState(''); const [page, setPage] = useState(0); const [options, setOptions] = useState<{ items: User[]; total: number }>({ items: [], total: 0 })
  const [cachedUsers, setKnown] = useState<Record<string, User>>({})
  const known = { ...cachedUsers, ...Object.fromEntries(users.map(u => [u.id, u])) }
  const [previousSuggestion, setPreviousSuggestion] = useState(suggestedQuery)
  if (previousSuggestion !== suggestedQuery) { setPreviousSuggestion(suggestedQuery); setSearch(suggestedQuery); setPage(0) }
  useEffect(() => { let active = true; if (group) api<{ items: User[]; total: number }>('/admin/users/directory?' + new URLSearchParams({ query: search, page: String(page), size: '20', active: 'true' })).then(data => { if (active) { setOptions(data); setKnown(previous => ({ ...previous, ...Object.fromEntries(data.items.map(u => [u.id, u])) })) } }).catch(e => { if (active) setError(e.message) }); return () => { active = false } }, [search, page, group])
  const path = '/admin/groups/' + group + '/workflows/' + type
  const dirty = state !== null && JSON.stringify(draft) !== JSON.stringify(state.draft)
  useEffect(() => { onDirtyChange(dirty); const prevent = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }; window.addEventListener('beforeunload', prevent); return () => { window.removeEventListener('beforeunload', prevent); onDirtyChange(false) } }, [dirty, onDirtyChange])
  useEffect(() => { let active = true; if (group) api<State>(path).then(s => { if (active) { setState(s); setDraft(s.draft); setRevision(null); setLoadFailed(false) } }).catch(e => { if (active) { setError(e.message); setLoadFailed(true) } }); return () => { active = false } }, [group, path, refresh])
  async function choose(nextGroup: string, nextType: string) { if (!dirty || (await confirmAction('¿Descartar los cambios del flujo sin guardar?'))) { setGroup(nextGroup); setType(nextType); setState(null); setLoadFailed(false); setError(''); setNotice(''); setRevision(null) } }
  function change(id: string, values: Partial<Stage>) { setDraft(d => ({ ...d, stages: d.stages.map(s => s.id === id ? { ...s, ...values } : s) })); setNotice('') }
  async function applyTemplate(kind: TemplateKind) {
    if (draft.stages.length > 0 && !(await confirmAction('La plantilla reemplazará las etapas del borrador. ¿Desea continuar?'))) return
    setDraft(d => templateDefinition(kind, positions, d.name)); setNotice('')
  }
  function move(index: number, delta: number) { setDraft(d => { const stages = [...d.stages]; [stages[index], stages[index + delta]] = [stages[index + delta], stages[index]]; return { ...d, stages } }) }
  async function operation(suffix: string, method: string, body?: unknown) {
    setBusy(true); setError(''); setNotice('')
    try { const saved = await api<State>(path + suffix, method, body); setState(saved); setDraft(saved.draft); setNotice('Configuración guardada.'); setRevision(null) }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar el flujo.') } finally { setBusy(false) }
  }
  const query = groupSearch.trim().toLocaleLowerCase('es')
  const visibleGroups = groups.filter(g => g.name.toLocaleLowerCase('es').includes(query))
  const groupSections = Object.entries(groupSectionLabels).map(([kind, label]) => ({ kind, label, items: visibleGroups.filter(g => (kind === 'OTHER' ? !(g.group_type in groupSectionLabels) || g.group_type === 'OTHER' : g.group_type === kind)) })).filter(section => section.items.length > 0)
  const selectedGroup = groups.find(g => g.id === group)
  return <section className="card workflow-admin">
    <div className="section-heading">
      <span className="section-icon" aria-hidden="true"><Icon name="route" /></span>
      <div>
        <span className="section-kicker">GESTIÓN DE PROCESOS</span>
        <h3>Revisores, validadores y aprobadores</h3>
        {selectedGroup && <div className="plan-header-title-row workflow-group-title"><button type="button" className="plan-back-btn" disabled={busy} title="Volver a los grupos" aria-label="Volver a los grupos" onClick={() => void choose('', type)}><Icon name="arrowLeft" size={20} /><span className="sr-only">Volver a los grupos</span></button><strong>{selectedGroup.name}</strong></div>}
        <p className="muted">Cambiar una configuración no modifica las asignaciones de períodos ya activados ni los PDFs históricos.</p>
      </div>
    </div>
    <div className="filter-toolbar workflow-filters">
      <div className="grid">
        <label>Grupo del flujo<select value={group} disabled={busy} onChange={e => choose(e.target.value, type)}><option value="">Seleccione</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        <label>Tipo documental del flujo<select value={type} disabled={busy} onChange={e => choose(group, e.target.value)}><option value="T1">Plan T1</option><option value="T2">Informe T2</option><option value="T3">Informe de ejecución</option></select></label>
      </div>
    </div>
    {error && <Toast message={error} />}{notice && <Toast tone="success" message={notice} />}
    {!group && <div className="choice-picker workflow-group-picker">
      <div className="workflow-group-search"><label>Buscar grupo<input type="search" value={groupSearch} maxLength={160} onChange={e => setGroupSearch(e.currentTarget.value)} placeholder="Nombre de la comisión, club o unidad" /></label><p className="field-help">Elija el grupo cuyo flujo desea consultar o configurar. El tipo documental puede cambiarse arriba.</p></div>
      <div role="list" aria-label="Grupos institucionales">{groupSections.map(section => <section role="listitem" key={section.kind} className="workflow-group-section" aria-label={section.label}>
        <h4><Icon name={groupSectionIcons[section.kind]} size={16} />{section.label}<span className="workflow-group-count">{section.items.length}</span></h4>
        <ul>{section.items.map(g => <li key={g.id}><button type="button" className="choice-option" disabled={busy} onClick={() => void choose(g.id, type)}><strong>{g.name}</strong><small>{(groupTypeLabels[g.group_type] ?? g.group_type) + (g.active ? '' : ' · Inactivo')}</small><Icon name="arrow" size={18} /></button></li>)}</ul>
      </section>)}</div>
      {groupSections.length === 0 && <p className="empty-state">Ningún grupo coincide con la búsqueda.</p>}
    </div>}
    {group && !state && (loadFailed ? <div className="empty-state"><p>No se pudo cargar la configuración del flujo.</p><button type="button" className="secondary" onClick={() => { setLoadFailed(false); setError(''); setRefresh(n => n + 1) }}>Reintentar configuración del flujo</button></div> : <p role="status">Cargando flujo…</p>)}
    {state && <>
      <div className="workflow-status-card">
        <div className="workflow-status-head"><span className="section-kicker">CONFIGURACIÓN VIGENTE</span><p className="workflow-status-badge">{state.current ? 'Revisión de configuración vigente: ' + state.current.revisionNumber : 'Sin configuración vigente.'}</p></div>
        <p className="field-help workflow-end">{state.current?.definition.completionStatus === 'VALIDATED' ? 'Termina en validación interna; la aprobación se tramita fuera del sistema.' : 'Termina en aprobación interna.'}</p><ol className="workflow-steps" aria-label="Orden de participantes">{state.current?.definition.stages.map(stage => <li key={stage.id}><strong>{stage.label}</strong><span className="status-badge">{stage.action === 'APPROVE' ? 'Aprobación' : stage.action === 'VALIDATE' ? 'Validación' : 'Revisión'}</span><span className="workflow-step-who">{stage.recipientKind === 'POSITION' ? positions.find(p => p.id === stage.positionId)?.name ?? 'Cargo institucional' : stage.recipientKind === 'GROUP_ROLE' ? stage.groupRole === 'COORDINATOR' ? 'Coordinación del grupo' : 'Integrantes del grupo' : stage.recipientKind === 'COLLEGIATE' ? stage.recipientLabel : stage.assigneeIds.map(id => known[id]?.display_name ?? 'Participante asignado').join(', ')}</span></li>)}</ol>
        {!state.groupActive && <p className="muted" style={{ margin: 0 }}>Grupo inactivo: configuración de solo lectura.</p>}
      </div>
      <div className="filter-toolbar" style={{ margin: '16px 0' }}>
        <label>Buscar participantes del flujo<input maxLength={200} value={search} onChange={e => { setSearch(e.currentTarget.value); setOptions({ items: [], total: 0 }); setPage(0) }} /></label>
        <p style={{ margin: '8px 0 0' }}>{options.total} participantes activos coinciden.</p>
      </div>
      <div className="pagination">
        <button className="secondary" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Participantes anteriores</button>
        <button className="secondary" disabled={(page + 1) * 20 >= options.total} onClick={() => setPage(p => p + 1)}>Participantes siguientes</button>
      </div>
      <ActionForm label="Editar flujo" icon="edit" dirty={dirty} disabled={busy || !state.groupActive} onCancel={() => setDraft(state.draft)}>
        <form onSubmit={e => { e.preventDefault(); void operation('', 'PUT', { rowVersion: state.rowVersion, definition: draft }) }}>
          <fieldset disabled={busy || !state.groupActive}>
            <div className="workflow-template-picker" role="group" aria-labelledby="workflow-template-title">
              <span id="workflow-template-title" className="section-kicker">PLANTILLAS DE PARTIDA</span>
              <p className="field-help">Cargan el resultado y las etapas habituales. Después complete los participantes de cada etapa y guarde el borrador.</p>
              <div className="workflow-template-options">
                <button type="button" className="secondary" onClick={() => void applyTemplate('APPROVAL')}><strong>Comisión — aprobación interna</strong><span>Revisión y Aprobación dentro del sistema.</span></button>
                <button type="button" className="secondary" onClick={() => void applyTemplate('VALIDATION')}><strong>Coordinación — validación para trámite externo</strong><span>Una Validación interna; la aprobación ocurre fuera del sistema.</span></button>
              </div>
            </div>
            <label>Resultado del trámite interno<select value={draft.completionStatus ?? 'APPROVED'} onChange={e => setDraft(d => ({ ...d, completionStatus: e.target.value as 'APPROVED' | 'VALIDATED', requiresQuipux: e.target.value === 'VALIDATED' ? false : d.requiresQuipux }))}><option value="APPROVED">Aprobación interna</option><option value="VALIDATED">Validación interna para trámite externo</option></select></label>
            <p className="field-help">{draft.completionStatus === 'VALIDATED'
              ? 'El documento termina «Validado internamente» y se descarga para que otra instancia, como el Consejo Directivo, lo apruebe fuera del sistema. La última etapa debe ser de Validación y no se incluye Aprobación.'
              : 'El documento termina «Aprobado» dentro del sistema. Use etapas de Revisión y, al final, de Aprobación.'} Antes de la primera etapa firman los elaboradores, en el orden definido por el responsable. Una misma persona no puede elaborar, revisar y aprobar el mismo documento.</p>
            <label>Nombre del flujo<input required maxLength={160} value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} /></label><label className="check"><input type="checkbox" disabled={draft.completionStatus === 'VALIDATED'} checked={draft.requiresQuipux ?? false} onChange={e => setDraft(d => ({ ...d, requiresQuipux: e.target.checked }))} />Requerir constancia de Quipux después de aprobar</label><p className="field-help">El PDF aprobado se descarga para el trámite externo. La coordinación registra la constancia antes de iniciar ejecución o informes derivados. No hay conexión automática con Quipux.</p>
            {draft.stages.map((s, index) => <section className="card workflow-stage-card" key={s.id} aria-label={'Etapa ' + (index + 1)}>
              <div className="activity-card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="activity-index" aria-hidden="true">#{index + 1}</span>
                  <h4 style={{ margin: 0 }}>Etapa {index + 1}</h4>
                  <span className={`status-badge ${s.action === 'APPROVE' ? 'active' : 'pending'}`}>
                    {s.action === 'APPROVE' ? 'Aprobación' : s.action === 'VALIDATE' ? 'Validación' : 'Revisión'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button className="secondary table-action-icon-btn" type="button" title="Subir etapa" aria-label={'Subir etapa ' + (index + 1)} disabled={index === 0} onClick={() => move(index, -1)}><Icon name="arrowUp" size={16} /></button>
                  <button className="secondary table-action-icon-btn" type="button" title="Bajar etapa" aria-label={'Bajar etapa ' + (index + 1)} disabled={index + 1 === draft.stages.length} onClick={() => move(index, 1)}><Icon name="arrowDown" size={16} /></button>
                  <button className="danger table-action-icon-btn" type="button" title="Quitar etapa del borrador" aria-label={'Quitar etapa ' + (index + 1)} onClick={() => setDraft(d => ({ ...d, stages: d.stages.filter(a => a.id !== s.id) }))}><Icon name="trash" size={16} /></button>
                </div>
              </div>
              <div className="grid">
                <label>Nombre de la etapa<input required maxLength={160} value={s.label} onChange={e => change(s.id, { label: e.target.value })} /></label>
                <label>Acción de la etapa<select value={s.action} onChange={e => change(s.id, { action: e.target.value })}><option value="REVIEW">Revisión</option><option value="VALIDATE">Validación</option><option value="APPROVE">Aprobación</option></select></label>
                <label>Destinatario de la etapa<select value={s.recipientKind} onChange={e => change(s.id, { recipientKind: e.target.value, requiresSignature: e.target.value !== 'COLLEGIATE', assigneeIds: [], groupRole: e.target.value === 'GROUP_ROLE' ? 'COORDINATOR' : null, recipientLabel: '', positionId: e.target.value === 'POSITION' ? (positions.find(p => p.active)?.id ?? null) : null })}><option value="POSITION">Cargo institucional</option><option value="PERSON">Personas</option><option value="GROUP_ROLE">Rol de pertenencia del grupo</option><option value="COLLEGIATE">Órgano colegiado</option></select></label>
                {s.recipientKind === 'COLLEGIATE' && <label>Nombre del órgano colegiado<input required maxLength={160} value={s.recipientLabel} onChange={e => change(s.id, { recipientLabel: e.target.value })} /></label>}
                {s.recipientKind === 'POSITION' && <label>Cargo destinatario<select required value={s.positionId ?? ''} onChange={e => change(s.id, { positionId: e.target.value || null })}><option value="">Seleccione un cargo</option>{positions.filter(p => p.active || p.id === s.positionId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><small className="field-help">Se resuelve con la persona asignada al cargo en el período y la carrera de cada comisión.</small></label>}
                {s.recipientKind === 'GROUP_ROLE' && <label>Rol destinatario<select value={s.groupRole ?? ''} onChange={e => change(s.id, { groupRole: e.target.value })}><option value="MEMBER">Miembros</option><option value="COORDINATOR">Coordinadores</option></select></label>}
              </div>
              <label>Cargo institucional de esta etapa<input maxLength={160} value={s.positionLabel ?? ''} onChange={event => change(s.id, { positionLabel: event.target.value })} placeholder="Cargo que aparecerá en la matriz de firmas" /></label>
              <label className="check"><input type="checkbox" disabled={s.recipientKind !== 'COLLEGIATE'} checked={s.recipientKind !== 'COLLEGIATE' || s.requiresSignature} onChange={e => change(s.id, { requiresSignature: e.target.checked, assigneeIds: s.assigneeIds })} />Requiere firma personal</label>
              {(s.recipientKind === 'PERSON' || s.recipientKind === 'COLLEGIATE') && <fieldset className="choice-group">
                <legend>{s.recipientKind === 'COLLEGIATE' && !s.requiresSignature ? 'Persona que registra la decisión del órgano' : 'Participantes de la etapa'}</legend>
                <p>{s.recipientKind === 'COLLEGIATE' && !s.requiresSignature ? 'Designe una sola persona. Se registrará en auditoría, sin figurar como firmante del órgano.' : 'Seleccione las personas que intervienen secuencialmente en esta etapa.' + (s.recipientKind === 'PERSON' ? ' Solo pueden elegirse quienes tienen la función de ' + ACTION_VERBS[s.action] + '.' : '')}</p>
                <div className="choice-chip-grid">
                  {options.items.map(u => { const unable = s.recipientKind === 'PERSON' && !capable(u, s.action) && !s.assigneeIds.includes(u.id); return <label className={'check choice-chip' + (unable ? ' is-disabled' : '')} key={u.id} title={unable ? 'Sin la función de ' + ACTION_VERBS[s.action] : undefined}><input type="checkbox" disabled={unable} checked={s.assigneeIds.includes(u.id)} onChange={e => change(s.id, { assigneeIds: e.target.checked ? [...s.assigneeIds, u.id] : s.assigneeIds.filter(id => id !== u.id) })} />{u.display_name}{unable && <span className="sr-only"> · sin la función de {ACTION_VERBS[s.action]}</span>}</label> })}
                  {s.assigneeIds.filter(id => !options.items.some(u => u.id === id)).map(id => <label className="check choice-chip" key={id}><input type="checkbox" checked onChange={() => change(s.id, { assigneeIds: s.assigneeIds.filter(value => value !== id) })} />{known[id]?.display_name ?? id}{known[id]?.active === false && ' · Inactivo'}</label>)}
                </div>
              </fieldset>}
            </section>)}
            <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
              <button type="button" className="secondary" disabled={draft.stages.length >= 20} onClick={() => setDraft(d => ({ ...d, stages: [...d.stages, { id: crypto.randomUUID(), label: '', action: 'REVIEW', recipientKind: 'PERSON', assigneeIds: [], groupRole: null, recipientLabel: '', requiresSignature: true }] }))}>Agregar etapa</button>
              <button disabled={!dirty}>Guardar borrador del flujo</button>
            </div>
          </fieldset>
        </form>
      </ActionForm>
      {state.blockers.length > 0 && <div className="workflow-blockers-alert" role="alert"><strong>Bloqueos para activar la configuración:</strong><ul>{state.blockers.map((b, i) => <li key={i}>{b}</li>)}</ul></div>}
      <div className="workflow-actions-bar">
        <button disabled={busy || dirty || !state.groupActive || state.blockers.length > 0} onClick={() => void operation('/revisions', 'POST', { rowVersion: state.rowVersion })}>Guardar como configuración vigente</button>
        <button className="secondary workflow-disable-btn" disabled={busy || dirty || !state.groupActive || !state.current} onClick={async () => { if ((await confirmAction('¿Deshabilitar la configuración vigente conservando su historial?'))) void operation('/disable', 'POST', { rowVersion: state.rowVersion }) }}>Deshabilitar configuración</button>
        <button className="secondary workflow-reload-btn" disabled={busy} onClick={async () => { if (!dirty || (await confirmAction('¿Descartar los cambios locales y recargar?'))) void operation('', 'GET') }}><Icon name="refresh" size={15} />Recargar flujo</button>
      </div>
      {state.revisions.length > 0 && <section className="workflow-history"><span className="section-kicker">HISTORIAL</span><label>Historial de configuración<select value={revision?.id ?? ''} onChange={e => setRevision(state.revisions.find(r => r.id === e.target.value) ?? null)}><option value="">Seleccione revisión</option>{state.revisions.map(r => <option key={r.id} value={r.id}>{r.revisionNumber} · {r.definition.name}</option>)}</select></label></section>}
      {revision && <article className="card workflow-revision-card"><h4>Revisión {revision.revisionNumber}: {revision.definition.name}</h4><p className="muted">{revision.configuredBy} · {new Date(revision.configuredAt).toLocaleString('es-EC')}</p><ol className="scope-timeline">{revision.definition.stages.map(s => <li key={s.id}><strong>{s.label}</strong> · {s.recipientLabel || s.groupRole || s.assigneeIds.map(id => known[id]?.display_name ?? id).join(', ')} · {s.requiresSignature ? 'Firma personal requerida' : 'Sin firma personal'}</li>)}</ol></article>}
    </>}
  </section>
}
