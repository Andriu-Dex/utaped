import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { api } from '../shared/api'
import { Toast } from '../shared/Toast'
import { Icon } from '../shared/Icon'
import { ActionForm } from '../shared/ActionForm'
import { confirmAction } from '../shared/confirm-action'
import type { WorkPlan } from './types'
import { PlanPreview, type PreparedPreview } from './PlanPreview'
import { WorkspaceResizer } from './WorkspaceResizer'
import { AttachmentEditor } from './AttachmentEditor'
import { DocumentPreparation } from './DocumentPreparation'
import { DocumentAuthorsEditor } from './DocumentAuthorsEditor'
import { DocumentTimeline } from './DocumentTimeline'
import { DocumentFollowUp, type FollowUpSection } from './DocumentFollowUp'
import { StepPagination } from './StepPagination'
import { ReviewHistory } from '../workflow/ReviewHistory'
import { AuditViewer } from '../audit/AuditViewer'
import './document-workspace.css'

type EventAction = { id: string; title: string; date: string | null; startsAt: string | null; endsAt: string | null; responsibleIds: string[]; responsibleDisplay?: string; resources: string; percentage: number | null; observations: string }
type EventData = {
  topic: string; eventType: string; otherType: string; startsOn: string | null; endsOn: string | null; startsAt: string | null; endsAt: string | null
  modality: string; otherModality: string; location: string; capacity: number | null; authorities: number | null; teachers: number | null; students: number | null; otherAttendees: number | null
  logistics: string; certificates: string; diffusion: string; generalObjective: string; specificObjectives: string; conclusions: string; source: string; privacyNoticeEnabled: boolean; privacyNotice: string; actions: EventAction[]
}
type EventState = { rowVersion: number; editable: boolean; enabled: boolean; data: EventData; members: { id: string; name: string }[]; document: WorkPlan }
const emptyAction = (): EventAction => ({ id: crypto.randomUUID(), title: '', date: null, startsAt: null, endsAt: null, responsibleIds: [], resources: '', percentage: null, observations: '' })
type Props = { initial: WorkPlan; onBack: () => void; onDirtyChange: (dirty: boolean) => void; onDocumentOpen?: (document: WorkPlan) => void; initialStep?: string | null; onStepChange?: (step: string) => void }

/** Loads only metadata to select the correct editor; failures never fall through to a different format. */
export function EventDocumentRouter({ children, ...props }: Props & { children: ReactNode }) {
  const [state, setState] = useState<EventState | null>(null), [error, setError] = useState(''), [retry, setRetry] = useState(0)
  useEffect(() => { let active = true; api<EventState>('/work-plans/' + props.initial.id + '/event').then(s => { if (active) setState(s) }).catch(e => { if (active) setError(e.message) }); return () => { active = false } }, [props.initial.id, retry])
  if (!state) return <section className="card">{error ? <><Toast message={error} /><button type="button" className="secondary" onClick={() => { setError(''); setRetry(n => n + 1) }}>Reintentar documento</button></> : <p role="status">Cargando documento…</p>}</section>
  return state.enabled ? <EventWorkspace {...props} state={state} /> : children
}

const stepKeys = ['general', 'content', 'matrix', 'attachments', 'signing'] as const
const eventTypes = [['ACADEMIC', 'Académico'], ['CULTURAL', 'Cultural'], ['SOCIAL', 'Social'], ['SPORTS', 'Deportivo'], ['RESEARCH', 'Investigativo'], ['OTHER', 'Otro']]
const attendeeLabels = { capacity: 'Aforo', authorities: 'Autoridades', teachers: 'Docentes', students: 'Estudiantes', otherAttendees: 'Otros asistentes' }
const outreachLabels = { logistics: 'Recursos logísticos', certificates: 'Certificados', diffusion: 'Difusión del evento', source: 'Fuente' }

