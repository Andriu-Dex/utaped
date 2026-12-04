import { ReportActivityProposal } from './ReportActivityProposal'
import { DocumentReadOnlyNotice } from './DocumentReadOnlyNotice'
import { InstitutionalProvenance } from './InstitutionalProvenance'
import { StepPagination } from './StepPagination'
import { DocumentAuthorsEditor } from './DocumentAuthorsEditor'
import { confirmAction } from '../shared/confirm-action'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { api } from '../shared/api'
import { Toast } from '../shared/Toast'
import { DocumentLifecycle } from './DocumentLifecycle'
import { Icon } from '../shared/Icon'
import type { WorkPlan } from './types'
import { AttachmentEditor } from './AttachmentEditor'
import { DocumentPreparation } from './DocumentPreparation'
import { DocumentFollowUp, type FollowUpSection } from './DocumentFollowUp'
import { PlanPreview, type PreparedPreview } from './PlanPreview'
import { WorkspaceResizer } from './WorkspaceResizer'
import { PlanStepNavigationContext, type PlanStep, type PlanStepGuard } from './PlanStepNavigation'
import { ReviewHistory } from '../workflow/ReviewHistory'
import { AuditViewer } from '../audit/AuditViewer'
import { DocumentTimeline } from './DocumentTimeline'
import { WritingAssistant } from './WritingAssistant'
import './document-workspace.css'
import { EventDocumentRouter } from './EventWorkspace'

type Result = { activityId: string; percentage: number | null; observations: string }
type Delegation = { purpose: string; location: string; institution: string; contact: string; contactDetails: string; topic: string; agreement: string }
type ExecutionReference = { documentId: string; artifactId: string; reviewId: string; title: string; sequenceNumber: number; formalVersion: string; pdfHash: string }
type Data = { background: string; conclusions: string; improvements: string; results: Result[]; delegations: Delegation[]; basePlanId: string; baseFormalVersion: string; executionReferences?: ExecutionReference[] }
type State = { document: WorkPlan; data: Data; activities: { id: string; title: string }[]; evidence: { requiredMedia: number; coveredMedia: number } | null; executionOptions: ExecutionReference[] }
type Narrative = 'background' | 'conclusions' | 'improvements'
const steps = ['Información general', 'Antecedentes', 'Resultados', 'Conclusiones', 'Oportunidades de mejora', 'Delegaciones', 'Anexos', 'Previsualizar y firmar']
const narratives: Record<number, { key: Narrative; field: 'BACKGROUND' | 'CONCLUSIONS' | 'IMPROVEMENTS'; label: string; placeholder?: string }> = {
  1: { key: 'background', field: 'BACKGROUND', label: 'Antecedentes', placeholder: 'Documente el origen real del Plan y el propósito del Informe…' },
  3: { key: 'conclusions', field: 'CONCLUSIONS', label: 'Conclusiones' },
  4: { key: 'improvements', field: 'IMPROVEMENTS', label: 'Oportunidades de mejora' },
}
// Preview anchor per step: the draft view scrolls to the section the author is editing.
const previewSteps: { step: PlanStep; focus: 'JUSTIFICATION' | 'OBJECTIVE' }[] = [
  { step: 'general', focus: 'JUSTIFICATION' }, { step: 'content', focus: 'JUSTIFICATION' }, { step: 'matrix', focus: 'JUSTIFICATION' }, { step: 'content', focus: 'OBJECTIVE' },
  { step: 'content', focus: 'OBJECTIVE' }, { step: 'content', focus: 'OBJECTIVE' }, { step: 'attachments', focus: 'OBJECTIVE' }, { step: 'signing', focus: 'OBJECTIVE' },
]
const blankDelegation: Delegation = { purpose: '', location: '', institution: '', contact: '', contactDetails: '', topic: '', agreement: '' }
const followUpPanels = ['timeline', 'rounds', 'history'] as const
function stepFromParam(value?: string | number | null) {
  if (typeof value === 'number') return value
  if (value === 'attachments') return 6
  if (value === 'preparation') return 7
  return typeof value === 'string' && /^[0-7]$/.test(value) ? Number(value) : 0
}

