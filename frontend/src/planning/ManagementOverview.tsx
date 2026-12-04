import { Icon } from '../shared/Icon'
import { formatPercent, type ReportingSummary } from './reportingTypes'
import './management-dashboard.css'

export function ManagementOverview({ data, onOpenDocument, activitiesOpen = false, onShowActivities }: { data: ReportingSummary; onOpenDocument?: (id: string) => void; activitiesOpen?: boolean; onShowActivities?: () => void }) {
  const states = [
    { key: 'draft', label: 'Borradores', value: data.drafts, color: 'blue' },
    { key: 'review', label: 'En revisión', value: data.inReview, color: 'amber' },
    { key: 'validated', label: 'Validados internamente', value: data.validated ?? 0, color: 'violet' },
    { key: 'approved', label: 'Aprobados', value: data.approved, color: 'teal' },
  ]
  const total = data.plans + data.reports

  const activeSegmentsCount = states.filter(s => s.value > 0).length
  const gap = activeSegmentsCount > 1 ? 1.5 : 0
  let offset = 0
  const segments = states.map(state => {
    const start = offset
    const percentage = total ? (state.value / total) * 100 : 0
    offset += percentage
    const dash = Math.max(0, percentage - gap)
    return { ...state, start, percentage, dash }
  })

  const grouped = new Map<string, { name: string; activities: number; complete: number }>()
  data.rows.forEach(row => {
    const item = grouped.get(row.groupId) ?? { name: row.groupName, activities: 0, complete: 0 }
    item.activities += row.activities
    item.complete += row.completedActivities
    grouped.set(row.groupId, item)
  })
  const groups = [...grouped.values()].filter(item => item.activities > 0).sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const maximum = Math.max(1, ...groups.map(item => item.activities))

  return (
    <section className="management-overview" aria-label="Indicadores de gestión">
      <div className="management-metrics">
        <article className="management-metric">
          <span className="metric-icon">
            <Icon name="document" size={20} />
          </span>
          <span className="metric-label">Documentos</span>
          <strong>{total}</strong>
          <small>{data.plans} Planes · {data.reports} Informes</small>
        </article>

        <article className="management-metric">
          <span className="metric-icon metric-amber">
            <Icon name="archive" size={20} />
          </span>
          <span className="metric-label">Evidencias pendientes</span>
          <strong>{data.pendingEvidence}</strong>
          <small>Medios sin respaldo en Planes aprobados</small>
        </article>

        <article className="management-metric">
          <span className="metric-icon">
            <Icon name="calendar" size={20} />
          </span>
          <span className="metric-label">Actividades por vencer</span>
          <strong>{data.dueSoonActivities}</strong>
          <small>Hoy y próximos {data.dueSoonDays} días</small>
          {data.overdueActivities > 0 && (
            <span className="management-overdue">{data.overdueActivities} con plazos vencidos</span>
          )}
        </article>

        <article className="management-metric metric-execution">
          <span className="metric-icon metric-teal">
            <Icon name="check" size={20} />
          </span>
          <span className="metric-label">Cobertura de resultados</span>
          <strong>{formatPercent(data.declarationCoverage)}</strong>
          <small>{data.declaredActivities} de {data.activities} actividades informadas</small>
          <div className="management-meter" aria-hidden="true">
            <span style={{ width: data.declarationCoverage + '%' }} />
          </div>
          <span className="management-coverage">
            Avance declarado:{' '}
            <strong className={data.declaredExecution === null ? 'metric-empty-val' : ''}>
              {data.declaredExecution === null ? 'Sin resultados' : formatPercent(data.declaredExecution)}
            </strong>
          </span>
        </article>
      </div>

      <div className="management-charts">
        <section className="card management-chart" aria-label="Estados documentales">
          <div className="management-section-title">
            <span className="section-icon"><Icon name="columns" /></span>
            <div>
              <span className="section-kicker">ESTADO DOCUMENTAL</span>
              <h3>De borrador a aprobación</h3>
            </div>
          </div>
          <div className="executive-ring-content">
            <svg viewBox="0 0 160 160" role="img" aria-label={total ? 'Distribución de ' + total + ' documentos por estado' : 'Sin documentos para este período'}>
              <circle className={'ring-track' + (total === 0 ? ' empty' : '')} cx="80" cy="80" r="58" fill="none" strokeWidth="16" />
              {segments.filter(segment => segment.value > 0).map(segment => (
                <circle
                  key={segment.label}
                  className={'ring-segment stroke-' + segment.color}
                  cx="80"
                  cy="80"
                  r="58"
                  fill="none"
                  strokeWidth="16"
                  pathLength="100"
                  strokeDasharray={segment.dash + ' ' + (100 - segment.dash)}
                  strokeDashoffset={-(segment.start + gap / 2)}
                  transform="rotate(-90 80 80)"
                />
              ))}
              <text className={'ring-total' + (total === 0 ? ' empty' : '')} x="80" y="78" textAnchor="middle">{total}</text>
              <text className="ring-caption" x="80" y="98" textAnchor="middle">{total === 1 ? 'documento' : 'documentos'}</text>
            </svg>
            <ul className="executive-legend">
              {states.map(state => (
                <li key={state.label}>
                  <span className={'executive-dot tone-' + state.color} />
                  <span>{state.label}</span>
                  <strong>{state.value}</strong>
                  {total > 0 && <small className="legend-pct">({Math.round((state.value / total) * 100)}%)</small>}
                </li>
              ))}
            </ul>
          </div>
          <div className="management-evidence-summary">
            <span className="evidence-summary-badge"><Icon name="check" size={16} /></span>
            <div>
              <span><strong>{data.completedActivities} / {data.activities}</strong> actividades con respaldo completo</span>
              <small>La evidencia documental y el avance declarado se muestran por separado.</small>
            </div>
          </div>
        </section>

        <section className="card management-chart" aria-label="Actividades por comisión">
          <div className="management-section-title">
            <span className="section-icon"><Icon name="users" /></span>
            <div>
              <span className="section-kicker">DISTRIBUCIÓN DEL TRABAJO</span>
              <h3>Actividades por comisión</h3>
            </div>
          </div>
          {!groups.length ? (
            <div className="management-empty-state">
              <span className="management-empty-icon"><Icon name="users" size={22} /></span>
              <p className="management-empty">Todavía no hay actividades en los filtros seleccionados.</p>
            </div>
          ) : (
            <ul className="group-chart-list">
              {groups.slice(0, 6).map(group => (
                <li key={group.name}>
                  <div className="group-header-row">
                    <span className="group-name">{group.name}</span>
                    <span className="group-count-badge">{group.activities} {group.activities === 1 ? 'actividad' : 'actividades'}</span>
                  </div>
                  <div className="group-chart-track" aria-hidden="true">
                    <span style={{ width: (group.activities / maximum) * 100 + '%' }} />
                  </div>
                  <div className="group-submeta">
                    <span className={group.complete > 0 ? 'group-complete-active' : 'group-complete-zero'}>
                      <Icon name="check" size={13} />
                      {group.complete} con evidencias completas
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {groups.length > 6 && (
            <p className="field-help">Se muestran 6 de {groups.length} comisiones. El reporte y la exportación incluyen todas.</p>
          )}
          {onShowActivities && (
            <button type="button" className="link management-chart-link" aria-expanded={activitiesOpen} onClick={onShowActivities}>
              Ver todas las actividades<Icon name="chevronRight" size={15} />
            </button>
          )}
        </section>
      </div>

      <section className="card management-deadlines" aria-label="Próximos vencimientos">
        <div className="management-section-title">
          <span className="section-icon"><Icon name="clock" /></span>
          <div>
            <span className="section-kicker">ATENCIÓN A LOS PLAZOS</span>
            <h3>Próximos vencimientos</h3>
          </div>
          <span className="status-badge">Hasta {data.dueSoonDays} días</span>
        </div>

        {!data.upcoming.length ? (
          <p className="management-all-clear">
            <Icon name="check" size={16} />
            <span>
              <strong>Todo al día.</strong>{' '}
              {data.dueSoonActivities
                ? 'Los indicadores resumen los vencimientos. No hay detalles de actividades disponibles para su consulta.'
                : 'No hay actividades con evidencias pendientes próximas a vencer.'}
            </span>
          </p>
        ) : (
          <ul className="upcoming-activities">
            {data.upcoming.map(activity => (
              <li key={activity.documentId + activity.activityId}>
                <div className="upcoming-date">
                  <Icon name="calendar" size={17} />
                  <time dateTime={activity.deadline}>
                    {new Date(activity.deadline + 'T12:00:00').toLocaleDateString('es-EC', { day: '2-digit', month: 'short' })}
                  </time>
                </div>
                <div className="upcoming-description">
                  <strong>{activity.activityTitle}</strong>
                  <small>{activity.groupName} · {activity.periodName}</small>
                  <span>{activity.missingEvidence} {activity.missingEvidence === 1 ? 'medio sin evidencia' : 'medios sin evidencia'}</span>
                </div>
                {onOpenDocument && (
                  <button
                    className="secondary management-open"
                    type="button"
                    title={'Abrir ejecución: ' + activity.activityTitle}
                    aria-label={'Abrir ejecución: ' + activity.activityTitle}
                    onClick={() => onOpenDocument(activity.documentId)}
                  >
                    <Icon name="arrow" size={18} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <details className="management-method">
          <summary>
            <Icon name="columns" size={15} />
            Cómo se calculan estos indicadores
          </summary>
          <p>
            El avance es la media de los últimos resultados aprobados por actividad; el Informe final prevalece sobre los cortes de ejecución. Las actividades sin resultado no se consideran ejecutadas ni se incluyen en esa media. La cobertura indica cuántas actividades planificadas tienen resultado aprobado.
          </p>
          <p>
            Los pendientes y vencimientos corresponden a Planes aprobados, activos y sin archivar. Se consideran las prórrogas individuales; una actividad puede tener plazos vencidos y próximos para responsables distintos. El listado muestra hasta seis actividades autorizadas y su vencimiento próximo más cercano.
          </p>
        </details>
      </section>
    </section>
  )
}
