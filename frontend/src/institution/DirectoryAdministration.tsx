import { confirmAction } from '../shared/confirm-action'
import { Toast } from '../shared/Toast'
import { useEffect, useState } from 'react'
import { api, groupTypeLabels, type Group, type User } from '../shared/api'
import { TemporaryPasswordReset } from './TemporaryPasswordReset'
import { Icon } from '../shared/Icon'
import { UserCapabilities } from './UserCapabilities'
import { capabilitiesOf } from './user-capabilities'
interface Directory { items: User[]; total: number; page: number; size: number }
export function DirectoryAdministration({ mode, groups, reload, suggestedQuery, onChange, onDirtyChange, onManageMembers }: { mode: 'users' | 'groups'; onManageMembers?: (groupId: string) => void; groups: Group[]; reload: number; suggestedQuery: string; onChange: () => Promise<void>; onDirtyChange: (dirty: boolean) => void }) {
  const [query, setQuery] = useState(''); const [groupSearch, setGroupSearch] = useState(''); const [filter, setFilter] = useState({ query: '', active: '', page: 0 }); const [directory, setDirectory] = useState<Directory | null>(null)
  const [user, setUser] = useState<User | null>(null); const [group, setGroup] = useState<Group | null>(null)
  const [baseline, setBaseline] = useState(''); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false); const [refresh, setRefresh] = useState(0)
  const [resetUser,setResetUser] = useState<User | null>(null); const [resetDirty,setResetDirty] = useState(false)
  const [directoryFailed, setDirectoryFailed] = useState(false), [directoryLoading, setDirectoryLoading] = useState(true)
  const dirty = resetDirty || ((!!user || !!group) ? JSON.stringify(user ?? group) !== baseline : false)
  useEffect(() => { onDirtyChange(dirty); const prevent = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }; window.addEventListener('beforeunload', prevent); return () => { onDirtyChange(false); window.removeEventListener('beforeunload', prevent) } }, [dirty, onDirtyChange])
  const [previousSuggestion, setPreviousSuggestion] = useState(suggestedQuery)
  if (previousSuggestion !== suggestedQuery) { setPreviousSuggestion(suggestedQuery); setQuery(suggestedQuery); setFilter({ query: suggestedQuery, active: '', page: 0 }) }
  useEffect(() => { if (mode !== 'users') return; let active = true; const params = new URLSearchParams({ query: filter.query, page: String(filter.page) }); if (filter.active) params.set('active', filter.active); Promise.resolve().then(() => { if (active) setDirectoryLoading(true) }); api<Directory>('/admin/users/directory?' + params).then(data => { if (active) { setDirectory(data); setDirectoryFailed(false) } }).catch(e => { if (active) { setError(e.message); setDirectory(null); setDirectoryFailed(true) } }).finally(() => { if (active) setDirectoryLoading(false) }); return () => { active = false } }, [mode, filter, reload, refresh])
  async function canLeave() { return !dirty || (await confirmAction('¿Descartar los cambios del perfil sin guardar?')) }
  async function editUser(value: User) { if ((await canLeave())) { setResetUser(null); setResetDirty(false); setUser({ ...value }); setGroup(null); setBaseline(JSON.stringify(value)); setError(''); setNotice('') } }
  async function editGroup(value: Group) { if ((await canLeave())) { setResetUser(null); setResetDirty(false); setGroup({ ...value }); setUser(null); setBaseline(JSON.stringify(value)); setError(''); setNotice('') } }
  async function save() {
    setBusy(true); setError(''); setNotice('')
    try {
      if (user) await api('/admin/users/' + user.id, 'PUT', { rowVersion: user.row_version, displayName: user.display_name, systemRole: user.system_role, username: user.username ?? undefined, firstNames: user.first_names ?? undefined, lastNames: user.last_names ?? undefined, capabilities: capabilitiesOf(user) })
      if (group) await api('/admin/groups/' + group.id, 'PUT', { rowVersion: group.row_version, name: group.name, groupType: group.group_type, active: group.active })
      setUser(null); setGroup(null); setRefresh(n => n + 1); setNotice('Perfil actualizado.'); await onChange()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar el perfil.') } finally { setBusy(false) }
  }
  async function toggle(value: User) {
    if (!(await canLeave())) return; setBusy(true); setError(''); setNotice('')
    try { await api('/admin/users/' + value.id + '/active', 'PATCH', { rowVersion: value.row_version, active: !value.active }); setUser(null); setGroup(null); setRefresh(n => n + 1); setNotice('Acceso actualizado.'); await onChange() }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cambiar el acceso.') } finally { setBusy(false) }
  }
  async function reloadProfile() {
    if (!(await canLeave())) return; setError('')
    try { if (user) { const latest = await api<User>('/admin/users/' + user.id); setUser(latest); setBaseline(JSON.stringify(latest)) } if (group) { const latest = (await api<Group[]>('/admin/groups')).find(g => g.id === group.id); if (latest) { setGroup(latest); setBaseline(JSON.stringify(latest)) } } }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo recargar.') }
  }
  return <section className="card">
    <div className="section-heading">
      <span className="section-icon"><Icon name={mode === 'users' ? 'users' : 'settings'} /></span>
      <div>
        <span className="section-kicker">GESTIÓN INSTITUCIONAL</span>
        <h2>{mode === 'users' ? 'Directorio de usuarios' : 'Perfiles de grupos'}</h2>
      </div>
    </div>
    {error && <Toast message={error} />}{notice && <Toast tone="success" message={notice} />}
    {mode === 'users' && <><form className="filter-toolbar directory-filters" onSubmit={e => { e.preventDefault(); setFilter(f => ({ ...f, query, page: 0 })) }}><label>Buscar usuarios<input maxLength={200} value={query} placeholder="Nombre, usuario o correo institucional…" onChange={e => { const value = e.currentTarget.value; setQuery(value); setDirectory(null); setDirectoryLoading(true); setFilter(f => ({ ...f, query: value, page: 0 })) }} /></label><label>Estado de acceso<select value={filter.active} onChange={e => setFilter(f => ({ ...f, active: e.target.value, page: 0 }))}><option value="">Todos los estados</option><option value="true">Solo activos</option><option value="false">Solo inactivos</option></select></label><button className="secondary" disabled={directoryLoading}><Icon name="search" size={16} />Buscar usuarios</button></form>
    {!directory && directoryLoading ? <p role="status">Cargando directorio…</p> : directoryFailed || !directory ? <div className="empty-state"><p>No se pudo cargar el directorio.</p><button type="button" className="secondary" onClick={() => { setDirectoryLoading(true); setError(''); setRefresh(n => n + 1) }}>Reintentar directorio</button></div> : <div className={'table-container-wrapper' + (directoryLoading ? ' is-searching' : '')} aria-busy={directoryLoading}><div className="table-scroll"><table><thead><tr><th>Nombre</th><th>Correo</th><th>Usuario</th><th>Acceso</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{directory.items.map(u => <tr key={u.id} className={resetUser?.id === u.id ? 'row-selected' : undefined}><td><span className="user-avatar-badge" aria-hidden="true">{u.display_name.charAt(0).toUpperCase()}</span><span>{u.display_name}</span></td><td>{u.email}</td><td>{u.username ?? "Pendiente"}</td><td>{u.system_role === 'ADMIN' ? <span className="status-badge role-admin">Administrador</span> : <span className="user-role-plain">Usuario</span>}</td><td><span className={'user-status ' + (u.active ? 'is-active' : 'is-inactive')}>{u.active ? 'Activo' : 'Inactivo'}</span></td><td className="row-actions"><button type="button" disabled={busy} className="secondary table-action-icon-btn" title="Editar perfil" aria-label={'Editar perfil de ' + u.display_name} onClick={() => editUser(u)}><Icon name="edit" size={16} /></button>{' '}<button type="button" disabled={busy} className={'secondary table-action-icon-btn' + (u.active ? ' danger-text' : '')} title={u.active ? 'Desactivar cuenta' : 'Activar cuenta'} onClick={() => void toggle(u)} aria-label={(u.active ? 'Desactivar ' : 'Activar ') + u.display_name}><Icon name={u.active ? 'lock' : 'check'} size={16} /></button>{' '}<button type="button" className="secondary table-action-icon-btn" disabled={busy || !u.active} title="Restablecer contraseña temporal" aria-label={'Restablecer acceso de ' + u.display_name} onClick={async () => { if ((await canLeave())) { setUser(null); setGroup(null); setResetDirty(false); setResetUser(u); setNotice(''); setError('') } }}><Icon name="key" size={16} /></button></td></tr>)}</tbody></table></div>{directory.items.length === 0 && <p>No hay usuarios que coincidan.</p>}
      <div className="pagination directory-pagination"><span>Página {directory.page + 1} de {Math.max(1, Math.ceil(directory.total / directory.size))} · {directory.total} usuarios</span>{directory.total > directory.size && <><button className="secondary table-action-icon-btn" title="Usuarios anteriores" aria-label="Usuarios anteriores" disabled={directory.page === 0 || directoryLoading} onClick={() => setFilter(f => ({ ...f, page: f.page - 1 }))}><Icon name="chevronLeft" size={16} /></button><button className="secondary table-action-icon-btn" title="Usuarios siguientes" aria-label="Usuarios siguientes" disabled={(directory.page + 1) * directory.size >= directory.total || directoryLoading} onClick={() => setFilter(f => ({ ...f, page: f.page + 1 }))}><Icon name="chevronRight" size={16} /></button></>}</div></div>}
    {resetUser && <TemporaryPasswordReset key={resetUser.id} user={resetUser} onDirtyChange={setResetDirty} onClose={async () => { if ((await canLeave())) { setResetUser(null); setResetDirty(false) } }} onComplete={async () => { setResetUser(null); setResetDirty(false); setRefresh(n => n + 1); setNotice('Acceso restablecido. Se requerirá cambiar la contraseña temporal.'); await onChange() }} />}
    </>}
    {mode === 'groups' && (
      <div className="groups-catalog-wrapper" style={{ marginTop: 16 }}>
        <div className="grid" style={{ marginBottom: 16 }}>
          <label>Perfil de grupo<select aria-label="Perfil de grupo" value={group?.id ?? ''} disabled={busy} onChange={async e => { const nextValue = e.currentTarget.value; const selected = groups.find(g => g.id === nextValue); if (selected) editGroup(selected); else if ((await canLeave())) { setGroup(null); setUser(null) } }}><option value="">Seleccione</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}{!g.active && ' · Inactivo'}</option>)}</select></label>
          <label>Filtrar catálogo de grupos<input placeholder="Buscar por denominación o tipo…" value={groupSearch} onChange={e => setGroupSearch(e.target.value)} /></label>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Denominación del grupo</th>
                <th>Tipo institucional</th>
                <th>Trámite del plan</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {groups
                .filter(g => !groupSearch || g.name.toLowerCase().includes(groupSearch.toLowerCase()) || (groupTypeLabels[g.group_type] ?? g.group_type).toLowerCase().includes(groupSearch.toLowerCase()))
                .map(g => (
                  <tr key={g.id} className={group?.id === g.id ? 'row-selected' : undefined}>
                    <td><strong>{g.name}</strong></td>
                    <td><span className="status-badge">{groupTypeLabels[g.group_type] ?? g.group_type}</span></td>
                    <td><span className="user-role-plain">{g.completion_status === 'VALIDATED' ? 'Validación para trámite externo' : g.completion_status === 'APPROVED' ? 'Aprobación interna' : 'Sin flujo'}</span></td>
                    <td><span className={'user-status ' + (g.active ? 'is-active' : 'is-inactive')}>{g.active ? 'Activo' : 'Inactivo'}</span></td>
                    <td className="row-actions">
                      {onManageMembers && <button type="button" disabled={busy} className="secondary table-action-icon-btn" title="Integrantes del grupo" aria-label={'Integrantes de ' + g.name} onClick={() => onManageMembers(g.id)}><Icon name="users" size={16} /></button>}{' '}
                      <button type="button" disabled={busy} className="secondary table-action-icon-btn" title="Editar perfil del grupo" aria-label={'Editar perfil de ' + g.name} onClick={() => editGroup(g)}>
                        <Icon name="edit" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    )}
    {(user || group) && <section className="card animate-reveal" style={{ marginTop: 24, border: '1px solid var(--border)' }}><form onSubmit={e => { e.preventDefault(); void save() }}><fieldset disabled={busy}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="section-icon"><Icon name={user ? 'users' : 'settings'} size={20} /></span>
          <div>
            <span className="section-kicker">EDICIÓN INSTITUCIONAL</span>
            <h3 style={{ margin: 0 }}>{user ? 'Editar perfil de ' + user.display_name : 'Editar perfil de ' + (group?.name ?? '')}</h3>
          </div>
        </div>
        <button type="button" className="icon-button" onClick={async () => { if ((await canLeave())) { setUser(null); setGroup(null) } }} title="Cerrar edición" aria-label="Cerrar edición"><Icon name="x" size={18} /></button>
      </div>
      {user && <><label>Nombre actualizado del usuario<input required maxLength={160} readOnly={!!user.first_names && !!user.last_names} value={user.first_names && user.last_names ? user.first_names + ' ' + user.last_names : user.display_name} onChange={e => setUser({ ...user, display_name: e.target.value })} /></label><div className="grid"><label>Nombres del usuario<input maxLength={80} value={user.first_names ?? ''} onChange={e => setUser({ ...user, first_names: e.target.value || null })} /></label><label>Apellidos del usuario<input maxLength={80} value={user.last_names ?? ''} onChange={e => setUser({ ...user, last_names: e.target.value || null })} /></label></div><label>Usuario de acceso<input required maxLength={100} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,99}" value={user.username ?? ''} onChange={e => setUser({ ...user, username: e.target.value })} /></label><p className="field-help">Al completar nombres y apellidos, el nombre visible se compone de ambos. Los nombres históricos sin desglosar se conservan.</p><p className="muted" style={{ fontSize: '0.85rem' }}>Correo institucional: <strong>{user.email}</strong></p><label>Permiso actualizado del sistema<select value={user.system_role} onChange={e => setUser({ ...user, system_role: e.target.value })}><option value="USER">Usuario</option><option value="ADMIN">Administrador</option></select></label><p className="field-help">Cambiar permisos revoca las sesiones de esa cuenta. Debe conservarse al menos un administrador activo.</p><UserCapabilities legend="Funciones actualizadas del usuario" value={capabilitiesOf(user)} onChange={value => setUser({ ...user, can_elaborate: value.includes('ELABORATE'), can_review: value.includes('REVIEW'), can_validate: value.includes('VALIDATE'), can_approve: value.includes('APPROVE') })} /></>}
      {group && <><label>Nombre actualizado del grupo<input required maxLength={160} value={group.name} onChange={e => setGroup({ ...group, name: e.target.value })} /></label><label>Tipo actualizado del grupo<select value={group.group_type} onChange={e => setGroup({ ...group, group_type: e.target.value })}><option value="COMMISSION">Comisión</option><option value="UNIT">Unidad</option><option value="CLUB">Club</option><option value="OTHER">Otro</option></select></label><label className="check"><input type="checkbox" checked={group.active} onChange={e => setGroup({ ...group, active: e.target.checked })} />Grupo activo</label><p className="field-help">Desactivar oculta el grupo y bloquea el acceso de sus integrantes a los documentos. Conserva documentos y pertenencias.</p></>}
      <div style={{ display: 'flex', gap: 12, marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
        <button disabled={!dirty}><Icon name="check" size={16} />Guardar perfil</button>
        <button type="button" className="secondary" onClick={async () => { if ((await canLeave())) { setUser(null); setGroup(null) } }}>Cerrar edición</button>
        <button type="button" className="secondary" onClick={() => void reloadProfile()}><Icon name="refresh" size={16} />Recargar perfil</button>
      </div>
    </fieldset></form></section>}
  </section>
}