function EventWorkspace({ state: initialState, ...props }: Props & { state: EventState }) {
  const [state, setState] = useState(initialState), [data, setData] = useState(initialState.data), [justification, setJustification] = useState(initialState.document.justification)
  const [baseline, setBaseline] = useState(JSON.stringify([initialState.data, initialState.document.justification]))
  const [step, setStep] = useState(Math.max(0, stepKeys.indexOf((props.initialStep ?? 'general') as typeof stepKeys[number])))
  const [busy, setBusy] = useState(false), [childDirty, setChildDirty] = useState(false), [error, setError] = useState(''), [width, setWidth] = useState(46), [isResizing, setIsResizing] = useState(false)
  const [panel, setPanel] = useState<'edit' | FollowUpSection>('edit'), [previewPane, setPreviewPane] = useState<'split' | 'edit' | 'preview'>('split')
  const [prepared, setPrepared] = useState<PreparedPreview | null>(null), [action, setAction] = useState<EventAction>(emptyAction), [actionSignal, setActionSignal] = useState(''), [actionKey, setActionKey] = useState(0), [actionDirty, setActionDirty] = useState(false)
  const { onDirtyChange } = props
  const failed = useRef(''), alive = useRef(true), saving = useRef(false), toolbar = useRef<HTMLDivElement>(null)
  const fingerprint = JSON.stringify([data, justification]), dirty = fingerprint !== baseline
  const plan = state.document, isPlan = plan.documentType === 'T1'
  const pending = dirty || busy || childDirty || actionDirty
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => { onDirtyChange(pending); return () => onDirtyChange(false) }, [pending, onDirtyChange])
  useEffect(() => {
    const topbar = window.document.querySelector('.topbar'), navigation = toolbar.current
    if (!topbar || !navigation) return
    const measure = () => navigation.closest<HTMLElement>('.plan-wizard')?.style.setProperty('--plan-topbar-height', Math.ceil(topbar.getBoundingClientRect().height) + 'px')
    measure(); const observer = new ResizeObserver(measure); observer.observe(topbar, { box: 'border-box' })
    return () => observer.disconnect()
  }, [panel])
  const save = useCallback(async () => {
    if (saving.current || !state.editable || !dirty) return !dirty
    saving.current = true; setBusy(true); setError('')
    const captured = fingerprint
    try {
      const saved = await api<EventState>('/work-plans/' + plan.id + '/event', 'PUT', { rowVersion: state.rowVersion, enabled: true, data, justification })
      if (!alive.current) return false
      setState(saved); setBaseline(captured); failed.current = ''; return true
    } catch (e) { if (alive.current) { failed.current = captured; setError(e instanceof Error ? e.message : 'No se pudo guardar el evento.') }; return false }
    finally { saving.current = false; if (alive.current) setBusy(false) }
  }, [state.rowVersion, state.editable, dirty, fingerprint, plan.id, data, justification, setState, setError, setBusy, setBaseline])
  useEffect(() => { if (!dirty || busy || !state.editable || failed.current === fingerprint) return; const timer = setTimeout(() => { void save() }, 900); return () => clearTimeout(timer) }, [dirty, busy, state.editable, fingerprint, save])
  useEffect(() => { const prevent = (e: BeforeUnloadEvent) => { if (pending) { e.preventDefault(); e.returnValue = '' } }; window.addEventListener('beforeunload', prevent); return () => window.removeEventListener('beforeunload', prevent) }, [pending])
  const complete = (a: EventAction) => !!a.title.trim() && !!a.date && !!a.startsAt && !!a.endsAt && a.responsibleIds.length > 0 && !!a.resources.trim() && (isPlan || a.percentage != null)
  async function navigate(next: number) {
    if (busy || next === step || next < 0 || next >= stepKeys.length) return
    if (childDirty || actionDirty) { setError('Guarde o cancele los cambios del formulario abierto antes de cambiar de sección.'); return }
    if (step === 2 && next === 3 && (!data.actions.length || !data.actions.every(complete))) {
      setError('Complete al menos una actividad con fecha, horario, responsables, recursos y resultados que correspondan.'); return
    }
    if (dirty && !(await save())) return
    if (step === 3) {
      try { const latest = await api<EventState>('/work-plans/' + plan.id + '/event'); setState(latest); setData(latest.data); setJustification(latest.document.justification); setBaseline(JSON.stringify([latest.data, latest.document.justification])) }
      catch (e) { setError(e instanceof Error ? e.message : 'No se pudo actualizar el documento.'); return }
    }
    if (next === 4) setPreviewPane('split')
    setError(''); setStep(next); setPrepared(null); props.onStepChange?.(stepKeys[next])
  }
  async function back() { if (busy) return; if (pending && !(await confirmAction('¿Descartar los cambios sin guardar y volver a Documentos?'))) return; props.onBack() }
  function field<K extends keyof EventData>(key: K, value: EventData[K]) { setData(d => ({ ...d, [key]: value })) }
  const childChanged = useCallback((value: boolean) => setChildDirty(value), [])
  const updatedPlan = useCallback((value: WorkPlan) => { setState(s => ({ ...s, document: value, rowVersion: value.rowVersion, editable: value.editable })) }, [setState])
  const preparedChanged = useCallback((value: PreparedPreview) => setPrepared(value), [])
  async function openReport() {
    try { const report = await api<WorkPlan>('/work-plans/' + plan.id + '/report', 'POST'); props.onDocumentOpen?.(report) }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo crear el informe.') }
  }
  const steps = ['Datos del evento', isPlan ? 'Justificación y objetivos' : 'Conclusiones', 'Desarrollo del evento', 'Anexos y opciones', 'Revisar y firmar']
  const backToEditor = () => setPanel('edit')
  if (panel === 'timeline') return <DocumentTimeline documentId={plan.id} title={plan.title} documentState={plan.documentState} documentType={plan.documentType} formalVersion={plan.formalVersion} onBack={backToEditor} onDirtyChange={props.onDirtyChange} />
  if (panel === 'rounds') return <ReviewHistory documentId={plan.id} title={plan.title} onBack={backToEditor} onDirtyChange={props.onDirtyChange} />
  if (panel === 'history') return <AuditViewer targetDocId={plan.id} title={plan.title} onBack={backToEditor} />
  const completed = data.actions.filter(complete).length
  const memberName = (a: EventAction) => a.responsibleIds.map(id => state.members.find(m => m.id === id)?.name ?? a.responsibleDisplay ?? 'Responsable no disponible').join(', ')
  return <section className="plan-wizard event-workspace">
    <header className="plan-wizard-header plan-editor-header">
      <div className="plan-editor-heading">
        <span className="section-kicker">{isPlan ? 'PLAN DE EVENTO · T1' : 'INFORME DE EVENTO · T2'}</span>
        <div className="plan-header-title-row">
          <button type="button" className="plan-back-btn" title="Volver a documentos" aria-label="Volver a documentos" disabled={busy} onClick={() => void back()}><Icon name="arrowLeft" size={20} /><span className="sr-only">Volver a documentos</span></button>
          <h1>{data.topic || plan.title}</h1>
        </div>
        <div className="document-status-line"><span className="status-badge">{plan.documentState === 'VALIDATED' ? 'Validado internamente' : plan.documentState === 'APPROVED' ? 'Aprobado' : plan.documentState === 'IN_REVIEW' ? 'En revisión' : 'Borrador'}</span><span>Versión formal {plan.formalVersion} · Ronda {plan.reviewRound}</span><span>{plan.groupName} · {plan.periodName}</span><span role="status" className={'document-dirty-indicator ' + (pending ? 'is-dirty' : 'is-clean')}>{busy ? 'Guardando…' : pending ? 'Cambios sin guardar' : 'Sin cambios pendientes'}</span></div>
      </div>
      <div className="plan-document-tools" role="group" aria-label="Acciones del documento">
        <DocumentFollowUp approved={false} disabled={pending} pendingChanges={pending} onOpen={section => { if (!pending) setPanel(section) }} />
        {isPlan && plan.documentState === 'APPROVED' && plan.canManage && !plan.archivedAt && <button type="button" disabled={pending} onClick={() => void openReport()}><Icon name="document" size={16} />Crear o abrir informe del evento</button>}
      </div>
    </header>
    <div className="plan-wizard-navigation plan-editor-toolbar" ref={toolbar}>
      <nav className="document-steps" aria-label="Pasos del evento">{steps.map((label, i) => <button type="button" className="secondary" key={label} aria-current={step === i ? 'step' : undefined} disabled={busy} onClick={() => void navigate(i)}><span>{i + 1}</span>{label}</button>)}</nav>
      <div className="plan-view-switch" role="group" aria-label="Distribución del espacio de trabajo">
        {([{ key: 'split', label: 'Vista dividida', icon: 'columns' }, { key: 'edit', label: step === 4 ? 'Revisión y firma' : 'Editar contenido', icon: 'edit' }, { key: 'preview', label: 'Previsualizar documento', icon: 'document' }] as const).map(view => <button key={view.key} type="button" className={'preview-tab-btn' + (previewPane === view.key ? ' is-active' : '')} aria-pressed={previewPane === view.key} title={view.label} aria-label={view.label} onClick={() => setPreviewPane(view.key)}><Icon name={view.icon} size={17} /></button>)}
      </div>
    </div>
    {error && <Toast message={error} onDismiss={() => setError('')} />}
    <div className={'plan-persistent-workspace' + (isResizing ? ' is-resizing' : '')} data-step={stepKeys[step]} data-pane={previewPane} style={{ '--editor-width': width + '%' } as CSSProperties}>
      <div className="plan-wizard-workspace plan-editor-pane live-preview-editor">
        {step === 3 && <AttachmentEditor targetDocId={plan.id} documentType={plan.documentType} onBack={() => void navigate(2)} onDirtyChange={childChanged} previousLabel="Desarrollo del evento" nextLabel="Revisar y firmar" onPrevious={async () => navigate(2)} onNext={async () => navigate(4)} />}
        {step === 4 && <DocumentPreparation targetDocId={plan.id} documentType={plan.documentType} mode="sign" externalPreview onPreparedChange={preparedChanged} onDocumentChange={updatedPlan} onDirtyChange={childChanged} onBack={() => void navigate(3)} onFinish={async () => props.onBack()} onPrevious={async () => navigate(3)} />}
        {step < 3 && <section className="card event-step-card">
          <div className="step-card-header"><span className="section-icon"><Icon name="calendar" /></span><div><span className="section-kicker">PASO {step + 1} DE {steps.length}</span><h2>{steps[step]}</h2></div></div>
          <fieldset disabled={!state.editable || busy}>
            {step === 0 && <>
              <section className="event-group" aria-label="Identificación del evento"><h3>Identificación</h3>
                <label>Tema del evento<input maxLength={500} value={data.topic} onChange={e => field('topic', e.target.value)} /></label>
                <div className="event-row"><label>Tipo de evento<select value={data.eventType} onChange={e => field('eventType', e.target.value)}><option value="">Seleccione</option>{eventTypes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>{data.eventType === 'OTHER' && <label>Otro tipo<input required maxLength={200} value={data.otherType} onChange={e => field('otherType', e.target.value)} /></label>}</div>
              </section>
              <section className="event-group" aria-label="Fecha y hora"><h3>Fecha y hora</h3>
                <div className="event-row event-row-4">{(['startsOn', 'endsOn', 'startsAt', 'endsAt'] as const).map((key, i) => <label key={key}>{['Fecha inicial', 'Fecha final', 'Hora inicial', 'Hora final'][i]}<input type={i < 2 ? 'date' : 'time'} value={data[key] ?? ''} onChange={e => field(key, e.target.value || null)} /></label>)}</div>
              </section>
              <section className="event-group" aria-label="Modalidad y lugar"><h3>Modalidad y lugar</h3>
                <div className="event-row"><label>Modalidad<select value={data.modality} onChange={e => field('modality', e.target.value)}><option value="">Seleccione</option><option value="PRESENTIAL">Presencial</option><option value="VIRTUAL">Virtual</option><option value="OTHER">Otra</option></select></label>{data.modality === 'OTHER' && <label>Otra modalidad<input required maxLength={200} value={data.otherModality} onChange={e => field('otherModality', e.target.value)} /></label>}</div>
                <label>Lugar o dirección virtual<input maxLength={2000} value={data.location} onChange={e => field('location', e.target.value)} /></label>
              </section>
              <section className="event-group" aria-label="Asistentes"><h3>Asistentes</h3>
                <div className="event-row event-row-5">{(['capacity', 'authorities', 'teachers', 'students', 'otherAttendees'] as const).filter(k => isPlan || k !== 'capacity').map(key => <label key={key}>{attendeeLabels[key]}<input type="number" min={0} step={1} value={data[key] ?? ''} onChange={e => field(key, e.target.value === '' ? null : Number(e.target.value))} /></label>)}</div>
              </section>
              <section className="event-group" aria-label="Logística y difusión"><h3>Logística y difusión</h3>
                <div className="event-row">{(['logistics', 'certificates', 'diffusion', 'source'] as const).map(key => <label key={key}>{outreachLabels[key]}<textarea rows={2} maxLength={key === 'source' ? 2000 : 4000} value={data[key]} onChange={e => field(key, e.target.value)} /></label>)}</div>
              </section>
              <section className="event-group" aria-label="Protección de datos"><h3>Protección de datos</h3>
                <label className="check"><input type="checkbox" checked={data.privacyNoticeEnabled} onChange={e => field('privacyNoticeEnabled', e.target.checked)} />Incluir nota de protección de datos</label>
                {data.privacyNoticeEnabled && <label>Nota<textarea required rows={4} maxLength={4000} value={data.privacyNotice} onChange={e => field('privacyNotice', e.target.value)} /></label>}
              </section>
            </>}
            {step === 1 && (isPlan ? <><label>Justificación<textarea rows={8} maxLength={50000} value={justification} onChange={e => setJustification(e.target.value)} /></label><label>Objetivo general<textarea rows={4} maxLength={10000} value={data.generalObjective} onChange={e => field('generalObjective', e.target.value)} /></label><label>Objetivos específicos<textarea rows={6} maxLength={10000} value={data.specificObjectives} onChange={e => field('specificObjectives', e.target.value)} /></label></> : <label>Conclusiones y/o recomendaciones<textarea rows={12} maxLength={10000} value={data.conclusions} onChange={e => field('conclusions', e.target.value)} /></label>)}
            {step === 2 && <>
              <div className="execution-results-summary"><span className="status-badge" role="status">{completed} de {data.actions.length} {data.actions.length === 1 ? 'actividad completa' : 'actividades completas'}</span><span className="execution-evidence-coverage">Cada actividad necesita fecha, horario, responsables y recursos{isPlan ? '' : ', además del porcentaje de cumplimiento'}.</span></div>
              {data.actions.length === 0 && <div className="improvement-empty"><Icon name="calendar" size={20} /><div><strong>El evento aún no tiene actividades</strong><p>Agregue al menos una actividad para poder continuar a Anexos.</p></div></div>}
              {data.actions.map((a, i) => <article className={'event-action-card' + (complete(a) ? '' : ' is-incomplete')} key={a.id}>
                <div className="event-action-header"><span className="activity-index-pill">#{i + 1}</span><h3>{a.title || 'Actividad sin título'}</h3>{!complete(a) && <span className="status-badge checklist-pending">Incompleta</span>}
                  <div className="row-actions"><button type="button" className="icon-button" aria-label={'Editar ' + (a.title || 'actividad ' + (i + 1))} title="Editar actividad" onClick={() => { setAction(a); setActionDirty(false); setActionSignal(crypto.randomUUID()) }}><Icon name="edit" size={16} /></button><button type="button" className="icon-button" aria-label={'Eliminar ' + (a.title || 'actividad ' + (i + 1))} title="Eliminar actividad" onClick={async () => { if (await confirmAction('¿Eliminar esta actividad del evento?')) field('actions', data.actions.filter(v => v.id !== a.id)) }}><Icon name="trash" size={16} /></button></div>
                </div>
                <dl className="event-action-facts">
                  <div><dt><Icon name="calendar" size={14} />Fecha y hora</dt><dd>{a.date ? a.date.split('-').reverse().join('/') : 'Fecha pendiente'} · {a.startsAt?.slice(0, 5) || '—'} a {a.endsAt?.slice(0, 5) || '—'}</dd></div>
                  <div><dt><Icon name="users" size={14} />Responsables</dt><dd>{a.responsibleIds.length ? memberName(a) : 'Sin responsables'}</dd></div>
                  <div><dt><Icon name="briefcase" size={14} />Recursos</dt><dd>{a.resources || 'Sin recursos registrados'}</dd></div>
                  {!isPlan && <div><dt><Icon name="chart" size={14} />Cumplimiento</dt><dd>{a.percentage == null ? 'Sin declarar' : a.percentage + ' %'}</dd></div>}
                </dl>
              </article>)}
            </>}
          </fieldset>
          {step === 2 && <ActionForm key={actionKey} label={data.actions.some(a => a.id === action.id) ? 'Editar actividad' : 'Agregar actividad'} modal openSignal={actionSignal} disabled={!state.editable || busy} dirty={actionDirty} onCancel={() => { setAction(emptyAction()); setActionDirty(false); setActionSignal('') }}
            actions={<button form={'event-action-' + action.id}><Icon name="check" size={15} />Aplicar actividad</button>}>
            <form id={'event-action-' + action.id} className="event-action-form" onChange={() => setActionDirty(true)} onSubmit={e => { e.preventDefault(); field('actions', data.actions.some(a => a.id === action.id) ? data.actions.map(a => a.id === action.id ? action : a) : [...data.actions, action]); setAction(emptyAction()); setActionDirty(false); setActionSignal(''); setActionKey(k => k + 1) }}>
              <label>Actividad<input required maxLength={2000} value={action.title} onChange={e => setAction(a => ({ ...a, title: e.target.value }))} /></label>
              <div className="event-row event-row-3"><label>Fecha<input type="date" value={action.date ?? ''} onChange={e => setAction(a => ({ ...a, date: e.target.value || null }))} /></label><label>Hora inicial<input type="time" value={action.startsAt ?? ''} onChange={e => setAction(a => ({ ...a, startsAt: e.target.value || null }))} /></label><label>Hora final<input type="time" value={action.endsAt ?? ''} onChange={e => setAction(a => ({ ...a, endsAt: e.target.value || null }))} /></label></div>
              <fieldset className="event-responsibles"><legend>Responsables</legend>
                <div className="event-chip-list">{state.members.map(m => { const selected = action.responsibleIds.includes(m.id); return <label className={'event-chip' + (selected ? ' is-selected' : '')} key={m.id}><input type="checkbox" checked={selected} onChange={e => setAction(a => ({ ...a, responsibleIds: e.target.checked ? [...a.responsibleIds, m.id] : a.responsibleIds.filter(id => id !== m.id) }))} />{selected && <Icon name="check" size={14} />}{m.name}</label> })}</div>
                <button type="button" className="link" onClick={() => { setActionDirty(true); setAction(a => ({ ...a, responsibleIds: state.members.map(m => m.id) })) }}>Seleccionar todos</button>
              </fieldset>
              <label>Recursos y/o presupuesto<textarea rows={3} maxLength={4000} value={action.resources} onChange={e => setAction(a => ({ ...a, resources: e.target.value }))} /></label>
              {!isPlan && <div className="event-row"><label>Porcentaje de cumplimiento<input type="number" min={0} max={100} step="0.1" value={action.percentage ?? ''} onChange={e => setAction(a => ({ ...a, percentage: e.target.value === '' ? null : Number(e.target.value) }))} /></label><label>Observaciones<textarea rows={2} maxLength={4000} value={action.observations} onChange={e => setAction(a => ({ ...a, observations: e.target.value }))} /></label></div>}
            </form>
          </ActionForm>}
          {step === 0 && <DocumentAuthorsEditor targetDocId={plan.id} version={state.rowVersion} disabled={dirty || busy} onDirtyChange={childChanged} onSaved={async () => { const next = await api<EventState>('/work-plans/' + plan.id + '/event'); setState(next) }} />}
          <div className="execution-step-footer">
            {state.editable && <div className="step-save-row">
              <span className={'step-save-status ' + (dirty ? 'is-dirty' : 'is-clean')}>{busy ? 'Guardando…' : dirty ? 'Hay cambios sin guardar' : 'Cambios guardados'}</span>
              <button type="button" className="primary-save-btn" disabled={!dirty || busy} onClick={() => void save()}><Icon name="check" size={14} /><span>Guardar borrador</span></button>
            </div>}
            <StepPagination previous={step > 0 ? { label: steps[step - 1], action: () => void navigate(step - 1) } : undefined} next={{ label: steps[step + 1], action: () => void navigate(step + 1) }} disabled={busy} />
          </div>
        </section>}
      </div>
      {previewPane === 'split' && <WorkspaceResizer value={width} onChange={setWidth} onResizingChange={setIsResizing} />}
      <PlanPreview event plan={plan} draft={{ title: plan.title, institutionalUnit: plan.institutionalUnit, career: plan.career, justification, objective: data.generalObjective }} step={stepKeys[step] === 'signing' ? 'signing' : stepKeys[step]} focus={isPlan ? 'JUSTIFICATION' : 'OBJECTIVE'} dirty={dirty} textDirty={dirty && justification !== plan.justification} prepared={prepared} />
    </div>
  </section>
}
