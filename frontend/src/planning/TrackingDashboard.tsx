import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { api, type Period } from '../shared/api'
import { periodPhase } from './periodPhase'
import { Icon } from '../shared/Icon'
import { Toast } from '../shared/Toast'
import { PendingInbox } from './PendingInbox'
import type { PlanPage } from './types'
import './management-dashboard.css'

function typeLabel(type: 'T1' | 'T2' | 'T3') {
  if (type === 'T1') return 'Plan T1'
  if (type === 'T3') return 'Informe de ejecución'
  return 'Informe T2'
}

function statusClass(archivedAt: string | null, state: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'VALIDATED') {
  if (archivedAt) return 'status-archived'
  if (state === 'APPROVED') return 'status-approved'
  if (state === 'IN_REVIEW') return 'status-in_review'
  return 'status-draft'
}

function statusLabel(archivedAt: string | null, state: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'VALIDATED') {
  if (archivedAt) return 'Archivado'
  if (state === 'VALIDATED') return 'Validado internamente'
  if (state === 'APPROVED') return 'Aprobado'
  if (state === 'IN_REVIEW') return 'En revisión'
  return 'Borrador'
}

function formatUpdatedAt(value: string) {
  try {
    const d = new Date(value)
    if (isNaN(d.getTime())) return value
    return d.toLocaleDateString('es-EC', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return value
  }
}

interface TrackingSummary { documents: number; editableDrafts: number; readOnlyDocuments: number }

function PeriodStrip({ period }: { period: Period }) {
  const phase = periodPhase(period)
  return <section className="home-period-strip" aria-label="Período vigente">
    <div className="home-period-text">
      <span className="section-kicker">PERÍODO VIGENTE</span>
      <strong>{period.name}</strong>
      <span className="home-period-headline">{phase.headline}</span>
    </div>
    <div className="home-period-progress" role="progressbar" aria-label="Avance del período" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase.progress}><span style={{ width: phase.progress + '%' }} /></div>
  </section>
}

function PeriodTimeline({ period }: { period: Period }) {
  const { stages } = periodPhase(period)
  return <section className="card home-aside-card" aria-label="Fases del período">
    <span className="section-kicker">FASES DEL PERÍODO</span>
    <ol className="home-timeline">{stages.map(stage => <li key={stage.key} className={'is-' + stage.state} aria-current={stage.state === 'current' ? 'step' : undefined}>
      <span className="home-timeline-dot" aria-hidden="true" />
      <div><strong>{stage.label}</strong><small>{displayDate(stage.from)} — {displayDate(stage.to)}</small></div>
      {stage.state === 'current' && <span className="status-badge active">Actual</span>}
    </li>)}</ol>
  </section>
}

function displayDate(value: string) { return value.slice(0, 10).split('-').reverse().join('/') }

