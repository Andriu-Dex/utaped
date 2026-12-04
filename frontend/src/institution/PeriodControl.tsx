import { FileInput } from '../shared/FileInput'
import { EnableExecutionFlow } from './EnableExecutionFlow'
import { confirmAction } from '../shared/confirm-action'
import { ActionForm } from '../shared/ActionForm'
import { useEffect, useState } from 'react'
import { api, download, uploadBinary, type Period } from '../shared/api'
import { Icon } from '../shared/Icon'
import { Toast } from '../shared/Toast'
import { DeadlineNotices } from './DeadlineNotices'
import './period-control.css'

type Scope = { id: string; period_id: string; group_id: string; group_name: string; career_name: string | null; principal_name: string | null; active: boolean }
type Revision = { id: string; revisionNumber: number; definition: { name: string } }
type Assignment = { document_type: string; revision_id: string; row_version: number; revision_number: number }
type Control = Period & { archive_sha256: string | null; archive_size: number | null; closure_reason: string | null; custody_downloaded_at: string | null; custody_verified_at: string | null; purged_at: string | null; purge_reason: string | null; purge_available_at: string | null; purge_ready: boolean; purge_grace_days: number; states: { document_type: string; document_state: string; count: number }[] }

const formatDate = (value?: string | null) => value ? value.split('-').reverse().join('/') : 'Sin fecha'
const dayCount = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000)

function PhaseTimeline({ period }: { period: Period }) {
  const [today] = useState(() => new Date().toLocaleDateString('en-CA'))
  const phases = [
    { label: 'Elaboración', from: period.preparation_starts_on, to: period.preparation_ends_on },
    { label: 'Revisión', from: period.review_starts_on, to: period.review_ends_on },
  ]
  return <ol className="period-phases" aria-label="Fases del período">{phases.map(phase => {
    const state = !phase.from || !phase.to ? 'pending' : today > phase.to ? 'done' : today >= phase.from ? 'current' : 'pending'
    return <li key={phase.label} className={'period-phase is-' + state}>
      <span className="period-phase-dot"><Icon name={state === 'done' ? 'check' : 'clock'} size={14} /></span>
      <div><strong>{phase.label}</strong><span>{formatDate(phase.from)} – {formatDate(phase.to)}</span>
        {state === 'current' && phase.to && <em>En curso · {dayCount(today, phase.to)} días restantes</em>}
        {state === 'done' && <em>Finalizada</em>}</div>
    </li>
  })}</ol>
}

