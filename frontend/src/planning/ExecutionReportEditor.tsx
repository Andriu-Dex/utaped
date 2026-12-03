import { DocumentReadOnlyNotice } from './DocumentReadOnlyNotice'
import { InstitutionalProvenance } from './InstitutionalProvenance'
import { StepPagination } from './StepPagination'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { api } from '../shared/api'
import { Toast } from '../shared/Toast'
import { Icon } from '../shared/Icon'
import { confirmAction } from '../shared/confirm-action'
import { DocumentAuthorsEditor } from './DocumentAuthorsEditor'
import { AttachmentEditor } from './AttachmentEditor'
import { DocumentPreparation } from './DocumentPreparation'
import { DocumentFollowUp, type FollowUpSection } from './DocumentFollowUp'
import { PlanPreview, type PreparedPreview } from './PlanPreview'
import { WorkspaceResizer } from './WorkspaceResizer'
import { PlanStepNavigationContext, type PlanStepGuard } from './PlanStepNavigation'
import { ReviewHistory } from '../workflow/ReviewHistory'
import { AuditViewer } from '../audit/AuditViewer'
import { DocumentTimeline } from './DocumentTimeline'
import type { WorkPlan } from './types'
import './document-workspace.css'

type Result = { activityId: string; percentage: number | null; observations: string }
type Action = { situation: string; action: string }
type Data = { basePlanId: string; baseFormalVersion: string; sequenceNumber: number; activityIds: string[]; results: Result[]; analysis: string; strengths: string; weaknesses: string; opportunities: string; threats: string; conclusions: string; recommendations: string; improvementActions: Action[]; evidenceLink: string }
type State = { document: WorkPlan; data: Data; activities: { id: string; title: string }[]; evidence: { coveredMedia: number; requiredMedia: number } | null }
type Narrative = 'analysis' | 'strengths' | 'weaknesses' | 'opportunities' | 'threats' | 'conclusions' | 'recommendations'
const steps = ['Información general', 'Actividades y resultados', 'Análisis FODA', 'Conclusiones y recomendaciones', 'Acciones de mejora', 'Anexos', 'Firma y finalización']
const narrativeLabels: Record<Narrative, string> = { analysis: 'Análisis de resultados', strengths: 'Fortalezas', weaknesses: 'Debilidades', opportunities: 'Oportunidades', threats: 'Amenazas', conclusions: 'Conclusiones', recommendations: 'Recomendaciones' }
const fodaQuadrants: { key: Narrative; hint: string }[] = [
  { key: 'strengths', hint: 'Interno · positivo' }, { key: 'weaknesses', hint: 'Interno · por mejorar' },
  { key: 'opportunities', hint: 'Externo · positivo' }, { key: 'threats', hint: 'Externo · riesgo' },
]
// Maps checklist sections reported by the server to the step that resolves them.
const requirementSteps: Record<string, number> = { Resultados: 1, 'Análisis de resultados': 2, 'Análisis FODA': 2, Conclusiones: 3, Recomendaciones: 3, Anexos: 5 }
const stepFromParam = (value?: string | null) => value && /^[0-6]$/.test(value) ? Number(value) : 0

