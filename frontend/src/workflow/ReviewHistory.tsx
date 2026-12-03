import { useEffect, useState } from 'react'
import { api, type Account } from '../shared/api'
import { Icon } from '../shared/Icon'
import { Toast } from '../shared/Toast'
import { ReviewInspector } from './ReviewWorkspace'
import '../audit/audit.css'

type Round = { id: string; round_number: number; status: string; created_at: string; closed_at: string | null; observation_count: number }
const statusLabels: Record<string, string> = { VALIDATED: 'Validada internamente', APPROVED: 'Aprobada', RETURNED: 'Devuelta' }
const dateFormat = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
export function ReviewHistory({ documentId, title, onBack, onDirtyChange }: { documentId: string; title: string; onBack: () => void; onDirtyChange: (dirty: boolean) => void }) {
  const [reload, setReload] = useState(0)
  const [rounds, setRounds] = useState<Round[]>([]); const [account, setAccount] = useState<Account | null>(null); const [selected, setSelected] = useState(''); const [error, setError] = useState(''); const [loading, setLoading] = useState(true)
  useEffect(() => { let active = true; Promise.resolve().then(() => { if (active) { setLoading(true); setError('') } }); Promise.all([api<Round[]>('/work-plans/' + documentId + '/reviews'), api<Account>('/auth/me')]).then(([r, a]) => { if (active) { setRounds(r); setAccount(a); setLoading(false) } }).catch(e => { if (active) { setError(e.message); setLoading(false) } }); return () => { active = false } }, [documentId, reload])
  const selectedRound = rounds.find(round => round.id === selected)
  if (selected && account) return <ReviewInspector key={selected} id={selected} accountId={account.id} title={title} kicker={'RONDA ' + (selectedRound?.round_number ?? '') + ' · CONSULTA'} backLabel="Volver a rondas" onBack={() => setSelected('')} onDirtyChange={onDirtyChange} />
  return <section>
    <header className="plan-wizard-header">
      <span className="section-kicker review-kicker">TRAZABILIDAD DOCUMENTAL</span>
      <div className="plan-header-title-row">
        <button
          type="button"
          className="plan-back-btn"
          onClick={onBack}
          title="Volver al documento"
          aria-label="Volver al documento"
        >
          <Icon name="arrowLeft" size={20} />
          <span className="sr-only">Volver al documento</span>
        </button>
        <h1>Rondas y observaciones</h1>
      </div>
      <p className="history-document-title">{title}</p>
    </header>
    {error && <Toast message={error} />}<section className="card">{loading ? <p role="status">Cargando rondas…</p> : error ? <button type="button" className="secondary" onClick={() => setReload(value => value + 1)}>Reintentar rondas de revisión</button> : rounds.length === 0 ? <div className="empty-state"><p>Aún no hay rondas de revisión.</p><small>La firma del documento inicia el flujo configurado.</small></div> : <ol className="round-list">{rounds.map(r => <li key={r.id} className="round-list-item">
      <div className="round-list-main">
        <strong>Ronda {r.round_number}</strong>
        <span className={'status-badge ' + (r.status === 'APPROVED' || r.status === 'VALIDATED' ? 'active' : '')}>{statusLabels[r.status] ?? 'En revisión'}</span>
      </div>
      <dl className="round-list-facts">
        <div><dt>Inicio</dt><dd>{dateFormat.format(new Date(r.created_at))}</dd></div>
        <div><dt>Cierre</dt><dd>{r.closed_at ? dateFormat.format(new Date(r.closed_at)) : 'En curso'}</dd></div>
        <div><dt>Observaciones</dt><dd>{r.observation_count === 0 ? 'Sin observaciones' : r.observation_count === 1 ? '1 observación' : r.observation_count + ' observaciones'}</dd></div>
      </dl>
      <button type="button" className="secondary" onClick={() => setSelected(r.id)}><Icon name="eye" size={15} />Ver ronda {r.round_number}</button>
    </li>)}</ol>}</section></section>
}
