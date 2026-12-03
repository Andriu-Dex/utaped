import { confirmAction } from '../shared/confirm-action'
import { Toast } from '../shared/Toast'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, download } from '../shared/api'
import { DocumentConsultation } from './DocumentConsultation'
import { WorkPlanEditor } from './WorkPlanEditor'
import type { WorkPlan, PlanOptions, PlanPage } from './types'
import { Icon } from '../shared/Icon'
import { ExecutionReportEditor } from './ExecutionReportEditor'
import { ReportEditor } from './ReportEditor'
import { DocumentCreation } from './DocumentCreation'
import { ActionForm } from '../shared/ActionForm'
import { DocumentArchiveDialog } from './DocumentArchiveDialog'

const stateFilters = [['', 'Todos'], ['DRAFT', 'Borradores'], ['IN_REVIEW', 'En revisión'], ['APPROVED', 'Aprobados'], ['ARCHIVED', 'Archivados']] as const

function updatedLabel(value: string) {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(value)) / 60_000))
  if (minutes < 1) return 'Hace un momento'
  if (minutes < 60) return 'Hace ' + minutes + ' min'
  const hours = Math.round(minutes / 60)
  if (hours < 24) return 'Hace ' + hours + ' h'
  const days = Math.round(hours / 24)
  if (days === 1) return 'Ayer'
  if (days < 7) return 'Hace ' + days + ' días'
  return new Date(value).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function WorkPlans({
  accountId,
  onDirtyChange,
  initialDocId,
  initialStep,
  onDocumentSelect,
  onStepChange,
  createSignal = 0,
}: {
  accountId: string
  createSignal?: number
  onDirtyChange: (dirty: boolean) => void
  initialDocId?: string | null
  initialStep?: string | null
  onDocumentSelect?: (docId: string | null, step?: string | null) => void
  onStepChange?: (step: string) => void
}) {
  const [options, setOptions] = useState<PlanOptions | null>(null)
  const [result, setResult] = useState<PlanPage | null>(null)
  const [selected, setSelected] = useState<WorkPlan | null>(null)
  const [seenCreate, setSeenCreate] = useState(0)
  // Once a document is open the request is consumed, so returning to the list does not reopen the dialog.
  if (selected && createSignal && seenCreate !== createSignal) setSeenCreate(createSignal)
  const createOpenSignal = createSignal && createSignal !== seenCreate ? 'create-' + createSignal : undefined
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false)
  const [listFailed, setListFailed] = useState(false)
  const [filters, setFilters] = useState({ groupId: '', periodId: '', query: '', sort: 'UPDATED_DESC', state: '', page: 0 })
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [creationDirty, setCreationDirty] = useState(false); const [creationKey, setCreationKey] = useState(0)
  const creationChanged = useCallback((dirty: boolean) => { setCreationDirty(dirty) }, [])
  const [archiveTarget, setArchiveTarget] = useState<PlanPage['items'][number] | null>(null)
  const [archiveDirty, setArchiveDirty] = useState(false), [success, setSuccess] = useState('')
  const listHeading = useRef<HTMLHeadingElement>(null), focusList = useRef(false)
  useEffect(() => { onDirtyChange(creationDirty || archiveDirty) }, [creationDirty, archiveDirty, onDirtyChange])
  useEffect(() => { if (!loading && focusList.current) { listHeading.current?.focus(); focusList.current = false } }, [loading, result])
  const [reload, setReload] = useState(0)
  const [periodInitialized, setPeriodInitialized] = useState(false)
  const periodInitialization = useRef(false)

  useEffect(() => {
    let active = true
    if (initialDocId) {
      api<WorkPlan>('/work-plans/' + initialDocId)
        .then(plan => { if (active) setSelected(plan) })
        .catch(e => {
          if (active) {
            setError(e.message)
            setSelected(null)
            onDocumentSelect?.(null)
          }
        })
    } else {
      Promise.resolve().then(() => {
        if (active) setSelected(current => (current ? null : current))
      })
    }
    return () => { active = false }
  }, [initialDocId, onDocumentSelect])

  useEffect(() => {
    let active = true
    api<PlanOptions>('/work-plans/options').then(value => {
      if (!active) return
      setOptions(value)
      const initialize = !periodInitialization.current
      periodInitialization.current = true
      setFilters(previous => !initialize ? previous : { ...previous, periodId: (value.periods.filter(period => period.current).length === 1 ? value.periods.find(period => period.current)!.id : '') })
      setPeriodInitialized(true)
    }).catch(e => { if (active) { setError(e.message); setListFailed(true); setLoading(false) } })
    return () => { active = false }
  }, [reload])

  useEffect(() => {
    if (!periodInitialized) return
    const controller = new AbortController()
    const query = new URLSearchParams({ page: String(filters.page), query: filters.query, sort: filters.sort, state: filters.state })
    if (filters.groupId) query.set('groupId', filters.groupId)
    if (filters.periodId) query.set('periodId', filters.periodId)
    api<PlanPage>('/work-plans?' + query, 'GET', undefined, controller.signal).then(value => {
      if (!controller.signal.aborted) { setResult(value); setListFailed(false); setError(''); setLoading(false) }
    }).catch(e => { if (!controller.signal.aborted) { setError(e.message); setResult(null); setListFailed(true); setLoading(false) } })
    return () => controller.abort()
  }, [filters, reload, periodInitialized])

  async function open(id: string) {
    if (creationDirty && !(await confirmAction('¿Descartar los datos del nuevo documento?'))) return
    setCreationKey(n => n + 1); creationChanged(false)
    setBusy(true); setError('')
    try {
      const plan = await api<WorkPlan>('/work-plans/' + id)
      setSelected(plan)
      onDocumentSelect?.(plan.id, 'general')
    }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo abrir el Plan.') } finally { setBusy(false) }
  }

  if (selected && selected.teacherId !== accountId) return <DocumentConsultation key={selected.id} initial={selected} accountId={accountId} initialStep={initialStep} onStepChange={onStepChange} onDirtyChange={onDirtyChange} onBack={() => { setSelected(null); setLoading(true); setReload(value => value + 1); onDocumentSelect?.(null) }} />
  if (selected?.documentType === 'T3') return <ExecutionReportEditor key={selected.id} initial={selected} initialStep={initialStep} onStepChange={onStepChange} onDirtyChange={onDirtyChange} onBack={() => { setSelected(null); setReload(n => n + 1); onDocumentSelect?.(null) }} />
  if (selected?.documentType === 'T2') {
    return (
      <ReportEditor
        key={selected.id}
        initial={selected}
        initialStep={initialStep}
        onStepChange={step => onStepChange?.(String(step))}
        onDirtyChange={onDirtyChange}
        onDocumentOpen={document => { setSelected(document); onDocumentSelect?.(document.id, document.documentType === 'T2' ? '0' : 'general') }}
        onBack={() => {
          setSelected(null)
          setLoading(true)
          setReload(n => n + 1)
          onDocumentSelect?.(null)
        }}
      />
    )
  }
  if (selected) {
    return (
      <WorkPlanEditor
        key={selected.id}
        initial={selected}
        defaultJustification={options?.defaultJustification}
        initialSection={initialStep}
        onSectionChange={sec => onStepChange?.(sec)}
        onDirtyChange={onDirtyChange}
        onDocumentOpen={document => { setSelected(document); onDocumentSelect?.(document.id, document.documentType === 'T2' ? '0' : 'general') }}
        onBack={() => {
          setSelected(null)
          setLoading(true)
          setReload(n => n + 1)
          onDocumentSelect?.(null)
        }}
      />
    )
  }
  if (initialDocId && !selected && !error) {
    return (
      <section>
        <span className="section-kicker">ESPACIO DOCUMENTAL</span>
        <h1>Documentos</h1>
        <p role="status">Cargando documento…</p>
      </section>
    )
  }

  const canCreate = !!options && (options.scopes.some(scope => scope.canCreate || scope.canCreateEvent) || options.canCreateDerived)
  return <section className="documents-page">
    <header className="tracking-home-header">
      <div>
        <span className="section-kicker">ESPACIO DOCUMENTAL</span>
        <h1>Documentos</h1>
        <p className="muted">Planes de Trabajo T1 e Informes T2 de sus ámbitos institucionales. La edición corresponde al responsable principal.</p>
      </div>
      {canCreate && <div className="tracking-home-actions"><ActionForm modal label="Crear documento" openSignal={createOpenSignal} dirty={creationDirty} disabled={busy || loading || listFailed} onCancel={() => { setCreationKey(n => n + 1); creationChanged(false) }}><DocumentCreation key={creationKey} options={options} busy={busy || loading} onBusyChange={setBusy} onDirtyChange={creationChanged} onCreated={document => { creationChanged(false); setSelected(document); onDocumentSelect?.(document.id, 'general') }} /></ActionForm></div>}
    </header>
    {error && <Toast message={error} />}
    {success && <Toast message={success} tone="success" onDismiss={() => setSuccess('')} />}
    {archiveTarget && <DocumentArchiveDialog key={archiveTarget.id} plan={archiveTarget} onDirtyChange={setArchiveDirty} onCancel={() => setArchiveTarget(null)} onComplete={() => {
      setSuccess(archiveTarget.documentState === 'DRAFT' ? 'Borrador descartado.' : 'Documento archivado. Se conservan sus firmas e historial.')
      setArchiveTarget(null); focusList.current = true; setLoading(true)
      if (result?.items.length === 1 && filters.page > 0 && archiveTarget.documentState === 'DRAFT') setFilters(f => ({ ...f, page: f.page - 1 }))
      else setReload(n => n + 1)
    }} />}
    {createOpenSignal && options && !canCreate && <p className="notice" role="status">Por ahora no tiene comisiones o unidades donde crear documentos. Solicite la asignación a administración.</p>}
    {!options && loading ? <p role="status">Cargando documentos…</p> : <>
      <section className="card documents-list-card">
        <h2 ref={listHeading} tabIndex={-1} className="sr-only">Mis documentos</h2>
        <form className="filter-toolbar document-list-filters" onSubmit={e => { e.preventDefault(); setLoading(true); setFilters(f => ({ ...f, query: search, page: 0 })) }}>
          <label>Buscar por título<input maxLength={200} placeholder="Escriba palabras del título…" value={search} onChange={e => { const value = e.currentTarget.value; setSearch(value); setResult(null); setLoading(true); setFilters(f => ({ ...f, query: value, page: 0 })) }} /></label>
          <label>Filtrar por grupo<select aria-label="Filtrar por grupo" value={filters.groupId} onChange={e => { setLoading(true); setFilters(f => ({ ...f, groupId: e.target.value, page: 0 })) }}><option value="">Todos mis grupos</option>{options?.groups.map(g => <option value={g.id} key={g.id}>{g.name}</option>)}</select></label>
          <label>Filtrar por período<select aria-label="Filtrar por período" value={filters.periodId} onChange={e => { setLoading(true); setFilters(f => ({ ...f, periodId: e.target.value, page: 0 })) }}><option value="">Todos los períodos</option>{options?.periods.map(p => <option value={p.id} key={p.id}>{p.name}{p.status === 'CLOSED' ? ' · Cerrado' : ''}</option>)}</select></label>
          <label>Ordenar por<select aria-label="Ordenar por" value={filters.sort} onChange={e => { setLoading(true); setFilters(f => ({ ...f, sort: e.target.value, page: 0 })) }}><option value="UPDATED_DESC">Actualizados recientemente</option><option value="UPDATED_ASC">Actualizados hace más tiempo</option><option value="TITLE_ASC">Título: A–Z</option><option value="TITLE_DESC">Título: Z–A</option></select></label>
        </form>
        <div className="pending-filters document-state-filters" role="group" aria-label="Filtrar por estado">
          {stateFilters.map(([key, label]) => { const count = key ? result?.counts?.[key] ?? 0 : Object.values(result?.counts ?? {}).reduce((sum, value) => sum + value, 0); return <button key={key} type="button" className={'secondary' + (result && !count && filters.state !== key ? ' is-empty' : '')} aria-pressed={filters.state === key} onClick={() => { setLoading(true); setFilters(f => ({ ...f, state: key, page: 0 })) }}>{label} <span>{result ? count : '—'}</span></button> })}
        </div>
        {periodInitialized && !filters.periodId && options && options.periods.filter(period => period.current).length !== 1 && <p className="field-help">{options.periods.some(period => period.current) ? 'Hay varios períodos vigentes. Seleccione el que desea consultar.' : 'No hay un período vigente para hoy. Puede consultar el historial disponible.'}</p>}
        {options?.periods.find(p => p.id === filters.periodId)?.status === 'CLOSED' && <div className="notice"><p>Período cerrado: los documentos se conservan en solo lectura. El ZIP contiene únicamente los documentos que tiene autorizados en este período.</p><button type="button" className="secondary" disabled={busy} onClick={async () => { setBusy(true); try { await download('/periods/' + filters.periodId + '/archive', 'historial-utaped-' + filters.periodId + '.zip') } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo descargar el archivo.') } finally { setBusy(false) } }}><Icon name="document" size={16} />Descargar archivo del período</button></div>}
        <div className={'table-container-wrapper' + (loading ? ' is-searching' : '')} aria-busy={loading}>
          {loading ? <p role="status">Buscando documentos…</p> : listFailed ? <div className="empty-state" role="region" aria-label="Documentos no disponibles"><p>No se pudo cargar la lista de documentos.</p><button type="button" className="secondary" onClick={() => { setLoading(true); setError(''); setReload(n => n + 1) }}>Reintentar documentos</button></div> : !result?.items.length ? <div className="empty-state"><Icon name="document" size={32} /><p>No hay documentos que coincidan con los filtros.</p><small>Prueba ajustando los criterios de búsqueda o seleccionando otro grupo.</small></div> : <div className="table-scroll" role="region" aria-label="Lista de documentos" tabIndex={0}><table className="documents-table"><thead><tr><th>Documento</th><th>Grupo</th>{!filters.periodId && <th>Período</th>}<th>Actualizado</th><th className="doc-col-status">Estado</th><th className="doc-col-action"><span className="sr-only">Acciones</span></th></tr></thead><tbody>{result.items.map(plan => {
            const lifecycle = plan.canManage && !plan.archivedAt && plan.documentState !== 'IN_REVIEW'
            const lifecycleLabel = plan.documentState === 'DRAFT' ? 'Descartar borrador' : 'Archivar documento'
            return <tr key={plan.id} className="document-row" onClick={event => { if (!busy && !(event.target as HTMLElement).closest('button')) void open(plan.id) }}>
              <td><div className="doc-title-cell"><span className={'doc-type-pill doc-type-' + plan.documentType.toLowerCase()}>{plan.documentType === 'T1' ? 'Plan T1' : plan.documentType === 'T3' ? 'Ejecución' : 'Informe T2'}</span><strong>{plan.title}</strong></div>{plan.formalVersion !== '1.0' && <small className="field-help">Versión formal {plan.formalVersion}</small>}</td>
              <td>{plan.groupName}</td>
              {!filters.periodId && <td>{plan.periodName}</td>}
              <td className="doc-col-updated"><time dateTime={plan.updatedAt} title={new Date(plan.updatedAt).toLocaleString('es-EC')}>{updatedLabel(plan.updatedAt)}</time></td>
              <td className="doc-col-status"><span className={'status-badge ' + (plan.archivedAt ? 'status-archived' : plan.documentState === 'DRAFT' ? 'status-draft' : plan.documentState === 'APPROVED' ? 'status-approved' : 'status-in_review')}>{plan.archivedAt ? 'Archivado' : plan.documentState === 'DRAFT' ? 'Borrador' : plan.documentState === 'VALIDATED' ? 'Validado internamente' : plan.documentState === 'APPROVED' ? 'Aprobado' : 'En revisión'}</span></td>
              <td className="doc-col-action"><div className="document-row-actions">
                <button className="secondary document-open-action" title={plan.editable ? 'Continuar el borrador' : 'Ver documento'} aria-label={(plan.editable ? 'Editar ' : 'Ver ') + plan.title + ' · Versión ' + plan.formalVersion} disabled={busy} onClick={() => open(plan.id)}><Icon name={plan.editable ? 'edit' : 'eye'} size={16} /><span aria-hidden="true">{plan.editable ? 'Continuar' : 'Ver'}</span></button>
                {lifecycle ? <div className="row-menu" onKeyDown={event => { if (event.key === 'Escape') setMenuFor(null) }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setMenuFor(null) }}>
                  <button type="button" className="secondary table-action-icon-btn" disabled={busy} title="Más acciones" aria-label={'Más acciones: ' + plan.title} aria-haspopup="menu" aria-expanded={menuFor === plan.id} onClick={() => setMenuFor(current => current === plan.id ? null : plan.id)}><Icon name="more" size={16} /></button>
                  {menuFor === plan.id && <div className="row-menu-panel" role="menu"><button type="button" role="menuitem" autoFocus className={'document-lifecycle-action' + (plan.documentState === 'DRAFT' ? ' document-discard-action' : '')} aria-label={lifecycleLabel + ': ' + plan.title} aria-haspopup="dialog" onClick={event => { event.currentTarget.closest('.row-menu')?.querySelector<HTMLButtonElement>('button')?.focus(); setMenuFor(null); setError(''); setSuccess(''); setArchiveTarget(plan) }}><Icon name={plan.documentState === 'DRAFT' ? 'trash' : 'archive'} size={16} />{lifecycleLabel}</button></div>}
                </div> : <span className="row-menu-placeholder" aria-hidden="true" />}
              </div></td>
            </tr>
          })}</tbody></table></div>}
          {!!result?.items.length && <p className="field-help documents-scroll-help">Desplaza la tabla horizontalmente para ver todas las columnas.</p>}
          {!!result && result.total > result.size && <div className="pagination"><span>{result.total} documentos · Página {result.page + 1}</span>{<><button className="secondary" disabled={result.page === 0 || loading} onClick={() => { setLoading(true); setFilters(f => ({ ...f, page: f.page-1 })) }}>Anterior</button><button className="secondary" disabled={(result.page+1)*result.size >= result.total || loading} onClick={() => { setLoading(true); setFilters(f => ({ ...f, page: f.page+1 })) }}>Siguiente</button></>}</div>}
        </div>
      </section>
    </>}
  </section>
}
