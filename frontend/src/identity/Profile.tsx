import { useEffect, useState } from 'react'
import { api, type Account } from '../shared/api'
import { ActionForm } from '../shared/ActionForm'
import { Icon } from '../shared/Icon'
import { Toast } from '../shared/Toast'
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

export function ProfileView({ account, onPasswordChanged }: { account: Account; onPasswordChanged: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null), [error, setError] = useState(''), [reload, setReload] = useState(0)
  useEffect(() => {
    let active = true
    api<Profile>('/auth/profile').then(value => { if (active) { setProfile(value); setError('') } }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'No se pudo consultar el perfil.') })
    return () => { active = false }
  }, [reload])
  const fields: [string, string][] = [['Nombres', account.firstNames ?? '—'], ['Apellidos', account.lastNames ?? '—'], ['Correo institucional', account.email], ['Usuario', account.username ?? '—'], ['Rol en el sistema', account.systemRole === 'ADMIN' ? 'Administración' : 'Usuario']]
  return <section className="profile-page" aria-label="Mi perfil">
    <header className="profile-hero card">
      <Avatar account={account} size="large" />
      <div>
        <span className="section-kicker">MI CUENTA</span>
        <h1>{account.displayName}</h1>
        <p className="muted">{account.email}</p>
      </div>
      {account.systemRole === 'ADMIN' && <span className="status-badge active">Administración</span>}
    </header>
    {error && <Toast message={error} onDismiss={() => setError('')} />}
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
      <section className="card profile-card profile-wide" aria-label="Funciones y grupos">
        <div className="section-heading"><span className="section-icon"><Icon name="users" /></span><div><span className="section-kicker">PARTICIPACIÓN</span><h2>Mis funciones y grupos</h2></div></div>
        {!profile ? (error ? <button type="button" className="secondary" onClick={() => setReload(n => n + 1)}>Reintentar perfil</button> : <p role="status">Consultando funciones y grupos…</p>) : <>
          <h3 className="profile-subtitle">Funciones habilitadas</h3>
          <ul className="profile-capabilities">{capabilityLabels.map(([key, label]) => <li key={key} className={profile.capabilities[key] ? 'is-enabled' : 'is-disabled'}><Icon name={profile.capabilities[key] ? 'check' : 'x'} size={16} />{label}<span className="sr-only">{profile.capabilities[key] ? ': habilitada' : ': no habilitada'}</span></li>)}</ul>
          <p className="field-help">Determinan en qué etapas de los flujos puede participar.</p>
          <h3 className="profile-subtitle">Grupos del período</h3>
          {profile.scopes.length === 0 ? <p className="muted">No integra grupos en períodos abiertos.</p> : <ul className="profile-list">{profile.scopes.map((scope, index) => <li key={index}><div><strong>{scope.groupName}</strong><small>{(scope.careerName ?? 'Facultad') + ' · ' + scope.periodName}</small></div><span className="status-badge">{scope.positionLabel || roleLabels[scope.role]}</span></li>)}</ul>}
          {profile.positions.length > 0 && <><h3 className="profile-subtitle">Cargos institucionales</h3><ul className="profile-list">{profile.positions.map((position, index) => <li key={index}><div><strong>{position.name}</strong><small>{(position.careerName ?? 'Facultad') + ' · ' + position.periodName}</small></div></li>)}</ul></>}
        </>}
      </section>
    </div>
  </section>
}
