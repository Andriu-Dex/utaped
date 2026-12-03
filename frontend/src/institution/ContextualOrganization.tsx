import { confirmAction } from '../shared/confirm-action'
import { ActionForm } from '../shared/ActionForm'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { api } from '../shared/api'
import { Toast } from '../shared/Toast'
import { Icon } from '../shared/Icon'
import { ScopeHistory } from './ScopeHistory'
import { PreparationExtension } from './PreparationExtension'
import { ScopeMembers } from './ScopeMembers'
import './organization.css'

type Scope = { id: string; group_name: string; career_name: string | null; period_name: string; period_status: string; principal_name: string | null; principal_user_id: string | null; my_role: 'PRINCIPAL' | 'COORDINATOR' | 'MEMBER' | null }
const roleLabels: Record<string, string> = { PRINCIPAL: 'Responsable principal', COORDINATOR: 'Coordinación', MEMBER: 'Integrante' }
const careerOf = (scope: Scope) => scope.career_name ?? 'Facultad'
type Recoverable = { id: string; display_name: string; username: string | null; row_version: number }
export function ContextualOrganization({ onDirtyChange, initialScopeId = '', onScopeChange }: { onDirtyChange: (dirty: boolean) => void; initialScopeId?: string; onScopeChange?: (id: string) => void }) {
  const [scopes, setScopes] = useState<Scope[]>([]), [selected, setSelected] = useState(initialScopeId), [users, setUsers] = useState<Recoverable[]>([])
  const [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true), [accountsLoading, setAccountsLoading] = useState(false), [extensionDirty, setExtensionDirty] = useState(false), [membersDirty, setMembersDirty] = useState(false)
  const [scopesFailed, setScopesFailed] = useState(false), [accountsFailed, setAccountsFailed] = useState(false), [scopeReload, setScopeReload] = useState(0)
  const [previousInitialScope, setPreviousInitialScope] = useState(initialScopeId)
  if (previousInitialScope !== initialScopeId) {
    setPreviousInitialScope(initialScopeId)
    if (selected !== initialScopeId) {
      setSelected(initialScopeId)
      setUsers([])
      setAccountsLoading(!!initialScopeId)
      setDirty(false)
      setExtensionDirty(false)
      setMembersDirty(false)
    }
  }
  const scope = scopes.find(s => s.id === selected)
  const [query, setQuery] = useState(''), [career, setCareer] = useState(''), [period, setPeriod] = useState('')
  const careers = useMemo(() => [...new Set(scopes.map(careerOf))].sort((a, b) => a.localeCompare(b, 'es')), [scopes])
  const periods = useMemo(() => [...new Set(scopes.map(s => s.period_name))], [scopes])
  const visible = scopes.filter(s => (!career || careerOf(s) === career) && (!period || s.period_name === period) && (!query.trim() || s.group_name.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es'))))
  const grouped = careers.map(name => ({ name, items: visible.filter(s => careerOf(s) === name) })).filter(group => group.items.length)
  useEffect(() => { onDirtyChange(dirty || extensionDirty || membersDirty); return () => onDirtyChange(false) }, [dirty, extensionDirty, membersDirty, onDirtyChange])
  useEffect(() => { let active = true; api<Scope[]>('/organization/scopes').then(s => { if (active) { setScopes(s); setScopesFailed(false); if (s.length === 1) setSelected(current => current || s[0].id) } }).catch(e => { if (active) { setError(e.message); setScopesFailed(true) } }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [scopeReload])
  useEffect(() => {
    let active = true
    if (selected) {
      Promise.resolve().then(() => { if (active) { setAccountsLoading(true); setAccountsFailed(false) } })
      api<Recoverable[]>('/organization/scopes/' + selected + '/accounts')
        .then(u => { if (active) setUsers(u) })
        .catch(e => { if (active) { setError(e.message); setAccountsFailed(true) } })
        .finally(() => { if (active) setAccountsLoading(false) })
    }
    return () => { active = false }
  }, [selected, reload])
  async function choose(nextValue: string) {
    if (nextValue === selected) return
    if ((dirty || extensionDirty || membersDirty) && !(await confirmAction('Hay cambios sin guardar. ¿Cambiar de comisión?'))) return
    setDirty(false); setExtensionDirty(false); setMembersDirty(false); setSelected(nextValue); onScopeChange?.(nextValue); setUsers([]); setAccountsLoading(!!nextValue)
  }
  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget, data = Object.fromEntries(new FormData(form)), user = users.find(u => u.id === data.userId)
    if (!user || !(await confirmAction('¿Restablecer el acceso de ' + user.display_name + '? Se cerrarán sus sesiones y deberá cambiar la contraseña temporal.'))) return
    setBusy(true); setError(''); setNotice('')
    try { await api('/organization/scopes/' + selected + '/accounts/' + user.id + '/temporary-password', 'POST', { rowVersion: user.row_version, temporaryPassword: data.temporaryPassword }); form.reset(); setDirty(false); setReload(r => r + 1); setNotice('Acceso restablecido. Entregue la contraseña temporal por un canal privado.'); window.dispatchEvent(new Event('notifications-changed')) }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo restablecer el acceso.') } finally { setBusy(false) }
  }
  const toasts = <>{error && <Toast message={error} onDismiss={() => setError('')} />}{notice && <Toast tone="success" message={notice} onDismiss={() => setNotice('')} />}</>
  if (scope) {
    const showRecovery = accountsLoading || accountsFailed || users.length > 0
    return <section className="organization-workspace" key={scope.id}>
      <header className="plan-wizard-header">
        <span className="section-kicker review-kicker">COMISIÓN · {careerOf(scope).toLocaleUpperCase('es')}</span>
        <div className="plan-header-title-row">
          <button type="button" className="plan-back-btn" disabled={busy} onClick={() => void choose('')} title="Volver a mis comisiones" aria-label="Volver a mis comisiones">
            <Icon name="arrowLeft" size={20} />
            <span className="sr-only">Volver a mis comisiones</span>
          </button>
          <h1>{scope.group_name}</h1>
        </div>
        <div className="review-summary-badges organization-scope-badges">
          <span className={'status-badge' + (scope.period_status === 'CLOSED' ? '' : ' active')}><span className="status-badge-dot" aria-hidden="true" />{scope.period_name} · {scope.period_status === 'CLOSED' ? 'Período cerrado' : 'Período activo'}</span>
          {scope.my_role && <span className="review-meta-chip"><Icon name="users" size={14} /><span>Mi rol: {roleLabels[scope.my_role]}</span></span>}
        </div>
      </header>
      {toasts}
      <section className="card organization-scope-detail">
        <ScopeMembers scopeId={scope.id} principalId={scope.principal_user_id} onDirtyChange={setMembersDirty} onNotice={setNotice} onError={setError} />
        <PreparationExtension scopeId={scope.id} onDirtyChange={setExtensionDirty} onNotice={setNotice} onError={setError} />
        <ScopeHistory scopeId={scope.id} />
        {showRecovery && <section className="contextual-recovery"><div className="section-heading"><span className="section-icon"><Icon name="lock" /></span><div><span className="section-kicker">ACCESO SEGURO</span><h2>Recuperar cuenta de un integrante</h2></div></div>{accountsLoading ? <p role="status">Comprobando autorización…</p> : accountsFailed ? <div className="empty-state"><p>No se pudieron consultar las cuentas de esta comisión.</p><button type="button" className="secondary" onClick={() => { setAccountsLoading(true); setError(''); setReload(n => n + 1) }}>Reintentar cuentas de la comisión</button></div> : !users.length ? <p className="muted">No hay cuentas que pueda restablecer en esta comisión. Se requiere ser coordinador autorizado en un período activo.</p> : <ActionForm label="Restablecer cuenta de integrante" dirty={dirty} disabled={busy} onCancel={() => setDirty(false)}><form onChange={() => setDirty(true)} onSubmit={reset}><fieldset disabled={busy}><label>Cuenta del integrante<select name="userId" required><option value="">Seleccione una cuenta</option>{users.map(u => <option key={u.id} value={u.id}>{u.display_name} · {u.username ?? 'Sin identificador'}</option>)}</select></label><label>Contraseña temporal<input type="password" name="temporaryPassword" required minLength={12} maxLength={72} autoComplete="new-password" /></label><p className="field-help">La acción cambia el acceso global de esa cuenta, cierra sus sesiones y obliga un cambio al ingresar. Nunca incluya la contraseña en comentarios ni documentos.</p><button><Icon name="lock" size={16} />Restablecer acceso</button></fieldset></form></ActionForm>}</section>}
      </section>
    </section>
  }
  return <section className="organization-workspace">
    <header className="plan-wizard-header">
      <span className="section-kicker review-kicker">PERSONAS Y RESPONSABILIDADES</span>
      <h1>Mi organización</h1>
      <p className="field-help">Comisiones en las que participa, con su responsable, integrantes e historial. La recuperación de cuentas requiere autorización expresa de administración.</p>
    </header>
    {toasts}
    <section className="card organization-scope-browser">
      {loading && <p role="status">Cargando comisiones…</p>}
      {!loading && scopesFailed && <div className="empty-state"><p>No se pudieron cargar sus comisiones.</p><button type="button" className="secondary" onClick={() => { setLoading(true); setScopesFailed(false); setError(''); setScopeReload(n => n + 1) }}>Reintentar comisiones</button></div>}
      {!loading && !scopesFailed && !scopes.length && <p className="muted">No tiene comisiones asignadas.</p>}
      {!loading && scopes.length > 0 && <>
        <div className="organization-filters" role="search">
          <label className="organization-search"><span className="sr-only">Buscar comisión</span><Icon name="search" size={16} /><input type="search" placeholder="Buscar comisión…" aria-label="Buscar comisión" value={query} onChange={e => setQuery(e.currentTarget.value)} /></label>
          {careers.length > 1 && <label>Carrera<select value={career} onChange={e => setCareer(e.currentTarget.value)}><option value="">Todas las carreras</option>{careers.map(name => <option key={name} value={name}>{name}</option>)}</select></label>}
          {periods.length > 1 && <label>Período<select value={period} onChange={e => setPeriod(e.currentTarget.value)}><option value="">Todos los períodos</option>{periods.map(name => <option key={name} value={name}>{name}</option>)}</select></label>}
          <span className="organization-count">{visible.length} {visible.length === 1 ? 'comisión' : 'comisiones'}</span>
        </div>
        {grouped.length === 0 && <p className="muted">Ninguna comisión coincide con la búsqueda.</p>}
        {grouped.map(group => <section key={group.name} className="organization-career-group" aria-label={group.name}>
          <h2>{group.name} <small>{group.items.length}</small></h2>
          <ul>{group.items.map(s => <li key={s.id}><button type="button" className="organization-scope-row" data-scope-id={s.id} disabled={busy} onClick={() => void choose(s.id)}>
            <span className="organization-scope-name">{s.group_name}</span>
            <span className="organization-scope-period">{s.period_name}</span>
            {s.my_role ? <span className={'status-badge' + (s.my_role === 'MEMBER' ? '' : ' active')}>{roleLabels[s.my_role]}</span> : <span />}
            <Icon name="chevronRight" size={18} />
          </button></li>)}</ul>
        </section>)}
      </>}
    </section>
  </section>
}