export function PeriodControl({ periods, onChange, onDirtyChange }: { periods: Period[]; onChange: () => Promise<void>; onDirtyChange: (dirty: boolean) => void }) {
  const [selected, setSelected] = useState('')
  const [autoSelected, setAutoSelected] = useState(false)
  const preferredPeriod = periods.find(p => p.is_current && p.status !== 'CLOSED') ?? (periods.length === 1 ? periods[0] : undefined)
  if (!autoSelected && preferredPeriod) { setAutoSelected(true); if (!selected) setSelected(preferredPeriod.id) }
  const [control, setControl] = useState<Control | null>(null)
  const [scopes, setScopes] = useState<Scope[]>([])
  const [scopeId, setScopeId] = useState('')
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [revisions, setRevisions] = useState<Record<string, Revision[]>>({})
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [reason, setReason] = useState('')
  const [purgeReason, setPurgeReason] = useState('')
  const [custodyDirty, setCustodyDirty] = useState(false), [executionFlowDirty, setExecutionFlowDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const [controlFailed, setControlFailed] = useState(false)
  const scope = scopes.find(s => s.id === scopeId)
  const dirty = custodyDirty || executionFlowDirty || Boolean(reason) || Boolean(purgeReason) || ['T1', 'T2'].some(type => (chosen[type] ?? '') !== (assignments.find(a => a.document_type === type)?.revision_id ?? ''))
  useEffect(() => {
    onDirtyChange(dirty)
    const prevent = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', prevent)
    return () => { window.removeEventListener('beforeunload', prevent); onDirtyChange(false) }
  }, [dirty, onDirtyChange])
  useEffect(() => {
    let active = true
    if (selected) Promise.all([api<Control>('/admin/periods/' + selected + '/control'), api<Scope[]>('/organization/scopes')])
      .then(([data, list]) => { if (active) { setControl(data); setScopes(list.filter(s => s.period_id === selected)); setControlFailed(false) } })
      .catch(e => { if (active) { setError(e.message); setControlFailed(true) } })
    return () => { active = false }
  }, [selected, reload])
  useEffect(() => {
    let active = true
    if (scope) Promise.all([api<Assignment[]>('/admin/scopes/' + scope.id + '/workflows'), ...['T1', 'T2'].map(type => api<{ revisions: Revision[] }>('/admin/groups/' + scope.group_id + '/workflows/' + type))])
      .then(([data, t1, t2]) => {
        if (active) { const a = data as Assignment[]; setAssignments(a); setChosen(Object.fromEntries(a.map(item => [item.document_type, item.revision_id]))); setRevisions({ T1: (t1 as { revisions: Revision[] }).revisions, T2: (t2 as { revisions: Revision[] }).revisions }) }
      }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [scope, reload])
  async function discard() { return !dirty || (await confirmAction('¿Descartar los cambios del control de período sin guardar?')) }
  async function operation(path: string, method: string, body: unknown, message: string) {
    setBusy(true); setError(''); setNotice('')
    try { await api(path, method, body); if (path.endsWith('/close')) setReason(''); if (path.endsWith('/purge')) setPurgeReason(''); setNotice(message); setReload(r => r + 1); await onChange() }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar la operación.') }
    finally { setBusy(false) }
  }
  const locked = control?.workflow_locked_at != null
  const closed = control?.status === 'CLOSED'
  const total = control?.states.reduce((sum, state) => sum + Number(state.count), 0) ?? 0
  const pending = control?.states.filter(s => s.document_state !== 'APPROVED').reduce((sum, s) => sum + Number(s.count), 0) ?? 0
  return <section className="period-control">
    {error && <Toast message={error} onDismiss={() => setError('')} />}{notice && <Toast tone="success" message={notice} onDismiss={() => setNotice('')} />}
    <section className="card period-summary">
      <div className="period-summary-head"><div className="section-heading"><span className="section-icon"><Icon name="calendar" /></span><div><span className="section-kicker">CONTINUIDAD INSTITUCIONAL</span><h2>{control?.name ?? 'Período académico'}</h2>{control && <p className="muted">{formatDate(control.starts_on)} – {formatDate(control.ends_on)}</p>}</div></div>
        <label className="period-selector">Período a administrar<select value={selected} disabled={busy} onChange={async e => { const nextValue = e.currentTarget.value; if (nextValue === selected) return; if ((await discard())) { setSelected(nextValue); setControl(null); setControlFailed(false); setScopeId(''); setAssignments([]); setChosen({}); setReason(''); setError(''); setNotice('') } }}><option value="">Seleccione un período</option>{periods.map(p => <option key={p.id} value={p.id}>{p.name} · {p.status === 'CLOSED' ? 'Cerrado' : p.is_current ? 'Actual' : 'Activo'}</option>)}</select></label></div>
      {control && <div className="period-summary-body"><div className="period-summary-state"><span className={'status-badge ' + (closed ? '' : 'active')}>{closed ? 'Cerrado · Solo lectura' : 'Activo'}</span><p className="field-help">{closed ? (control.purged_at ? 'La documentación del período fue eliminada; se conservan el inventario y la auditoría.' : 'El archivo conserva todas las versiones y PDFs hasta que administración elimine la documentación tras descargar la copia de custodia. No hay reapertura.') : locked ? 'Flujos activados: sus revisiones y participantes están fijados para este período.' : 'Configuración de flujos pendiente de activación. Los documentos aún no pueden firmarse.'}</p><PhaseTimeline period={control} /></div><div className="period-totals"><div><strong>{total}</strong><span>Documentos conservados</span></div><div><strong>{pending}</strong><span>Sin aprobación final</span></div></div></div>}
    </section>
    {!selected ? <div className="card empty-state"><Icon name="calendar" size={32} /><p>Seleccione un período para ver su organización, los flujos asignados y el estado de sus documentos.</p></div> : !control ? (controlFailed ? <div className="card empty-state"><p>No se pudo consultar el control del período.</p><button type="button" className="secondary" onClick={() => { setControlFailed(false); setError(''); setReload(n => n + 1) }}>Reintentar control del período</button></div> : <p role="status">Consultando período…</p>) : <>
      {controlFailed && <div className="notice"><p>No se pudo actualizar el control del período. Se conserva la información anterior y sus cambios locales.</p><button type="button" className="secondary" disabled={busy || dirty} onClick={() => { setControlFailed(false); setError(''); setReload(n => n + 1) }}>Reintentar control del período</button>{dirty && <p className="field-help">Guarde o cancele los cambios pendientes antes de reintentar.</p>}</div>}
      <section className="card"><div className="section-heading"><span className="section-icon"><Icon name="route" /></span><div><span className="section-kicker">ASIGNACIÓN POR COMISIÓN</span><h3>Flujos de Plan e Informe</h3><p className="muted">Asigne a cada comisión las revisiones publicadas del Plan y del Informe, y active los flujos para fijar sus participantes.</p></div></div>
        <label>Comisión del flujo del período<select value={scopeId} disabled={busy} onChange={async e => { const nextValue = e.currentTarget.value; if ((await discard())) { setScopeId(nextValue); setAssignments([]); setChosen({}); setRevisions({}); setReason('') } }}><option value="">Seleccione comisión y carrera</option>{scopes.map(s => <option key={s.id} value={s.id}>{s.group_name} · {s.career_name ?? 'Facultad'}{!s.active ? ' · Inactivo' : ''}</option>)}</select></label>
        {!scope && <p className="period-flow-empty"><Icon name="users" size={18} />{scopes.length ? 'Seleccione una comisión para ver y configurar sus flujos de Plan e Informe.' : 'Este período aún no tiene comisiones registradas.'}</p>}
        {scope && <><p className="field-help">Principal: {scope.principal_name ?? 'Sin designar'}. Publique las revisiones en Plantillas de flujo antes de asignarlas aquí.</p><ActionForm key={scopeId} label="Configurar flujos de la comisión" disabled={busy} dirty={['T1', 'T2'].some(type => (chosen[type] ?? '') !== (assignments.find(a => a.document_type === type)?.revision_id ?? ''))} onCancel={() => setChosen(Object.fromEntries(assignments.map(a => [a.document_type, a.revision_id])))}><div className="period-assignments">{['T1', 'T2'].map(type => { const current = assignments.find(a => a.document_type === type); return <article className="period-assignment" key={type}><span className="section-kicker">{type === 'T1' ? 'PLAN DE TRABAJO' : 'INFORME FINAL'}</span><h4>{type}</h4><label>Revisión asignada al {type}<select aria-label={'Revisión asignada al ' + type} value={chosen[type] ?? ''} disabled={busy || closed || locked || !scope.active} onChange={e => setChosen(c => ({ ...c, [type]: e.target.value }))}><option value="">Seleccione revisión publicada</option>{(revisions[type] ?? []).map(r => <option value={r.id} key={r.id}>{r.revisionNumber} · {r.definition.name}</option>)}</select></label><p className="field-help">{current ? 'Revisión ' + current.revision_number + ' asignada' : 'Sin asignación'}</p></article> })}</div>{!locked && !closed && <button className="secondary" disabled={busy || !scope.active || !['T1', 'T2'].some(type => chosen[type] && chosen[type] !== assignments.find(a => a.document_type === type)?.revision_id)} onClick={() => void operation('/admin/scopes/' + scope.id + '/workflows', 'PUT', { assignments: ['T1', 'T2'].filter(type => chosen[type] && chosen[type] !== assignments.find(a => a.document_type === type)?.revision_id).map(type => ({ type, revisionId: chosen[type], rowVersion: assignments.find(a => a.document_type === type)?.row_version ?? 0 })) }, 'Asignaciones de la comisión guardadas.')}><Icon name="check" size={16} />Guardar asignaciones</button>}</ActionForm></>}
        {!locked && !closed && <div className="period-activation"><p>Activar fija T1 y T2 de todas las comisiones activas. Verifique principales y ejecutores: no podrán cambiarse las asignaciones estructurales de este período.</p><button disabled={busy || dirty || !scopes.length} onClick={async () => { if ((await confirmAction('¿Activar y bloquear los flujos de todas las comisiones de este período?'))) void operation('/admin/periods/' + selected + '/activate-workflows', 'POST', { rowVersion: control.row_version }, 'Flujos activados y bloqueados para el período.') }}><Icon name="lock" size={16} />Activar flujos del período</button></div>}
      </section>
      {scope && locked && !closed && !assignments.some(a => a.document_type === 'T3') && <EnableExecutionFlow key={scope.id} scopeId={scope.id} groupId={scope.group_id} onDirtyChange={setExecutionFlowDirty} onSaved={() => setReload(n => n + 1)} />}
      <div className="period-lower"><DeadlineNotices />
      <section className="card period-closure"><div className="section-heading"><span className="section-icon danger"><Icon name="archive" /></span><div><span className="section-kicker">ARCHIVO E HISTORIAL</span><h3>{closed ? 'Cierre registrado' : 'Cierre del período'}</h3></div></div>{closed ? <><p>{control.closure_reason}</p><p className="field-help">SHA-256 del archivo interno: <code>{control.archive_sha256}</code></p><p className="muted">La descarga histórica se realiza desde Documentos, por período, y contiene únicamente documentos autorizados. ADMIN por sí solo no concede acceso a su contenido.</p>{control.purged_at ? <p className="field-help">Documentación eliminada el {new Date(control.purged_at).toLocaleString('es-EC')}: {control.purge_reason}</p> : <div className="period-activation"><p>La copia de custodia es el ZIP completo del período. Descárguela y guárdela en un repositorio institucional antes de eliminar la documentación.{control.custody_downloaded_at && <> Última descarga: {new Date(control.custody_downloaded_at).toLocaleString('es-EC')}.</>}</p><button className="secondary" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await download('/admin/periods/' + selected + '/custody', 'utaped-custodia-' + control.name + '.zip'); setNotice('Copia de custodia descargada. Verifique su SHA-256 antes de eliminar.'); setReload(r => r + 1) } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo descargar la copia.') } finally { setBusy(false) } }}><Icon name="document" size={16} />Descargar copia de custodia</button>{!control.purged_at && <ActionForm label="Verificar copia de custodia" dirty={custodyDirty} onCancel={() => setCustodyDirty(false)} disabled={busy || !control.custody_downloaded_at}><form onChange={() => setCustodyDirty(true)} onSubmit={async e => { e.preventDefault(); const form=e.currentTarget; const file=(form.elements.namedItem('custodyZip') as HTMLInputElement).files?.[0]; if (!file) return; setBusy(true); setError(''); try { await uploadBinary('/admin/periods/' + selected + '/custody-verification', file); setNotice('Copia local verificada por SHA-256. Conserve el ZIP fuera del servidor.'); setReload(n=>n+1);setCustodyDirty(false);form.reset() } catch(error) { setError(error instanceof Error ? error.message : 'No se pudo verificar la copia.') } finally { setBusy(false) } }}><label>ZIP de custodia descargado<FileInput name="custodyZip" accept=".zip,application/zip" required /></label><p className="field-help">Seleccione la copia que guardó localmente. Se comprueba que coincide íntegramente; no se almacena otra copia. La verificación no reemplaza la custodia externa.</p><button disabled={busy}>Verificar ZIP</button></form></ActionForm>}{!control.custody_downloaded_at ? <p className="field-help">La eliminación se habilita después de descargar la copia de custodia.</p> : !control.custody_verified_at ? <p className="field-help">Verifique la copia local antes de habilitar la eliminación.</p> : !control.purge_ready && control.purge_available_at ? <p className="field-help">La eliminación se habilita el {new Date(control.purge_available_at).toLocaleDateString('es-EC')} ({control.purge_grace_days} días desde el cierre).</p> : <ActionForm key={'purge-' + selected} label="Eliminar documentación del período" disabled={busy} dirty={!!purgeReason} onCancel={() => setPurgeReason('')}><form onSubmit={async e => { e.preventDefault(); const value = purgeReason; if (await confirmAction('Se eliminarán definitivamente todos los documentos, PDFs, anexos y evidencias del período ' + control.name + '. Solo quedarán el inventario y la auditoría. ¿Continuar?')) void operation('/admin/periods/' + selected + '/purge', 'POST', { reason: value }, 'Documentación del período eliminada.') }}><fieldset disabled={busy}><label>Motivo de la eliminación<input value={purgeReason} required maxLength={1000} onChange={e => setPurgeReason(e.currentTarget.value)} /></label><button className="danger">Eliminar documentación</button></fieldset></form></ActionForm>}</div>}</> : <><p className="period-closure-note"><Icon name="lock" size={16} />Cerrar no aprueba documentos: solo los conserva en modo de lectura.</p><p>Se generará un ZIP con metadatos, auditoría y archivos conservados. También los {pending} documentos sin aprobación quedarán en solo lectura, manteniendo sus estados.</p><ActionForm key={selected} label="Preparar cierre del período" icon="archive" secondary disabled={busy} dirty={!!reason} onCancel={() => setReason('')}><label>Motivo del cierre<textarea rows={3} maxLength={1000} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} /></label><div className="review-pagination"><button className="danger" disabled={busy || !reason.trim() || ['T1', 'T2'].some(type => (chosen[type] ?? '') !== (assignments.find(a => a.document_type === type)?.revision_id ?? ''))} onClick={async () => { if ((await confirmAction('¿Cerrar este período y bloquear todos sus cambios? Se conservarán ' + total + ' documentos; ' + pending + ' sin aprobación. No se borrará ningún dato.'))) void operation('/admin/periods/' + selected + '/close', 'POST', { rowVersion: control.row_version, reason }, 'Período cerrado. Archivo histórico generado sin eliminar datos.') }}>Cerrar período</button><button className="link" disabled={busy || !reason} onClick={() => setReason('')}>Cancelar motivo</button></div></ActionForm></>}</section></div>
    </>}
    {!control && <DeadlineNotices />}
  </section>
}