export function ReportEditor(props: Parameters<typeof GeneralReportEditor>[0]) {
  return <EventDocumentRouter initial={props.initial} onBack={props.onBack} onDirtyChange={props.onDirtyChange} onDocumentOpen={props.onDocumentOpen} initialStep={props.initialStep == null ? null : String(props.initialStep)} onStepChange={props.onStepChange}><GeneralReportEditor {...props} /></EventDocumentRouter>
}
function GeneralReportEditor({ initial, initialStep, onStepChange, onBack, onDirtyChange, onDocumentOpen }: { initial: WorkPlan; onDocumentOpen?: (document: WorkPlan) => void; initialStep?: string | number | null; onStepChange?: (step: string) => void; onBack: () => void; onDirtyChange: (dirty: boolean) => void }) {
  const [document, setDocument] = useState(initial); const [lifecycleDirty, setLifecycleDirty] = useState(false)
  const initialPanel = followUpPanels.find(value => value === initialStep) ?? 'edit'
  const [state, setState] = useState<State | null>(null); const [draft, setDraft] = useState<Data | null>(null); const [title, setTitle] = useState(initial.title)
  const [step, setStepState] = useState(stepFromParam(initialStep))
  const [panel, setPanel] = useState<'edit' | FollowUpSection>(initialPanel)
  const [previousStep, setPreviousStep] = useState(initialStep)
  if (previousStep !== initialStep) { setPreviousStep(initialStep); if (initialPanel === 'edit') setStepState(stepFromParam(initialStep)); setPanel(initialPanel) }
  function setStep(next: number) { setStepState(next); onStepChange?.(String(next)) }
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false); const [reload, setReload] = useState(0)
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
  const contentDirty = !!state && (JSON.stringify(state.data) !== JSON.stringify(draft) || state.document.title !== title)
  const [proposalDirty, setProposalDirty] = useState(false)
  const [authorsDirty, setAuthorsDirty] = useState(false)
  const dirty = autosaving || proposalDirty || contentDirty || lifecycleDirty || authorsDirty || stepDirty
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false) }, [dirty, onDirtyChange])
  useEffect(() => { const leave = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = '' } }; window.addEventListener('beforeunload', leave); return () => window.removeEventListener('beforeunload', leave) }, [dirty])
  useEffect(() => { let active = true; api<State>('/reports/' + document.id).then(s => { if (active) { setState(s); setDraft(s.data); setTitle(s.document.title); setLoadFailed(false) } }).catch(e => { if (active) { setError(e.message); setLoadFailed(true) } }); return () => { active = false } }, [document.id, reload])
  const loaded = state !== null
  useEffect(() => {
    const topbar = window.document.querySelector('.topbar'), navigation = toolbar.current
    if (!topbar || !navigation) return
    const measure = () => navigation.closest<HTMLElement>('.plan-wizard')?.style.setProperty('--plan-topbar-height', Math.ceil(topbar.getBoundingClientRect().height) + 'px')
    measure(); const observer = new ResizeObserver(measure); observer.observe(topbar, { box: 'border-box' })
    return () => observer.disconnect()
  }, [loaded])
  useEffect(() => {
    const serialized = JSON.stringify({ title, draft })
    if (!state || !draft || !contentDirty || !state.document.editable || busy || autosaving || authorsDirty || step >= 6 || panel !== 'edit' || !title.trim() || autosaveFailed === serialized) return
    if (contentForm.current && !contentForm.current.checkValidity()) return
    const sentDraft = JSON.stringify(draft), sentTitle = title
    const timer = window.setTimeout(() => {
      if (writeLock.current) return
      writeLock.current = true; setAutosaving(true)
      api<State>('/reports/' + document.id, 'PUT', { ...draft, executionReportIds: (draft.executionReferences ?? []).map(c => c.documentId), title, rowVersion: state.document.rowVersion }).then(value => {
        if (!mounted.current) return
        setState(value); setDraft(current => JSON.stringify(current) === sentDraft ? value.data : current); setTitle(current => current === sentTitle ? value.document.title : current); setAutosaveFailed('')
      }).catch(e => { if (mounted.current) { setAutosaveFailed(serialized); setError(e.message || 'No se pudo autoguardar; sus cambios se conservan.') } }).finally(() => { writeLock.current = false; if (mounted.current) setAutosaving(false) })
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [state, draft, title, contentDirty, busy, autosaving, authorsDirty, step, panel, autosaveFailed, document.id])
  async function save(event: FormEvent) {
    event.preventDefault(); if (writeLock.current) return; if (!state || !draft) return; setBusy(true); setError('')
    try { const s = await api<State>('/reports/' + document.id, 'PUT', { ...draft, executionReportIds: (draft.executionReferences ?? []).map(c => c.documentId), title, rowVersion: state.document.rowVersion }); setState(s); setDraft(s.data); setNotice('Informe guardado. El Plan base se conserva.') }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar. Sus cambios se conservan.') } finally { setBusy(false) }
  }
  async function choose(next: number) {
    if (next === step || next < 0 || next >= steps.length || writeLock.current || busy || stepBusy || navigating) return
    setNavigating(true)
    try {
      if (stepGuard.current) { if (!(await stepGuard.current('general'))) return }
      else if (proposalDirty && !(await confirmAction('¿Descartar la actividad propuesta sin enviar?'))) return
      else if (next >= 6 && (contentDirty || lifecycleDirty)) { setError('Guarde los cambios antes de abrir anexos o firma.'); return }
      else if (authorsDirty && !(await confirmAction('Hay cambios en los elaboradores sin guardar. ¿Cambiar de paso y descartarlos?'))) return
      // Annexes and signing change the server version; reload so the editable steps start from it.
      if (step >= 6) setReload(n => n + 1)
      if (next === 7) setPreviewPane('split')
      setError(''); setStep(next)
    } finally { setNavigating(false) }
  }
  const returnToEditor = () => { setPanel('edit'); onStepChange?.(String(step)); setReload(r => r + 1) }
  if (panel === 'timeline') return <DocumentTimeline documentId={document.id} title={title} documentType="T2" formalVersion={state?.document.formalVersion} documentState={state?.document.documentState} onBack={returnToEditor} onDirtyChange={onDirtyChange} onOpenDocument={onDocumentOpen ? docId => { api<WorkPlan>('/work-plans/' + docId).then(onDocumentOpen) } : undefined} />
  if (panel === 'rounds') return <ReviewHistory documentId={document.id} title={title} onBack={returnToEditor} onDirtyChange={onDirtyChange} />
  if (panel === 'history') return <AuditViewer targetDocId={document.id} title={title} onBack={returnToEditor} />
  const current = state?.document
  const locked = busy || autosaving || stepBusy || navigating
  const declared = draft ? draft.results.filter(r => typeof r.percentage === 'number').length : 0
  const narrative = narratives[step]
  return <PlanStepNavigationContext.Provider value={registerStep}><section className="plan-wizard report-editor">
    <header className="plan-wizard-header plan-editor-header">
      <div className="plan-editor-heading">
        <span className="section-kicker">INFORME FINAL · T2</span>
        <div className="plan-header-title-row">
          <button type="button" className="plan-back-btn" disabled={locked} title="Volver a documentos" aria-label="Volver a documentos"
            onClick={async () => { if (!dirty || (await confirmAction('Hay cambios sin guardar. ¿Salir?'))) onBack() }}>
            <Icon name="arrowLeft" size={20} />
            <span className="sr-only">Volver a documentos</span>
          </button>
          <h1>{title}</h1>
        </div>
        {current && draft && <div className="document-status-line"><span className="status-badge">{current.documentState === 'DRAFT' ? 'Borrador' : current.documentState === 'VALIDATED' ? 'Validado internamente' : current.documentState === 'APPROVED' ? 'Aprobado' : 'En revisión'}</span><span>Versión formal {current.formalVersion} · Ronda {current.reviewRound}</span><span>Plan base versión {draft.baseFormalVersion} · {current.groupName} · {current.periodName}</span><span className={'document-dirty-indicator ' + (dirty ? 'is-dirty' : 'is-clean')}>{autosaving ? 'Guardando…' : dirty ? 'Cambios sin guardar' : 'Sin cambios pendientes'}</span></div>}
      </div>
      <div className="plan-document-tools" role="group" aria-label="Acciones del documento">
        <DocumentFollowUp approved={false} disabled={dirty || locked} pendingChanges={dirty} onOpen={section => { if (!dirty) setPanel(section) }} />
      </div>
    </header>
    {error && <Toast message={error} onDismiss={() => setError('')} />}{notice && <Toast tone="success" message={notice} onDismiss={() => setNotice('')} />}
    {!state || !draft || !current ? loadFailed ? <div className="notice"><p>No se pudo cargar el Informe.</p><button type="button" className="secondary" onClick={() => { setError(''); setLoadFailed(false); setReload(value => value + 1) }}>Reintentar carga del Informe</button></div> : <p role="status">Cargando Informe…</p> : <>
      <div className="plan-wizard-navigation plan-editor-toolbar" ref={toolbar}>
        <nav className="document-steps" aria-label="Pasos del Informe">{steps.map((label, i) => <button key={label} type="button" className="secondary" aria-current={step === i ? 'step' : undefined} onClick={() => void choose(i)} disabled={locked}><span>{i + 1}</span>{label}</button>)}</nav>
        <div className="plan-view-switch" role="group" aria-label="Distribución del espacio de trabajo">
          {([{ key: 'split', label: 'Vista dividida', icon: 'columns' }, { key: 'edit', label: step === 7 ? 'Revisión y firma' : 'Editar contenido', icon: 'edit' }, { key: 'preview', label: 'Previsualizar documento', icon: 'document' }] as const).map(view => <button key={view.key} type="button" className={'preview-tab-btn' + (previewPane === view.key ? ' is-active' : '')} aria-pressed={previewPane === view.key} title={view.label} aria-label={view.label} onClick={() => setPreviewPane(view.key)}><Icon name={view.icon} size={17} /></button>)}
        </div>
      </div>
      <div className={'plan-persistent-workspace' + (isResizing ? ' is-resizing' : '')} data-step={step === 7 ? 'signing' : step === 6 ? 'attachments' : 'general'} data-pane={previewPane} style={{ '--editor-width': editorWidth + '%' } as CSSProperties}>
        <div className="plan-wizard-workspace plan-editor-pane live-preview-editor">
          {step === 6 && <AttachmentEditor documentType="T2" targetDocId={document.id} onDirtyChange={setStepDirty} onBack={() => void choose(5)} previousLabel="Delegaciones" nextLabel="Previsualizar y firmar" onPrevious={async () => { setReload(n => n + 1); setStep(5) }} onNext={async () => { setPreviewPane('split'); setStep(7) }} />}
          {step === 7 && <DocumentPreparation externalPreview mode="sign" documentType="T2" targetDocId={document.id} onPreparedChange={previewPrepared} onDirtyChange={setStepDirty} onBack={onBack} onFinish={async () => onBack()}
            onResolveSection={async section => { setReload(n => n + 1); setStep(section === 'attachments' ? 6 : 0) }}
            onResolveRequirement={async section => { const target = section === 'Evidencias' ? 2 : Math.max(0, steps.indexOf(section)); if (target < 6) setReload(n => n + 1); setStep(target) }}
            onPrevious={async () => setStep(6)} />}
          {step < 6 && <>
            <section className="card report-step-card">
              <div className="step-card-header"><span className="section-icon"><Icon name="document" /></span><div><span className="section-kicker">PASO {step + 1} DE {steps.length}</span><h2>{steps[step]}</h2></div></div>
              <DocumentReadOnlyNotice document={current} />
              <form id={'report-' + document.id} ref={contentForm} onSubmit={save}><fieldset disabled={busy || authorsDirty || !current.editable}>
                {step === 0 && <>
                  <label>Título del Informe<input required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} /></label>
                  <InstitutionalProvenance unit={current.institutionalUnit} career={current.career} unitType={current.institutionalUnitType} inherited />
                  <fieldset className="report-references"><legend>Informes de ejecución de referencia</legend>
                    <p className="field-help">Este Informe tiene identidad, artefactos y flujo propios. Sus actividades proceden del Plan aprobado; seleccione los cortes aprobados que respalda.</p>
                    {state.executionOptions.length ? <div className="report-reference-list">{state.executionOptions.map(cut => { const selected = draft.executionReferences?.some(c => c.documentId === cut.documentId) ?? false; return <label key={cut.documentId} className={'report-reference-card' + (selected ? ' is-selected' : '')}><input type="checkbox" checked={selected} onChange={e => setDraft({ ...draft, executionReferences: e.currentTarget.checked ? [...(draft.executionReferences ?? []), cut] : (draft.executionReferences ?? []).filter(c => c.documentId !== cut.documentId) })} /><span><strong>Corte {cut.sequenceNumber}</strong><span>{cut.title}</span><small>Versión {cut.formalVersion}</small></span></label> })}</div>
                      : <div className="improvement-empty"><Icon name="clock" size={20} /><div><strong>Aún no hay cortes aprobados de este Plan</strong><p>Puede preparar el borrador; deberá seleccionar un corte aprobado antes de firmar.</p></div></div>}
                  </fieldset>
                </>}
                {narrative && <>
                  <div className="field-header-row">
                    <label htmlFor={'report-' + narrative.key + '-' + document.id}>{narrative.label}</label>
                    <div className="field-header-actions">
                      <WritingAssistant key={narrative.key} documentId={document.id} rowVersion={current.rowVersion} field={narrative.field} label={narrative.label} value={draft[narrative.key]} disabled={busy || !current.editable} onApply={text => setDraft({ ...draft, [narrative.key]: text })} />
                    </div>
                  </div>
                  <textarea id={'report-' + narrative.key + '-' + document.id} rows={14} maxLength={50000} value={draft[narrative.key]} placeholder={narrative.placeholder} onChange={e => setDraft({ ...draft, [narrative.key]: e.target.value })} />
                </>}
                {step === 2 && <>
                  <div className="execution-results-summary">
                    <span className="status-badge" role="status">{declared} de {draft.results.length} {draft.results.length === 1 ? 'actividad' : 'actividades'} con resultado</span>
                    <span className="execution-evidence-coverage">{state.evidence ? <>Cobertura de medios del Plan base: <strong>{state.evidence.coveredMedia}/{state.evidence.requiredMedia}</strong></> : 'Sin acceso a las evidencias del Plan base'}</span>
                  </div>
                  <p className="field-help">El porcentaje de ejecución se declara por actividad; no se calcula a partir de la cantidad de PDFs.</p>
                  {draft.results.map((r, i) => {
                    const pct = typeof r.percentage === 'number' ? r.percentage : null
                    return <section className="report-result execution-result is-selected" key={r.activityId}>
                      <div className="report-result-header">
                        <span className="activity-index-pill">#{i + 1}</span>
                        <h3>{state.activities.find(a => a.id === r.activityId)?.title}</h3>
                        <span className={'status-badge ' + (pct !== null && pct >= 100 ? 'active' : '')}>{pct === null ? 'Sin declarar' : pct >= 100 ? 'Completo' : pct > 0 ? 'En ejecución' : 'Sin avance'}</span>
                      </div>
                      <div className="execution-result-fields">
                        <label className="execution-percentage">Porcentaje<span className="execution-percentage-input"><input aria-label={'Porcentaje de ejecución de actividad ' + (i + 1)} type="number" min="0" max="100" step="0.01" value={r.percentage ?? ''} onChange={e => setDraft({ ...draft, results: draft.results.map(v => v.activityId === r.activityId ? { ...v, percentage: e.target.value === '' ? null : Number(e.target.value) } : v) })} /><span aria-hidden="true">%</span></span></label>
                        <label>Observaciones<textarea aria-label={'Observaciones de actividad ' + (i + 1)} maxLength={4000} rows={2} value={r.observations} onChange={e => setDraft({ ...draft, results: draft.results.map(v => v.activityId === r.activityId ? { ...v, observations: e.target.value } : v) })} /></label>
                      </div>
                    </section>
                  })}
                </>}
                {step === 5 && <>
                  <p className="field-help">Complete esta sección únicamente cuando existan delegaciones o gestiones aplicables.</p>
                  {draft.delegations.length === 0 && <div className="improvement-empty"><Icon name="check" size={20} /><div><strong>Sin delegaciones registradas</strong><p>Si la comisión no realizó delegaciones o gestiones externas, puede continuar a Anexos.</p></div></div>}
                  {draft.delegations.map((d, i) => <div className="delegation-card" key={i}>
                    <div className="delegation-card-header">
                      <h3>Delegación {i + 1}</h3>
                      <button type="button" className="icon-button" title={'Eliminar delegación ' + (i + 1)} aria-label={'Eliminar delegación ' + (i + 1)} onClick={async () => { if (await confirmAction('¿Quitar esta delegación del borrador?')) setDraft(value => value && ({ ...value, delegations: value.delegations.filter((_, n) => n !== i) })) }}><Icon name="trash" size={16} /></button>
                    </div>
                    <div className="delegation-grid">{([['purpose', 'Nombre o propósito', true], ['location', 'Ciudad, país o institución', false], ['institution', 'Entidad', false], ['contact', 'Persona y cargo de contacto', false], ['contactDetails', 'Correo o teléfono', false], ['topic', 'Tema tratado', true], ['agreement', 'Compromiso, responsable y plazo', true]] as const).map(([key, label, isFullWidth]) => <label key={key} className={isFullWidth ? 'full-width' : undefined}>{label}<input maxLength={key === 'topic' || key === 'agreement' ? 2000 : 500} required={key === 'purpose'} value={d[key]} onChange={e => setDraft({ ...draft, delegations: draft.delegations.map((v, n) => n === i ? { ...v, [key]: e.target.value } : v) })} /></label>)}</div>
                  </div>)}
                  <button type="button" className="secondary" disabled={draft.delegations.length >= 100} onClick={() => setDraft({ ...draft, delegations: [...draft.delegations, blankDelegation] })}><Icon name="plus" size={16} />Agregar delegación</button>
                </>}
              </fieldset></form>
              {step === 4 && current.documentState === 'APPROVED' && current.canManage && !current.archivedAt && <ReportActivityProposal documentId={document.id} onDirtyChange={setProposalDirty} />}
              {step === 0 && <DocumentAuthorsEditor targetDocId={document.id} version={current.rowVersion} disabled={busy || contentDirty} onDirtyChange={setAuthorsDirty} onSaved={async () => { setReload(value => value + 1) }} />}
              <div className="execution-step-footer">
                {current.editable && <div className="step-save-row">
                  <span role="status" className={'step-save-status ' + (dirty ? 'is-dirty' : 'is-clean')}>{autosaving ? 'Guardando…' : dirty ? 'Cambios sin guardar' : 'Contenido guardado'}</span>
                  <button form={'report-' + document.id} className="primary-save-btn" disabled={busy || autosaving || !contentDirty || authorsDirty}><Icon name="check" size={14} /><span>{busy ? 'Guardando…' : 'Guardar Informe'}</span></button>
                </div>}
                <StepPagination previous={step > 0 ? { label: steps[step - 1], action: () => void choose(step - 1) } : undefined} next={{ label: steps[step + 1], action: () => void choose(step + 1) }} disabled={locked} nextDisabled={step >= 5 && dirty} />
              </div>
            </section>
            {step === 0 && <DocumentLifecycle plan={current} disabled={busy || contentDirty || authorsDirty} onDirtyChange={setLifecycleDirty} onChange={p => { if (p.archivedAt && p.documentState === 'DRAFT') { onBack(); return }; if (p.id !== document.id && onDocumentOpen) onDocumentOpen(p); else { setDocument(p); setState(null); setStep(0); setReload(n => n + 1) } }} />}
          </>}
        </div>
        {previewPane === 'split' && <WorkspaceResizer value={editorWidth} onChange={setEditorWidth} onResizingChange={setIsResizing} />}
        <PlanPreview plan={current} draft={{ title, institutionalUnit: current.institutionalUnit, career: current.career, justification: current.justification, objective: current.objective }} step={previewSteps[step].step} focus={previewSteps[step].focus} dirty={dirty} textDirty={contentDirty} prepared={step === 7 ? preparedPreview : null} />
      </div>
    </>}
  </section></PlanStepNavigationContext.Provider>
}
