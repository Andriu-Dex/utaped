import { Toast } from '../shared/Toast'
import { useEffect, useState } from 'react'
import { api, type User } from '../shared/api'
import { Icon } from '../shared/Icon'
import { ChoicePicker } from '../shared/ChoicePicker'

const SUGGESTED_ACCOUNTS = 12

interface Binding { id: string; fingerprint: string; active: boolean; createdAt: string }

export function CertificateAdministration({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const [query, setQuery] = useState(''), [users, setUsers] = useState<User[]>([]), [loadedQuery, setLoadedQuery] = useState<string | null>(null), [user, setUser] = useState('')
  const [bindings, setBindings] = useState<Binding[]>([]), [error, setError] = useState('')

  useEffect(() => { onDirtyChange(false) }, [onDirtyChange])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    api<{ items: User[] }>('/admin/users/directory?' + new URLSearchParams({ query, active: 'true', size: '100' }), 'GET', undefined, controller.signal).then(result => { if (active) { setUsers(result.items); setLoadedQuery(query) } }).catch(e => { if (active) setError(e.message) })
    return () => { active = false; controller.abort() }
  }, [query])

  useEffect(() => {
    if (!user) return
    let active = true
    api<Binding[]>('/admin/users/' + user + '/signing-certificates').then(result => { if (active) { setBindings(result); setError('') } }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [user])

  const selected = users.find(person => person.id === user)
  const clearUser = () => { setUser(''); setBindings([]); setError('') }
  return <section className="card" aria-label="Historial de certificados">
    <div className="section-heading">
      <span className="section-icon" aria-hidden="true"><Icon name="lock" /></span>
      <div>
        <span className="section-kicker">FIRMA ELECTRÓNICA</span>
        <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Certificados públicos por firmante</h2>
        <p className="muted" style={{ margin: '4px 0 0' }}>Consulte los certificados públicos y huellas digitales criptográficas registradas para cada usuario.</p>
      </div>
    </div>
    {error && <Toast message={error} onDismiss={() => setError('')} />}
    <div className="filter-toolbar" style={{ margin: '16px 0' }}>
      <div className="grid certificate-filters">
        <label>Buscar firmante
          <input value={query} onChange={event => { setQuery(event.currentTarget.value); setUsers([]) }} maxLength={200} placeholder="Nombre o correo..." />
        </label>
        <label>Cuenta del firmante
          <select value={user} onChange={event => { setUser(event.target.value); setBindings([]); setError('') }}>
            <option value="">Seleccione una cuenta</option>
            {users.map(person => <option key={person.id} value={person.id}>{person.display_name} · {person.email}</option>)}
          </select>
        </label>
      </div>
    </div>
    {!user ? (
      users.length === 0
        ? <div className="empty-state" style={{ margin: '24px 0 12px' }}><Icon name="lock" size={32} /><p>{loadedQuery === query ? 'Ninguna cuenta activa coincide con la búsqueda.' : 'Cargando cuentas institucionales…'}</p></div>
        : <><p className="certificate-count">{users.length} {users.length === 1 ? 'firmante' : 'firmantes'}</p><ChoicePicker label="Cuentas institucionales" hint={users.length > SUGGESTED_ACCOUNTS ? 'Elija una cuenta o escriba en «Buscar firmante» para encontrar otras.' : 'Elija la cuenta cuyos certificados públicos desea consultar.'} choices={users.slice(0, SUGGESTED_ACCOUNTS).map(person => ({ id: person.id, title: person.display_name, detail: person.email }))} onChoose={id => { setUser(id); setBindings([]); setError('') }} /></>
    ) : <>
    <div className="certificate-signer-summary">
      <span className="user-avatar-badge" aria-hidden="true">{(selected?.display_name ?? '?').charAt(0).toUpperCase()}</span>
      <div><strong>{selected?.display_name ?? 'Cuenta seleccionada'}</strong>{selected && <small>{selected.email}</small>}</div>
      <button type="button" className="secondary" onClick={clearUser}><Icon name="arrowLeft" size={16} />Cambiar firmante</button>
    </div>
    {bindings.length === 0 ? (
      <div className="empty-state certificate-empty">
        <Icon name="document" size={24} />
        <p>No hay certificados registrados para esta cuenta institucional.</p>
        <small className="muted">Los certificados aparecen aquí cuando se vinculan a la cuenta.</small>
      </div>
    ) : (
      <ul className="admin-catalog-list">
        {bindings.map(binding => (
          <li key={binding.id} className="admin-catalog-item">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span className="position-code-badge" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.82rem' }}>
                {binding.fingerprint}
              </span>
              <span className="muted">· {new Date(binding.createdAt).toLocaleString('es-EC')}</span>
              <span className={`status-badge ${binding.active ? 'active' : 'inactive'}`}>
                {binding.active ? 'Registro conservado' : 'Retirado'}
              </span>
            </div>
          </li>
        ))}
      </ul>
    )}
    </>}
  </section>
}
