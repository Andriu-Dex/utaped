import { confirmAction } from '../shared/confirm-action'
import { ActionForm } from '../shared/ActionForm'
import { EvidenceMedium, type Medium } from './EvidenceMedium'
import './execution.css'
import { FormalSubmission } from './FormalSubmission'
import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../shared/api'
import { Icon } from '../shared/Icon'
import { Toast } from '../shared/Toast'

type Execution = { id: string; title: string; startsOn: string; endsOn: string; deadline: string; extensionVersion: number; canUpload: boolean; complete: boolean; responsible: { id: string; name: string; deadline: string; extensionVersion: number }[]; media: Medium[] }
type ExtensionChange = { id: string; activity_id: string; responsible_name: string; old_deadline: string; new_deadline: string; reason: string; authorized_by_name: string; created_at: string }
type State = { documentState: string; coordinator: boolean; requiredMedia: number; coveredMedia: number; completedActivities: number; maxFileBytes: number; activities: Execution[] }

export function ExecutionWorkspace({ targetDocId, title, backLabel = 'Volver al Plan', onBack, onDirtyChange }: { targetDocId: string; title?: string; backLabel?: string; onBack: () => void; onDirtyChange: (dirty: boolean) => void }) {
  const [state, setState] = useState<State | null>(null); const [reload, setReload] = useState(0); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false); const [dirty, setDirty] = useState<string[]>([])
  const [formalDirty, setFormalDirty] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [history, setHistory] = useState<ExtensionChange[]>([])
  // Completed activities start collapsed; the choice is fixed at first load so saving evidence never collapses the open activity.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const path = '/work-plans/' + targetDocId + '/execution'
  useEffect(() => { onDirtyChange(dirty.length > 0 || formalDirty); return () => onDirtyChange(false) }, [dirty, formalDirty, onDirtyChange])
  useEffect(() => {
    const prevent = (event: BeforeUnloadEvent) => { if (dirty.length > 0 || formalDirty) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', prevent); return () => window.removeEventListener('beforeunload', prevent)
  }, [dirty, formalDirty])
  useEffect(() => { let active = true; Promise.all([api<State>(path), api<ExtensionChange[]>(path + '/extensions/history')]).then(([s, h]) => { if (active) { setState(s); setHistory(h); setLoadFailed(false); setExpanded(current => ({ ...Object.fromEntries(s.activities.map(a => [a.id, !a.complete])), ...current })) } }).catch(e => { if (active) { setError(e.message); setLoadFailed(true) } }); return () => { active = false } }, [path, reload])
  function mark(key: string) { setDirty(d => d.includes(key) ? d : [...d, key]) }
  async function extend(event: FormEvent<HTMLFormElement>, activity: Execution) {
    event.preventDefault(); const form = event.currentTarget, data = Object.fromEntries(new FormData(form)); setBusy(true); setError('')
    try { await api(path + '/activities/' + activity.id + '/extension', 'PUT', { ...data, rowVersion: activity.responsible.find(r => r.id === data.userId)?.extensionVersion ?? -1 }); form.reset(); setDirty(d => d.filter(k => k !== 'extension:' + activity.id)); setNotice('Extensión registrada.'); setReload(r => r + 1) }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo registrar.') } finally { setBusy(false) }
  }
  return <section className="execution-workspace">
    <header className="plan-wizard-header">
      <span className="section-kicker review-kicker">SEGUIMIENTO DE EJECUCIÓN</span>
      <div className="plan-header-title-row">
        <button
          type="button"
          className="plan-back-btn"
          disabled={busy}
          onClick={async () => { if ((!dirty.length && !formalDirty) || (await confirmAction('Hay cambios sin guardar. ¿Salir?'))) onBack() }}
          title={backLabel}
          aria-label={backLabel}
        >
          <Icon name="arrowLeft" size={20} />
          <span className="sr-only">{backLabel}</span>
        </button>
        <h1>Actividades y evidencias</h1>
      </div>
      {title && <p className="history-document-title">{title}</p>}
      {state && <div className="review-summary-badges execution-metrics">
        <span className="review-meta-chip"><Icon name="check" size={14} /><span>{state.coveredMedia}/{state.requiredMedia} medios con evidencia vigente</span></span>
        <span className="review-meta-chip"><Icon name="document" size={14} /><span>{state.completedActivities}/{state.activities.length} actividades con evidencias completas</span></span>
        <span className="review-meta-chip muted"><span>PDF hasta {Math.round(state.maxFileBytes / 1048576)} MB</span></span>
      </div>}
      <p className="field-help">Una evidencia vigente por medio: PDF privado o enlace HTTPS, según la matriz del Plan. La cobertura documental no representa por sí sola el porcentaje de ejecución física.</p>
    </header>{error && <Toast message={error} onDismiss={() => setError('')} />}{notice && <Toast tone="success" message={notice} onDismiss={() => setNotice('')} />}
    <FormalSubmission targetDocId={targetDocId} onDirtyChange={setFormalDirty} onRegistered={() => setReload(value => value + 1)} />
    {!state ? loadFailed ? <div className="notice"><p>No se pudo cargar la ejecución.</p><button type="button" className="secondary" onClick={() => { setError(''); setLoadFailed(false); setReload(value => value + 1) }}>Reintentar carga de ejecución</button></div> : <p role="status">Cargando ejecución…</p> : <>{state.documentState !== 'APPROVED' && <p className="field-help">La carga de evidencias se habilita cuando el Plan está aprobado.</p>}
    {state.activities.map((a, index) => <details className="card execution-activity" key={a.id} open={expanded[a.id] ?? !a.complete} onToggle={event => { const open = event.currentTarget.open; setExpanded(current => current[a.id] === open ? current : { ...current, [a.id]: open }) }}>
      <summary className="execution-activity-summary"><span className="execution-activity-number">{index + 1}</span><h2>{a.title}</h2><span className={'status-badge ' + (a.complete ? 'active' : '')}>{a.complete ? 'Evidencias completas' : 'Evidencias pendientes'}</span><span className="execution-deadline"><Icon name="clock" size={13} />Plazo: {a.deadline} · 23:59</span><Icon name="chevronDown" size={18} className="execution-activity-chevron" /></summary>
      <div className="evidence-grid">{a.media.map(m => <EvidenceMedium key={m.index} path={path} activityId={a.id} medium={m} canUpload={a.canUpload} onDirty={value => { if (value) mark(a.id + ':' + m.index); else setDirty(d => d.filter(k => k !== a.id + ':' + m.index)) }} onSaved={() => { setNotice('Evidencia guardada. Las versiones anteriores se conservan.'); setReload(r => r + 1) }} onError={setError} />)}</div>
      {history.some(h => h.activity_id === a.id) && <details className="scope-history"><summary>Historial de prórrogas individuales</summary><ol className="scope-timeline">{history.filter(h => h.activity_id === a.id).map(h => <li key={h.id}><strong>{h.responsible_name}: {h.old_deadline.slice(0, 10).split('-').reverse().join('/')} → {h.new_deadline.slice(0, 10).split('-').reverse().join('/')}</strong><span>{h.reason}</span><small>{h.authorized_by_name} · {new Date(h.created_at).toLocaleString('es-EC')}</small></li>)}</ol></details>}
      {state.coordinator && state.documentState === 'APPROVED' && <ActionForm label="Conceder extensión de plazo" secondary disabled={busy} dirty={dirty.includes('extension:' + a.id)} onCancel={() => setDirty(keys => keys.filter(k => k !== 'extension:' + a.id))}><form onChange={() => mark('extension:' + a.id)} onSubmit={e => extend(e, a)}><fieldset disabled={busy}><label>Responsable de la prórroga<select name="userId" required><option value="">Seleccione una persona</option>{a.responsible.map(r => <option key={r.id} value={r.id}>{r.name} · Plazo vigente: {r.deadline}</option>)}</select></label><div className="grid"><label>Nuevo plazo<input type="date" name="endsOn" required /></label><label>Motivo<input name="reason" required maxLength={1000} /></label></div><p className="field-help">Máximo acumulado de días hábiles configurado desde el vencimiento original; no cuentan fines de semana ni feriados registrados.</p><button>Registrar extensión</button></fieldset></form></ActionForm>}
    </details>)}</>}
  </section>
}
