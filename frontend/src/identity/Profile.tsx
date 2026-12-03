import { useEffect, useRef, useState } from 'react'
import { api, type Account } from '../shared/api'
import { ActionForm } from '../shared/ActionForm'
import { Icon } from '../shared/Icon'
import { Toast } from '../shared/Toast'
import { confirmAction } from '../shared/confirm-action'
import { ChangePassword } from './Access'
import { Avatar } from './Avatar'
import './profile.css'

interface Profile {
  capabilities: { elaborate: boolean; review: boolean; validate: boolean; approve: boolean }
  scopes: { groupName: string; careerName: string | null; periodName: string; role: 'PRINCIPAL' | 'COORDINATOR' | 'MEMBER'; positionLabel: string }[]
  positions: { name: string; careerName: string | null; periodName: string }[]
}

const capabilityLabels = [['elaborate', 'Elaborar'], ['review', 'Revisar'], ['validate', 'Validar'], ['approve', 'Aprobar']] as const
const roleLabels = { PRINCIPAL: 'Responsable principal', COORDINATOR: 'Coordinación', MEMBER: 'Integrante' }

const maxPhotoBytes = 5 * 1024 * 1024

export function ProfileView({ account, onPasswordChanged, onAccountChanged }: { account: Account; onPasswordChanged: () => void; onAccountChanged: () => Promise<void> }) {
  const [profile, setProfile] = useState<Profile | null>(null), [error, setError] = useState(''), [reload, setReload] = useState(0)
  const [notice, setNotice] = useState(''), [photoBusy, setPhotoBusy] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)
  async function changePhoto(file: File | undefined) {
    if (photoInput.current) photoInput.current.value = ''
    if (!file) return
    // Early client checks only spare a round trip; the server re-validates and re-encodes.
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setError('Seleccione una imagen JPG o PNG.'); return }
    if (file.size > maxPhotoBytes) { setError('La imagen debe pesar como máximo 5 MB.'); return }
    const body = new FormData(); body.append('file', file)
    setPhotoBusy(true); setError('')
    try { await api('/auth/profile/avatar', 'PUT', body); await onAccountChanged(); setNotice('Foto de perfil actualizada.') }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo actualizar la foto.') }
    finally { setPhotoBusy(false) }
  }
  async function removePhoto() {
    if (!(await confirmAction('¿Quitar la foto de perfil? Se mostrarán sus iniciales.'))) return
    setPhotoBusy(true); setError('')
    try { await api('/auth/profile/avatar', 'DELETE'); await onAccountChanged(); setNotice('Foto de perfil quitada.') }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo quitar la foto.') }
    finally { setPhotoBusy(false) }
  }
  useEffect(() => {
    let active = true
    api<Profile>('/auth/profile').then(value => { if (active) { setProfile(value); setError('') } }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'No se pudo consultar el perfil.') })
    return () => { active = false }
  }, [reload])
  const fields: [string, string][] = [['Nombres', account.firstNames ?? '—'], ['Apellidos', account.lastNames ?? '—'], ['Correo institucional', account.email], ['Usuario', account.username ?? '—'], ['Rol en el sistema', account.systemRole === 'ADMIN' ? 'Administración' : 'Usuario']]
  return <section className="profile-page" aria-label="Mi perfil">
    <header className="profile-hero card">
      <button type="button" className="profile-photo-trigger" disabled={photoBusy} onClick={() => photoInput.current?.click()} aria-label={account.avatarVersion ? 'Cambiar foto de perfil' : 'Subir foto de perfil'} title="JPG o PNG, hasta 5 MB">
        <Avatar account={account} size="large" />
        <span className="profile-photo-overlay" aria-hidden="true"><Icon name="camera" size={20} />{account.avatarVersion ? 'Cambiar' : 'Subir'}</span>
      </button>
      <input ref={photoInput} type="file" accept="image/jpeg,image/png" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={event => void changePhoto(event.target.files?.[0])} />
      <div>
        <span className="section-kicker">MI CUENTA</span>
        <h1>{account.displayName}</h1>
        <p className="muted">{account.email}</p>
        {account.avatarVersion && <button type="button" className="profile-photo-remove" disabled={photoBusy} onClick={() => void removePhoto()}>Quitar foto</button>}
      </div>
      {account.systemRole === 'ADMIN' && <span className="status-badge active">Administración</span>}
    </header>
    {error && <Toast message={error} onDismiss={() => setError('')} />}
    {notice && <Toast message={notice} tone="success" onDismiss={() => setNotice('')} />}
    <div className="profile-grid">
      <section className="card profile-card" aria-label="Datos de la cuenta">
        <div className="section-heading"><span className="section-icon"><Icon name="user" /></span><div><span className="section-kicker">IDENTIDAD INSTITUCIONAL</span><h2>Datos de la cuenta</h2></div></div>
        <dl className="profile-fields">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <p className="field-help">Estos datos figuran en los documentos firmados. Para corregirlos, contacte a administración.</p>
      </section>
      <section className="card profile-card" aria-label="Seguridad">
        <div className="section-heading"><span className="section-icon amber"><Icon name="lock" /></span><div><span className="section-kicker">SEGURIDAD</span><h2>Contraseña</h2></div></div>
        <p className="muted">Al guardar una nueva contraseña se cerrarán sus sesiones activas y deberá ingresar de nuevo.</p>
        <ActionForm label="Cambiar contraseña" icon="lock"><ChangePassword temporary={false} embedded onComplete={onPasswordChanged} /></ActionForm>
      </section>
      <section className="card profile-card profile-wide" aria-label="Funciones y comisiones">
        <div className="section-heading"><span className="section-icon"><Icon name="users" /></span><div><span className="section-kicker">PARTICIPACIÓN</span><h2>Mis funciones y comisiones</h2></div></div>
        {!profile ? (error ? <button type="button" className="secondary" onClick={() => setReload(n => n + 1)}>Reintentar perfil</button> : <p role="status">Consultando funciones y comisiones…</p>) : <>
          <h3 className="profile-subtitle">Funciones habilitadas</h3>
          <ul className="profile-capabilities">{capabilityLabels.map(([key, label]) => <li key={key} className={profile.capabilities[key] ? 'is-enabled' : 'is-disabled'}><Icon name={profile.capabilities[key] ? 'check' : 'x'} size={16} />{label}<span className="sr-only">{profile.capabilities[key] ? ': habilitada' : ': no habilitada'}</span></li>)}</ul>
          <p className="field-help">Determinan en qué etapas de los flujos puede participar.</p>
          <h3 className="profile-subtitle">Comisiones del período</h3>
          {profile.scopes.length === 0 ? <p className="muted">No integra comisiones en períodos abiertos.</p> : <ul className="profile-list">{profile.scopes.map((scope, index) => <li key={index}><div><strong>{scope.groupName}</strong><small>{(scope.careerName ?? 'Facultad') + ' · ' + scope.periodName}</small></div><span className="status-badge">{scope.positionLabel || roleLabels[scope.role]}</span></li>)}</ul>}
          {profile.positions.length > 0 && <><h3 className="profile-subtitle">Cargos institucionales</h3><ul className="profile-list">{profile.positions.map((position, index) => <li key={index}><div><strong>{position.name}</strong><small>{(position.careerName ?? 'Facultad') + ' · ' + position.periodName}</small></div></li>)}</ul></>}
        </>}
      </section>
    </div>
  </section>
}
