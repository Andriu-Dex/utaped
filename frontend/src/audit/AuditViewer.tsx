import { auditActionLabels } from './auditLabels'
import { Toast } from '../shared/Toast'
import { Fragment, useEffect, useState, type FormEvent } from 'react'
import { api, download } from '../shared/api'
import { Icon } from '../shared/Icon'
import './audit.css'

interface AuditEvent { id: string; actorId: string | null; actorName: string | null; historicalActorName: boolean; action: string; targetId: string | null; subjectUserId: string | null; occurredAt: string; targetLabel: string | null; subjectUserName: string | null }
interface AuditPage { items: AuditEvent[]; total: number; page: number; size: number }

const empty = { action: '', actor: '', target: '', from: '', to: '', page: 0 }
const dayFormat = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('es-EC', { hour: 'numeric', minute: '2-digit', second: '2-digit' })
export function AuditViewer({ targetDocId, title, onBack }: { targetDocId?: string; title?: string; onBack?: () => void }) {
  const [exporting, setExporting] = useState(false)
  const [draft, setDraft] = useState(empty); const [filter, setFilter] = useState(empty)
  const [actions, setActions] = useState<string[]>([]); const [result, setResult] = useState<AuditPage | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [reload, setReload] = useState(0)
  useEffect(() => { let active = true; if (!targetDocId) api<string[]>('/admin/audit-events/actions').then(data => { if (active) setActions(data) }).catch(e => { if (active) setError(e.message) }); return () => { active = false } }, [targetDocId, reload])
  useEffect(() => {
    let active = true; const params = new URLSearchParams({ page: String(filter.page) })
    if (!targetDocId) { for (const key of ['action', 'actor', 'target'] as const) if (filter[key]) params.set(key, filter[key]); for (const key of ['from', 'to'] as const) if (filter[key]) params.set(key, new Date(filter[key]).toISOString()) }
    Promise.resolve().then(() => { if (active) { setBusy(true); setError('') } })
    api<AuditPage>((targetDocId ? '/work-plans/' + targetDocId + '/history' : '/admin/audit-events') + '?' + params).then(data => { if (active) setResult(data) }).catch(e => { if (active) { setError(e.message); setResult(null) } }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [targetDocId, filter, reload])
  function submit(e: FormEvent) { e.preventDefault(); if (draft.from && draft.to && draft.from > draft.to) { setError('El inicio debe preceder al fin del intervalo.'); return } setFilter({ ...draft, page: 0 }) }
  async function exportCsv() {
    setExporting(true); setError('');const params = new URLSearchParams()
    for (const key of ['action', 'actor', 'target'] as const) if (filter[key]) params.set(key, filter[key])
    for (const key of ['from', 'to'] as const) if (filter[key]) params.set(key, new Date(filter[key]).toISOString())
    try { await download('/admin/audit-events/export?' + params, 'utaped-auditoria.csv') }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo exportar.') } finally { setExporting(false) }
  }
  const refresh = () => setReload(n => n + 1)
  const header = targetDocId ? <header className="plan-wizard-header">
    <span className="section-kicker review-kicker">TRAZABILIDAD DOCUMENTAL</span>
    <div className="plan-header-title-row">
      {onBack && <button type="button" className="plan-back-btn" onClick={onBack} title="Volver al documento" aria-label="Volver al documento">
        <Icon name="arrowLeft" size={20} />
        <span className="sr-only">Volver al documento</span>
      </button>}
      <h1>Historial del documento</h1>
    </div>
    {title && <p className="history-document-title">{title}</p>}
    <p className="field-help">Registro de acciones realizadas. No representa firmas, aprobaciones ni una nueva versión formal del documento.</p>
  </header> : <div className="section-heading">
      <span className="section-icon" aria-hidden="true"><Icon name="eye" /></span>
      <div>
        <span className="section-kicker">TRAZABILIDAD</span>
        <h2>Registro de acciones</h2>
        <p className="muted">Registro de acciones realizadas. No representa firmas, aprobaciones ni una nueva versión formal del documento.</p>
      </div>
      <div className="audit-heading-actions">
        <button type="button" className="secondary" disabled={busy} onClick={refresh}><Icon name="refresh" size={16} />Actualizar historial</button>
        <button type="button" className="secondary" title="Incluye todos los resultados filtrados, no solo la página visible. Los valores con apariencia de fórmula se exportan como texto." disabled={busy || exporting || !result?.total} onClick={() => void exportCsv()}><Icon name="download" size={16} />{exporting ? 'Exportando…' : 'Exportar CSV filtrado'}</button>
      </div>
    </div>
  const body = <>
    {!targetDocId && <form className="audit-filter-panel" onSubmit={submit}>
      <div className="grid">
        <label>Acción registrada<select aria-label="Acción registrada" value={draft.action} onChange={e => setDraft({ ...draft, action: e.target.value })}><option value="">Todas</option>{actions.map(action => <option key={action} value={action}>{auditActionLabels[action] ?? action}</option>)}</select></label>
        <label>Persona que realizó la acción<input value={draft.actor} maxLength={100} placeholder="Nombre de la persona" onChange={e => setDraft({ ...draft, actor: e.target.value })} /></label>
        <label>Registro afectado<input aria-label="Documento o registro afectado" value={draft.target} maxLength={100} placeholder="Título, comisión, período o persona" onChange={e => setDraft({ ...draft, target: e.target.value })} /></label>
        <label>Desde (hora local)<input type="datetime-local" value={draft.from} onChange={e => setDraft({ ...draft, from: e.target.value })} /></label>
        <label>Hasta (hora local)<input type="datetime-local" value={draft.to} onChange={e => setDraft({ ...draft, to: e.target.value })} /></label>
      </div>
      <div className="audit-action-buttons">
        <button disabled={busy}>Filtrar auditoría</button>
        <button type="button" className="secondary" onClick={() => { setDraft(empty); setFilter(empty); setReload(n => n + 1) }}>Limpiar filtros</button>
      </div>
    </form>}
    {error && <Toast message={error} />}
    {!result && busy && <p role="status">Consultando registro…</p>}
    {result && <div className={'table-container-wrapper' + (busy ? ' is-searching' : '')} aria-busy={busy}>
      <div className="audit-result-row">
        <p className="audit-result-count">{result.total} eventos · Página {result.page + 1}{!targetDocId && result.total > result.size && <span className="muted"> · La exportación incluye todas las páginas filtradas.</span>}</p>
        {targetDocId && <button type="button" className="secondary icon-button" disabled={busy} onClick={refresh} title="Actualizar historial" aria-label="Actualizar historial"><Icon name="refresh" size={16} /></button>}
      </div>
      <div className="table-scroll">
        <table className={targetDocId ? 'history-table' : undefined}>
          <thead><tr><th>{targetDocId ? 'Hora local' : 'Fecha y hora local'}</th><th>Acción</th><th>Actor</th>{!targetDocId && <><th>Objeto</th><th>Usuario afectado</th></>}</tr></thead>
          <tbody>{result.items.map((event, index) => {
            const day = dayFormat.format(new Date(event.occurredAt))
            const newDay = targetDocId && (index === 0 || dayFormat.format(new Date(result.items[index - 1].occurredAt)) !== day)
            return <Fragment key={event.id}>
            {newDay && <tr className="history-day-row"><th colSpan={3} scope="rowgroup">{day}</th></tr>}
            <tr>
            <td data-label="Fecha y hora"><time dateTime={event.occurredAt}>{targetDocId ? timeFormat.format(new Date(event.occurredAt)) : <><strong className="audit-date">{dayFormat.format(new Date(event.occurredAt))}</strong><small className="audit-time">{timeFormat.format(new Date(event.occurredAt))}</small></>}</time></td>
            <td data-label="Acción"><span className="audit-action-chip">{auditActionLabels[event.action] ?? event.action}</span></td>
            <td data-label="Actor"><div className="audit-actor-cell"><span className="audit-actor-name">{event.actorName ?? 'Sistema'}</span>{event.actorName && !event.historicalActorName && <small className="muted">· Nombre actual; evento anterior al registro de nombres</small>}</div></td>
            {!targetDocId && <><td data-label="Objeto" className={event.targetLabel && event.targetLabel === event.actorName ? 'muted' : undefined}>{event.targetLabel ?? (event.targetId ? <span className="muted">Registro no disponible</span> : '—')}</td><td data-label="Usuario afectado">{event.subjectUserName ?? (event.subjectUserId ? <span className="muted">Cuenta no disponible</span> : '—')}</td></>}
          </tr></Fragment>})}</tbody>
        </table>
      </div>
      {result.items.length === 0 && <p>No hay eventos que coincidan.</p>}
      {result.total > result.size && <div className="pagination audit-pagination">
        <span>Página {result.page + 1} de {Math.ceil(result.total / result.size)}</span>
        <button className="secondary table-action-icon-btn" title="Eventos anteriores" aria-label="Eventos anteriores" disabled={result.page === 0 || busy} onClick={() => setFilter(f => ({ ...f, page: f.page - 1 }))}><Icon name="chevronLeft" size={16} /></button>
        <button className="secondary table-action-icon-btn" title="Eventos siguientes" aria-label="Eventos siguientes" disabled={(result.page + 1) * result.size >= result.total || busy} onClick={() => setFilter(f => ({ ...f, page: f.page + 1 }))}><Icon name="chevronRight" size={16} /></button>
      </div>}
    </div>}
  </>
  return targetDocId
    ? <section className="document-history" aria-label="Historial del documento">{header}<div className="card">{body}</div></section>
    : <section className="card" aria-label="Auditoría administrativa">{header}{body}</section>
}