export function ExecutionReportEditor({ initial, initialStep, onStepChange, onBack, onDirtyChange }: { initial: WorkPlan; initialStep?: string | null; onStepChange?: (step: string) => void; onBack: () => void; onDirtyChange: (value: boolean) => void }) {
  const [state, setState] = useState<State | null>(null), [draft, setDraft] = useState<Data | null>(null), [title, setTitle] = useState(initial.title)
  const [step, setStepState] = useState(stepFromParam(initialStep)), [panel, setPanel] = useState<'edit' | FollowUpSection>('edit'), [reload, setReload] = useState(0), [authorsDirty, setAuthorsDirty] = useState(false)
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false)
  const [previewPane, setPreviewPane] = useState<'split' | 'edit' | 'preview'>('split'), [editorWidth, setEditorWidth] = useState(50), [isResizing, setIsResizing] = useState(false)
  const [preparedPreview, setPreparedPreview] = useState<PreparedPreview | null>(null)
  const previewPrepared = useCallback((value: PreparedPreview) => setPreparedPreview(previous => value.busy && !value.artifact && previous?.artifact ? { ...value, artifact: previous.artifact, signed: previous.signed } : value), [])
  const [stepDirty, setStepDirty] = useState(false), [stepBusy, setStepBusy] = useState(false), [navigating, setNavigating] = useState(false)
  const stepGuard = useRef<PlanStepGuard | null>(null), toolbar = useRef<HTMLDivElement>(null)
  const registerStep = useCallback((guard: PlanStepGuard, pending: boolean) => {
    stepGuard.current = guard; setStepBusy(pending)
    return () => { if (stepGuard.current === guard) { stepGuard.current = null; setStepBusy(false) } }
  }, [])
  const contentForm = useRef<HTMLFormElement>(null)
  const [autosaving, setAutosaving] = useState(false), [autosaveFailed, setAutosaveFailed] = useState('')
  const writeLock = useRef(false), mounted = useRef(false)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const [loadFailed, setLoadFailed] = useState(false)
  const [previousStep, setPreviousStep] = useState(initialStep)
  if (previousStep !== initialStep) { setPreviousStep(initialStep); setStepState(stepFromParam(initialStep)); setPanel('edit') }
  const contentDirty = !!state && (JSON.stringify(state.data) !== JSON.stringify(draft) || state.document.title !== title), dirty = autosaving || contentDirty || authorsDirty || stepDirty
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false) }, [dirty, onDirtyChange])
  useEffect(() => { const leave = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }; window.addEventListener('beforeunload', leave); return () => window.removeEventListener('beforeunload', leave) }, [dirty])
  useEffect(() => { let active = true; api<State>('/execution-reports/' + initial.id).then(value => { if (active) { setState(value); setDraft(value.data); setTitle(value.document.title); setLoadFailed(false) } }).catch(e => { if (active) { setError(e.message); setLoadFailed(true) } }); return () => { active = false } }, [initial.id, reload])
  const loaded = state !== null
  useEffect(() => {
    const topbar = document.querySelector('.topbar'), navigation = toolbar.current
    if (!topbar || !navigation) return
    const measure = () => navigation.closest<HTMLElement>('.plan-wizard')?.style.setProperty('--plan-topbar-height', Math.ceil(topbar.getBoundingClientRect().height) + 'px')
    measure(); const observer = new ResizeObserver(measure); observer.observe(topbar, { box: 'border-box' })
    return () => observer.disconnect()
  }, [loaded])
  function setStep(index: number) { setStepState(index); onStepChange?.(String(index)) }
  async function choose(index: number) {
    if (index === step || index < 0 || index >= steps.length || writeLock.current || busy || stepBusy || navigating) return
    setNavigating(true)
    try {
      if (stepGuard.current) { if (!(await stepGuard.current('general'))) return }
      else if (contentDirty && index >= 5) { setError('Guarde los cambios antes de continuar a anexos o firma.'); return }
      else if (authorsDirty && !(await confirmAction('Hay cambios en los elaboradores sin guardar. ¿Cambiar de paso y descartarlos?'))) return
      // Annexes and signing change the server version; reload so the editable steps start from it.
      if (step >= 5) setReload(n => n + 1)
      if (index === 6) setPreviewPane('split')
      setError(''); setStep(index)
    } finally { setNavigating(false) }
  }
  useEffect(() => {
    const serialized = JSON.stringify({ title, draft })
    if (!state || !draft || !contentDirty || !state.document.editable || busy || autosaving || authorsDirty || step >= 5 || panel !== 'edit' || !title.trim() || autosaveFailed === serialized) return
    if (contentForm.current && !contentForm.current.checkValidity()) return
    const sentDraft = JSON.stringify(draft), sentTitle = title
    const timer = window.setTimeout(() => {
      if (writeLock.current) return
      writeLock.current = true; setAutosaving(true)
      api<State>('/execution-reports/' + initial.id, 'PUT', { ...draft, results: draft.results.filter(r => draft.activityIds.includes(r.activityId)), title, rowVersion: state.document.rowVersion }).then(value => {
        if (!mounted.current) return
        setState(value); setDraft(current => JSON.stringify(current) === sentDraft ? value.data : current); setTitle(current => current === sentTitle ? value.document.title : current); setAutosaveFailed('')
      }).catch(e => { if (mounted.current) { setAutosaveFailed(serialized); setError(e.message || 'No se pudo autoguardar; sus cambios se conservan.') } }).finally(() => { writeLock.current = false; if (mounted.current) setAutosaving(false) })
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [state, draft, title, contentDirty, busy, autosaving, authorsDirty, step, panel, autosaveFailed, initial.id])
  async function save(event: FormEvent) {
    event.preventDefault(); if (writeLock.current) return; if (!state || !draft || busy) return; setBusy(true); setError('')
    try { const value = await api<State>('/execution-reports/' + initial.id, 'PUT', { ...draft, results: draft.results.filter(r => draft.activityIds.includes(r.activityId)), title, rowVersion: state.document.rowVersion }); setState(value); setDraft(value.data); setTitle(value.document.title); setNotice('Informe de ejecución guardado. El Plan aprobado se conserva.') }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar; sus cambios se conservan.') } finally { setBusy(false) }
  }
  const returnToEditor = () => { setPanel('edit'); setReload(n => n + 1) }
  if (panel === 'timeline') return <DocumentTimeline documentId={initial.id} title={title} documentType="T3" formalVersion={state?.document.formalVersion} documentState={state?.document.documentState} onBack={returnToEditor} onDirtyChange={onDirtyChange} />
  if (panel === 'rounds') return <ReviewHistory documentId={initial.id} title={title} onBack={returnToEditor} onDirtyChange={onDirtyChange} />
  if (panel === 'history') return <AuditViewer targetDocId={initial.id} title={title} onBack={returnToEditor} />
  function result(id: string, patch: Partial<Result>) { setDraft(current => current && ({ ...current, results: current.results.some(r => r.activityId === id) ? current.results.map(r => r.activityId === id ? { ...r, ...patch } : r) : [...current.results, { activityId: id, percentage: null, observations: '', ...patch }] })) }
  function narrative(key: Narrative, rows: number) {
    if (!draft) return null
    return <label key={key}>{narrativeLabels[key]}<textarea rows={rows} maxLength={['strengths', 'weaknesses', 'opportunities', 'threats'].includes(key) ? 20000 : 50000} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} /></label>
  }
  const locked = busy || autosaving || stepBusy || navigating
  const doc = state?.document
  const withResult = draft ? draft.activityIds.filter(id => draft.results.some(r => r.activityId === id && r.percentage !== null)).length : 0
  return <PlanStepNavigationContext.Provider value={registerStep}><section className="plan-wizard execution-report-editor">
    <header className="plan-wizard-header plan-editor-header">
      <div className="plan-editor-heading">
        <span className="section-kicker">INFORME DE EJECUCIÓN · T3</span>
        <div className="plan-header-title-row">
          <button type="button" className="plan-back-btn" disabled={locked} title="Volver a documentos" aria-label="Volver a documentos"
            onClick={async () => { if (!dirty || await confirmAction('Hay cambios sin guardar. ¿Salir del Informe?')) onBack() }}>
            <Icon name="arrowLeft" size={20} />
            <span className="sr-only">Volver a documentos</span>
          </button>
          <h1>{title}</h1>
        </div>
        {doc && draft && <div className="document-status-line"><span className="status-badge">{doc.documentState === 'DRAFT' ? 'Borrador' : doc.documentState === 'VALIDATED' ? 'Validado internamente' : doc.documentState === 'APPROVED' ? 'Aprobado' : 'En revisión'}</span><span>Corte {draft.sequenceNumber} · Plan base versión {draft.baseFormalVersion} · Ronda {doc.reviewRound}</span><span>{doc.groupName} · {doc.periodName}</span><span role="status" className={'document-dirty-indicator ' + (dirty ? 'is-dirty' : 'is-clean')}>{autosaving ? 'Guardando…' : contentDirty && autosaveFailed === JSON.stringify({ title, draft }) ? 'Autoguardado pendiente' : dirty ? 'Cambios sin guardar' : 'Sin cambios pendientes'}</span></div>}
      </div>
      <div className="plan-document-tools" role="group" aria-label="Acciones del documento">
        <DocumentFollowUp approved={false} disabled={dirty || locked} pendingChanges={dirty} onOpen={section => { if (!dirty) setPanel(section) }} />
      </div>
    </header>
    {error && <Toast message={error} onDismiss={() => setError('')} />}{notice && <Toast tone="success" message={notice} onDismiss={() => setNotice('')} />}
    {!state || !draft || !doc ? loadFailed ? <div className="notice"><p>No se pudo cargar el Informe de ejecución.</p><button type="button" className="secondary" onClick={() => { setError(''); setLoadFailed(false); setReload(value => value + 1) }}>Reintentar carga del Informe</button></div> : <p role="status">Cargando Informe de ejecución…</p> : <>
      <div className="plan-wizard-navigation plan-editor-toolbar" ref={toolbar}>
        <nav className="document-steps" aria-label="Pasos del Informe de ejecución">{steps.map((label, i) => <button type="button" className="secondary" key={label} disabled={locked} aria-current={step === i ? 'step' : undefined} onClick={() => void choose(i)}><span>{i + 1}</span>{label}</button>)}</nav>
        <div className="plan-view-switch" role="group" aria-label="Distribución del espacio de trabajo">
          {([{ key: 'split', label: 'Vista dividida', icon: 'columns' }, { key: 'edit', label: step === 6 ? 'Revisión y firma' : 'Editar contenido', icon: 'edit' }, { key: 'preview', label: 'Previsualizar documento', icon: 'document' }] as const).map(view => <button key={view.key} type="button" className={'preview-tab-btn' + (previewPane === view.key ? ' is-active' : '')} aria-pressed={previewPane === view.key} title={view.label} aria-label={view.label} onClick={() => setPreviewPane(view.key)}><Icon name={view.icon} size={17} /></button>)}
        </div>
      </div>
      <div className={'plan-persistent-workspace' + (isResizing ? ' is-resizing' : '')} data-step={step === 6 ? 'signing' : step === 5 ? 'attachments' : 'general'} data-pane={previewPane} style={{ '--editor-width': editorWidth + '%' } as CSSProperties}>
        <div className="plan-wizard-workspace plan-editor-pane live-preview-editor">
          {step === 5 && <AttachmentEditor documentType="T3" targetDocId={initial.id} onDirtyChange={setStepDirty} onBack={() => void choose(4)} previousLabel="Acciones de mejora" nextLabel="Firma y finalización" onPrevious={async () => { setReload(n => n + 1); setStep(4) }} onNext={async () => { setPreviewPane('split'); setStep(6) }} />}
          {step === 6 && <DocumentPreparation externalPreview mode="sign" documentType="T3" targetDocId={initial.id} onPreparedChange={previewPrepared} onDirtyChange={setStepDirty} onBack={onBack} onFinish={async () => onBack()}
            onResolveSection={async section => { setReload(n => n + 1); setStep(section === 'attachments' ? 5 : 0) }}
            onResolveRequirement={async section => { const target = requirementSteps[section] ?? 4; if (target < 5) setReload(n => n + 1); setStep(target) }}
            onPrevious={async () => setStep(5)} />}
          {step < 5 && <section className="card execution-step-card">
            <div className="step-card-header"><span className="section-icon"><Icon name="document" /></span><div><span className="section-kicker">PASO {step + 1} DE {steps.length}</span><h2>{steps[step]}</h2></div></div>
            <DocumentReadOnlyNotice document={doc} />
            <form id={'execution-report-' + initial.id} ref={contentForm} onSubmit={save}><fieldset disabled={busy || authorsDirty || !doc.editable}>
              {step === 0 && <><label>Título del Informe de ejecución<input value={title} maxLength={200} required onChange={e => setTitle(e.target.value)} /></label><InstitutionalProvenance unit={doc.institutionalUnit} career={doc.career} unitType={doc.institutionalUnitType} inherited /></>}
              {step === 1 && <>
                <div className="execution-results-summary">
                  <span className="status-badge" role="status">{withResult} de {draft.activityIds.length} {draft.activityIds.length === 1 ? 'actividad seleccionada' : 'actividades seleccionadas'} con resultado</span>
                  <span className="execution-evidence-coverage">{state.evidence ? <>Cobertura de evidencias del Plan base: <strong>{state.evidence.coveredMedia}/{state.evidence.requiredMedia}</strong></> : 'Sin acceso a las evidencias del Plan base'}</span>
                </div>
                <p className="field-help">Seleccione las actividades de este corte. El porcentaje es declarado; la cobertura de evidencias es un indicador distinto.</p>
                {state.activities.map((activity, index) => { const selected = draft.activityIds.includes(activity.id), value = draft.results.find(r => r.activityId === activity.id); return <section key={activity.id} className={'report-result execution-result' + (selected ? ' is-selected' : '')}>
                  <label className="check"><input type="checkbox" checked={selected} onChange={e => setDraft({ ...draft, activityIds: e.target.checked ? [...draft.activityIds, activity.id] : draft.activityIds.filter(id => id !== activity.id), results: e.target.checked && !value ? [...draft.results, { activityId: activity.id, percentage: null, observations: '' }] : draft.results })} /><span>{activity.title}</span></label>
                  {selected && <div className="execution-result-fields"><label className="execution-percentage">Porcentaje<span className="execution-percentage-input"><input aria-label={'Porcentaje de ejecución de actividad ' + (index + 1)} type="number" min={0} max={100} step="0.01" value={value?.percentage ?? ''} onChange={e => result(activity.id, { percentage: e.target.value === '' ? null : Number(e.target.value) })} /><span aria-hidden="true">%</span></span></label><label>Observaciones del resultado<textarea aria-label={'Observaciones del resultado de actividad ' + (index + 1)} rows={2} maxLength={4000} value={value?.observations ?? ''} onChange={e => result(activity.id, { observations: e.target.value })} /></label></div>}
                </section> })}
              </>}
              {step === 2 && <>
                {narrative('analysis', 6)}
                <div className="foda-matrix">{fodaQuadrants.map(quadrant => <div key={quadrant.key} className={'foda-quadrant foda-' + quadrant.key}><span className="foda-hint">{quadrant.hint}</span>{narrative(quadrant.key, 5)}</div>)}</div>
              </>}
              {step === 3 && <>{narrative('conclusions', 7)}{narrative('recommendations', 7)}</>}
              {step === 4 && <>
                <p className="field-help">Relacione cada situación identificada con una acción de mejora. Puede dejar este apartado vacío si no aplica.</p>
                {draft.improvementActions.length === 0 && <div className="improvement-empty"><Icon name="check" size={20} /><div><strong>Sin acciones de mejora registradas</strong><p>Agregue una acción si el corte identificó una situación que requiere seguimiento.</p></div></div>}
                {draft.improvementActions.map((action, index) => <div className="improvement-action-card" key={index}>
                  <div className="improvement-action-header"><span className="section-kicker">ACCIÓN {index + 1}</span><button type="button" className="icon-button" title="Quitar acción" aria-label={'Quitar acción ' + (index + 1)} onClick={async () => { if (await confirmAction('¿Quitar esta acción de mejora?')) setDraft(current => current && ({ ...current, improvementActions: current.improvementActions.filter((_, i) => i !== index) })) }}><Icon name="trash" size={16} /></button></div>
                  <div className="grid"><label>Situación identificada<textarea rows={3} maxLength={2000} value={action.situation} required onChange={e => setDraft({ ...draft, improvementActions: draft.improvementActions.map((a, i) => i === index ? { ...a, situation: e.target.value } : a) })} /></label><label>Acción de mejora<textarea rows={3} maxLength={2000} value={action.action} required onChange={e => setDraft({ ...draft, improvementActions: draft.improvementActions.map((a, i) => i === index ? { ...a, action: e.target.value } : a) })} /></label></div>
                </div>)}
                <button type="button" className="secondary" disabled={draft.improvementActions.length >= 50} onClick={() => setDraft({ ...draft, improvementActions: [...draft.improvementActions, { situation: '', action: '' }] })}><Icon name="plus" size={16} />Agregar acción de mejora</button>
                <label>Enlace de evidencias<input type="url" placeholder="https://" maxLength={2000} value={draft.evidenceLink} aria-describedby={'evidence-link-help-' + initial.id} onChange={e => setDraft({ ...draft, evidenceLink: e.target.value })} /></label>
                <p className="field-help" id={'evidence-link-help-' + initial.id}>Opcional. Enlace institucional a la carpeta donde se conservan las evidencias del corte.</p>
              </>}
            </fieldset></form>
            {step === 0 && <DocumentAuthorsEditor targetDocId={initial.id} version={doc.rowVersion} disabled={busy || contentDirty} onDirtyChange={setAuthorsDirty} onSaved={async () => { setReload(n => n + 1) }} />}
            <div className="execution-step-footer">
              {doc.editable && <div className="step-save-row">
                <span className={'step-save-status ' + (contentDirty ? 'is-dirty' : 'is-clean')}>{autosaving ? 'Guardando…' : contentDirty ? 'Hay cambios sin guardar' : 'Cambios guardados'}</span>
                <button form={'execution-report-' + initial.id} className="primary-save-btn" disabled={busy || autosaving || !contentDirty || authorsDirty}><Icon name="check" size={14} /><span>Guardar Informe de ejecución</span></button>
              </div>}
              <StepPagination previous={step > 0 ? { label: steps[step - 1], action: () => void choose(step - 1) } : undefined} next={{ label: steps[step + 1], action: () => void choose(step + 1) }} disabled={locked} nextDisabled={step >= 4 && dirty} />
            </div>
          </section>}
        </div>
        {previewPane === 'split' && <WorkspaceResizer value={editorWidth} onChange={setEditorWidth} onResizingChange={setIsResizing} />}
        <PlanPreview plan={doc} draft={{ title, institutionalUnit: doc.institutionalUnit, career: doc.career, justification: doc.justification, objective: doc.objective }} step={step === 6 ? 'signing' : step === 5 ? 'attachments' : step === 4 ? 'matrix' : step === 0 ? 'general' : 'content'} focus={step === 1 ? 'JUSTIFICATION' : 'OBJECTIVE'} dirty={dirty} textDirty={contentDirty} prepared={step === 6 ? preparedPreview : null} />
      </div>
    </>}
  </section></PlanStepNavigationContext.Provider>
}