export function TrackingDashboard({
  displayName,
  firstName,
  periods = [],
  aside,
  onOpen,
  onOpenDocuments,
  onCreateDocument,
}: {
  displayName?: string
  firstName?: string | null
  periods?: Period[]
  aside?: ReactNode
  onOpen: (id: string, step?: string) => void
  onOpenDocuments?: () => void
  onCreateDocument?: () => void
}) {
  const [pendingIds, setPendingIds] = useState<string[]>([])
  const [summary, setSummary] = useState<TrackingSummary | null>(null)
  const onPendingItems = useCallback((ids: string[]) => setPendingIds(ids), [])
  const currentPeriod = periods.find(period => period.is_current) ?? null
  const greetingName = (firstName || displayName || '').trim().split(/\s+/)[0]
  useEffect(() => {
    let active = true
    api<TrackingSummary>('/tracking').then(value => { if (active) setSummary(value) }).catch(() => { if (active) setSummary(null) })
    return () => { active = false }
  }, [])
  const [data, setData] = useState<PlanPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    api<PlanPage>('/tracking/recent')
      .then(page => {
        if (active) {
          setData(page)
          setError('')
        }
      })
      .catch(e => {
        if (active) {
          setError(e instanceof Error ? e.message : 'No se pudieron consultar los documentos recientes.')
          setData(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reload])

  const recent = data ? data.items.filter(plan => !pendingIds.includes(plan.id)) : []

  return (
    <section className="management-home" aria-label="Espacio de trabajo personal">
      <header className="tracking-home-header">
        <div>
          <span className="section-kicker">ESPACIO PERSONAL</span>
          <h1>{greetingName ? 'Hola, ' + greetingName : 'Inicio'}</h1>
          <p className="muted">Atiende primero tus pendientes y retoma tus documentos en curso.</p>
        </div>
        {onCreateDocument && <div className="tracking-home-actions">
          <button type="button" onClick={onCreateDocument}>
            <Icon name="plus" size={17} />Crear documento
          </button>
        </div>}
      </header>
      {currentPeriod && <PeriodStrip period={currentPeriod} />}

      <div className="home-layout">
      <div className="home-main">
      <PendingInbox onOpen={onOpen} onItems={onPendingItems} />

      <section className="card recent-documents-card" aria-label="Documentos recientes">
        <div className="management-page-header">
          <div className="section-heading">
            <span className="section-icon"><Icon name="document" /></span>
            <div>
              <span className="section-kicker">CONTINÚA DONDE LO DEJASTE</span>
              <h2>Documentos recientes</h2>
              <p className="muted">Tus últimos documentos que no están ya en tus pendientes.</p>
            </div>
          </div>
          <button
            type="button"
            className="secondary"
            title="Actualizar documentos recientes"
            aria-label="Actualizar documentos recientes"
            disabled={loading}
            onClick={() => { setData(null); setError(''); setLoading(true); setReload(n => n + 1) }}
          >
            <Icon name="refresh" size={18} />
          </button>
        </div>

        {loading && !data && !error && <p role="status">Cargando documentos recientes…</p>}

        {error && (
          <div className="recent-error-state">
            <Toast message={error} onDismiss={() => setError('')} />
            <p>No se pudieron consultar tus documentos recientes.</p>
            <button
              type="button"
              className="secondary"
              onClick={() => { setData(null); setError(''); setLoading(true); setReload(n => n + 1) }}
            >
              Reintentar recientes
            </button>
          </div>
        )}

        {data && data.items.length > 0 && recent.length === 0 && <p className="muted recent-all-pending">Tus documentos recientes ya aparecen en tus pendientes.</p>}
        {data && (data.items.length === 0 ? (
          <div className="empty-state">
            <Icon name="document" size={32} />
            <p>Aún no tienes documentos disponibles.</p>
            {onOpenDocuments && (
              <button type="button" className="secondary" onClick={onOpenDocuments}>
                Ver todos los documentos<Icon name="arrow" size={16} />
              </button>
            )}
          </div>
        ) : (
          <>
            <ul className="tracking-list">
              {recent.map(plan => (
                <li key={plan.id} className="tracking-item">
                  <div className="tracking-item-main">
                    <span className="tracking-item-icon" aria-hidden="true"><Icon name="document" size={18} /></span>
                    <div className="tracking-item-info">
                      <div className="doc-title-cell">
                        <span className={'doc-type-pill doc-type-' + plan.documentType.toLowerCase()}>
                          {typeLabel(plan.documentType)}
                        </span>
                        <strong>{plan.title}</strong>
                        <span className={'status-badge ' + statusClass(plan.archivedAt, plan.documentState)}>
                          {statusLabel(plan.archivedAt, plan.documentState)}
                        </span>
                        {!plan.editable && (
                          <span className="status-badge status-readonly">Solo lectura</span>
                        )}
                      </div>
                      <div className="tracking-item-meta">
                        <span>Versión {plan.formalVersion} · {plan.groupName} · {plan.periodName}</span>
                        {plan.updatedAt && (
                          <span className="tracking-item-updated">
                            Actualizado {formatUpdatedAt(plan.updatedAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    title={'Abrir ' + plan.title}
                    aria-label={'Abrir ' + plan.title}
                    onClick={() => onOpen(plan.id)}
                  >
                    Abrir<Icon name="arrow" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            {onOpenDocuments && (
              <footer className="recent-card-footer">
                <button type="button" className="link recent-view-all-btn" onClick={onOpenDocuments}>
                  {data.total > data.items.length
                    ? `Ver todos los documentos (${data.total})`
                    : 'Ver todos los documentos'}
                  <Icon name="arrow" size={16} />
                </button>
              </footer>
            )}
          </>
        ))}
      </section>
      </div>
      <aside className="home-aside" aria-label="Resumen y contexto">
        {summary && <section className="card home-aside-card" aria-label="Resumen de mis documentos">
          <span className="section-kicker">MIS DOCUMENTOS</span>
          <dl className="home-summary">
            <div><dt>Documentos disponibles</dt><dd>{summary.documents}</dd></div>
            <div><dt>Borradores que puedes editar</dt><dd>{summary.editableDrafts}</dd></div>
            <div><dt>Solo para consulta</dt><dd>{summary.readOnlyDocuments}</dd></div>
          </dl>
          {onOpenDocuments && <button type="button" className="link" onClick={onOpenDocuments}>Ir a Documentos<Icon name="arrow" size={16} /></button>}
        </section>}
        {currentPeriod && <PeriodTimeline period={currentPeriod} />}
        {aside}
      </aside>
      </div>
    </section>
  )
}
