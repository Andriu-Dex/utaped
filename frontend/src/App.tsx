import { confirmAction } from './shared/confirm-action'
import { Toast } from './shared/Toast'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Access, ChangePassword } from './identity/Access'
import { AdminDashboard } from './institution/AdminDashboard'
import { adminPages, adminNavGroups, isAdminPage, type AdminPage } from './institution/adminNavigation'
import { Administration } from './institution/Administration'
import { WorkPlans } from './planning/WorkPlans'
import { clearDraftPreviewCache } from './planning/draft-preview-cache'
import { TrackingDashboard } from './planning/TrackingDashboard'
import { ChoicePicker } from './shared/ChoicePicker'
import { ProfileView } from './identity/Profile'
import { Avatar } from './identity/Avatar'
import { shortName } from './identity/accountName'
import { NotificationIndicator, type NotificationTarget } from './notifications/Notifications'
import { api, ApiError, refreshCsrf, type Account, type Group, type Member, type Period } from './shared/api'
import { Brand, Icon, type IconName } from './shared/Icon'
import './App.css'
import { ReportingDashboard } from './planning/ReportingDashboard'
import { ContextualOrganization } from './institution/ContextualOrganization'
import { ReviewWorkspace } from './workflow/ReviewWorkspace'

type View = 'home' | 'profile' | 'documents' | 'reviews' | 'my-organization' | AdminPage
const titles: Record<string, string> = { 'my-organization': 'Mi organización', home: 'Inicio', documents: 'Gestión documental', reviews: 'Revisión documental', ...Object.fromEntries(adminPages.map(page => [page.id, page.title])), profile: 'Mi perfil' }

function parseRoute(): {
  view: View
  targetDocId: string | null
  step: string | null
  workspace: 'administration' | 'documents' | null
  scopeId: string | null
  periodId: string | null
  groupId: string | null
} {
  const params = new URLSearchParams(window.location.search)
  const viewParam = params.get('view')
  const doc = params.get('doc')
  const step = params.get('step')
  const ws = params.get('workspace')
  const scope = params.get('scope')
  const period = params.get('period')
  const group = params.get('group')

  const validViews: View[] = [
    'home', 'profile', 'documents', 'reviews', 'my-organization', 'reporting',
    ...adminPages.map(page => page.id)
  ]
  // Older links and notifications point to the former password view, now part of the profile.
  const requestedView = viewParam === 'password' ? 'profile' : viewParam
  const view = (requestedView && validViews.includes(requestedView as View)) ? (requestedView as View) : (doc ? 'documents' : 'home')
  const workspace = ws === 'administration' || ws === 'documents' ? ws : (view === 'documents' ? 'documents' : null)

  return { view, targetDocId: doc, step, workspace, scopeId: scope, periodId: period, groupId: group }
}

function syncRoute(
  view: View,
  targetDocId: string | null,
  step: string | null,
  workspace: 'administration' | 'documents',
  scopeId?: string | null,
  periodId?: string | null,
  groupId?: string | null
) {
  const params = new URLSearchParams()
  if (view !== 'home' || targetDocId) {
    params.set('view', view)
  }
  if (targetDocId) {
    params.set('doc', targetDocId)
  }
  if (step) {
    params.set('step', step)
  }
  if (scopeId && view === 'my-organization') {
    params.set('scope', scopeId)
  }
  if (periodId && view === 'reporting') {
    params.set('period', periodId)
  }
  if (groupId && (view === 'groups' || view === 'home')) {
    params.set('group', groupId)
  }
  if (workspace === 'documents') {
    params.set('workspace', 'documents')
  }
  const query = params.toString()
  const nextUrl = query ? `${window.location.pathname}?${query}${window.location.hash}` : `${window.location.pathname}${window.location.hash}`
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (nextUrl !== currentUrl) {
    window.history.replaceState(null, '', nextUrl)
  }
}

export default function App() {
  const initialRoute = parseRoute()
  const [account,setAccount] = useState<Account | null>(null); const [loading,setLoading] = useState(true)
  // Home shortcut: asks the Documents page to open its creation dialog once.
  const [createRequest, setCreateRequest] = useState(0)
  const [error,setError] = useState(''); const [groups,setGroups] = useState<Group[]>([]); const [periods,setPeriods] = useState<Period[]>([])
  const [selected,setSelected] = useState(initialRoute.groupId ?? ''); const [members,setMembers] = useState<Member[]>([]); const [membersLoading,setMembersLoading] = useState(false)
  const [draftDirty,setDraftDirty] = useState(false)
  const [documentTarget,setDocumentTarget] = useState<string | null>(initialRoute.targetDocId)
  const [documentStep,setDocumentStep] = useState<string | null>(initialRoute.step)
  const [view,setView] = useState<View>(initialRoute.view); const content = useRef<HTMLElement>(null)
  const [reviewCount,setReviewCount] = useState(0)
  const [reportingPeriod, setReportingPeriod] = useState(initialRoute.periodId ?? '')
  const [organizationScope, setOrganizationScope] = useState(initialRoute.scopeId ?? '')
  const identityEpoch = useRef(0)
  const [workspace, setWorkspace] = useState<'administration' | 'documents'>(initialRoute.workspace ?? 'administration')
  const documentGroups = groups.filter(group => group.membership_role != null)
  if (view === 'home' && !selected && documentGroups.length === 1) { setSelected(documentGroups[0].id); setMembersLoading(true) }
  const canUseDocuments = account?.systemRole !== 'ADMIN' || documentGroups.length > 0
  const administrative = account?.systemRole === 'ADMIN' && (workspace === 'administration' || !canUseDocuments)
  const selectDocument = useCallback((docId: string | null, step?: string | null) => { setDocumentTarget(docId); setDocumentStep(step ?? null) }, [])
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('utaped-sidebar-collapsed') === 'true' } catch { return false }
  })
  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev
      try { localStorage.setItem('utaped-sidebar-collapsed', String(next)) } catch {}
      return next
    })
  }, [])

  async function switchWorkspace(next: 'administration' | 'documents') {
    if (next === 'documents' && !canUseDocuments) return
    if (draftDirty && !(await confirmAction('Hay cambios sin guardar. ¿Salir y descartarlos?'))) return
    setDraftDirty(false); setDocumentTarget(null); setDocumentStep(null); setWorkspace(next); setView('home'); setSelected(''); setMembers([])
  }

  async function navigate(next: View, targetDocId: string | null = null, targetStep: string | null = null) {
    if (isAdminPage(next) && next !== 'reporting' && account?.systemRole !== 'ADMIN') return
    if (next === 'documents' && (administrative || !canUseDocuments)) return
    if (next === view && targetDocId === documentTarget && targetStep === documentStep) return
    if (!draftDirty || (await confirmAction('Hay cambios sin guardar. ¿Salir y descartarlos?'))) {
      setDraftDirty(false)
      setCreateRequest(0)
      setDocumentTarget(targetDocId)
      setDocumentStep(targetStep)
      setView(next)
    }
  }

  async function openNotification(target: NotificationTarget) {
    const epoch = identityEpoch.current
    if (draftDirty && !(await confirmAction('Hay cambios sin guardar. ¿Salir y descartarlos?'))) return
    setDraftDirty(false)
    if (target.type === 'ACCOUNT') { setDocumentTarget(null); setDocumentStep(null); setView('profile') }
    else if (target.type === 'WORK_PLAN') {
      if (!canUseDocuments) { setError('No tiene una pertenencia activa para acceder al espacio documental.'); return }
      setWorkspace('documents')
      setDocumentTarget(target.id)
      setDocumentStep('general')
      setView('documents')
    }
    else {
      await load()
      if (epoch !== identityEpoch.current) return
      if (target.id !== selected) { setMembers([]); setMembersLoading(true); setSelected(target.id) }
      setDocumentTarget(null)
      setDocumentStep(null)
      if (account?.systemRole === 'ADMIN') { setWorkspace('administration'); setView('groups') } else setView('home')
    }
  }

  function clearAccount() {
    identityEpoch.current += 1
    clearDraftPreviewCache()
    setAccount(null)
    setSelected('')
    setGroups([])
    setPeriods([])
    setMembers([])
    setDraftDirty(false)
    setDocumentTarget(null)
    setDocumentStep(null)
    setView('home')
    setReviewCount(0)
    setReportingPeriod('')
    setOrganizationScope('')
    setWorkspace('administration')
    window.history.replaceState(null, '', window.location.pathname)
  }

  useEffect(() => { content.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }) }, [view, workspace])
  useEffect(() => {
    if (!account || account.mustChangePassword || administrative) return
    let active = true
    const refresh = () => api<{ counts: Record<string, number> }>('/pending-work?size=1').then(value => { if (active) setReviewCount(value.counts.REVIEW ?? 0) }).catch(() => {})
    void refresh()
    window.addEventListener('notifications-changed', refresh)
    return () => { active = false; window.removeEventListener('notifications-changed', refresh) }
  }, [account, administrative, view])

  useEffect(() => {
    if (account && !account.mustChangePassword) {
      syncRoute(view, documentTarget, documentStep, workspace, organizationScope, reportingPeriod, selected)
    }
  }, [account, view, documentTarget, documentStep, workspace, organizationScope, reportingPeriod, selected])

  useEffect(() => {
    const handlePopState = async () => {
      const route = parseRoute()
      if (draftDirty && !(await confirmAction('Hay cambios sin guardar. ¿Salir y descartarlos?'))) {
        syncRoute(view, documentTarget, documentStep, workspace, organizationScope, reportingPeriod, selected)
        return
      }
      setDraftDirty(false)
      setView(route.view)
      setDocumentTarget(route.targetDocId)
      setDocumentStep(route.step)
      setOrganizationScope(route.scopeId ?? '')
      setReportingPeriod(route.periodId ?? '')
      setSelected(route.groupId ?? '')
      if (route.workspace) setWorkspace(route.workspace)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [draftDirty, view, documentTarget, documentStep, workspace, organizationScope, reportingPeriod, selected])

  useEffect(() => {
    const expired = () => { if (!account) return; setLoading(true); clearAccount(); setError('Su sesión expiró. Ingrese nuevamente.'); refreshCsrf().catch(() => {}).finally(() => setLoading(false)) }
    window.addEventListener('session-expired', expired)
    return () => window.removeEventListener('session-expired', expired)
  }, [account])

  async function load() {
    const epoch = identityEpoch.current
    const [g, p] = await Promise.all([
      api<Group[]>('/groups'),
      api<Period[]>('/periods')
    ])
    if (epoch !== identityEpoch.current) return
    setGroups(g)
    setPeriods(p)
    setSelected(current => g.some(group => group.id === current) ? current : '')
  }

  async function refreshInstitution() {
    const epoch=identityEpoch.current; await load(); if(epoch!==identityEpoch.current) return; const fresh = await api<Account>('/auth/me'); if(epoch!==identityEpoch.current) return
    setAccount(current => JSON.stringify(current) === JSON.stringify(fresh) ? current : fresh)
  }

  useEffect(() => {
    refreshCsrf().then(() => api<Account>('/auth/me')).then(setAccount)
      .catch(e => { if (!(e instanceof ApiError && e.status === 401)) setError(e.message) }).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const epoch = identityEpoch.current
    if (account && !account.mustChangePassword) Promise.resolve().then(load).catch(e => { if (epoch !== identityEpoch.current) return; setError(e.message); if (e instanceof ApiError && e.status === 401) clearAccount() })
  }, [account])

  useEffect(() => {
    let cancelled=false
    if (selected) api<Member[]>('/groups/' + selected + '/members').then(data => { if (!cancelled) setMembers(data) }).catch(e => { if (!cancelled) setError(e.message) }).finally(() => { if (!cancelled) setMembersLoading(false) })
    return () => { cancelled=true }
  }, [selected])

  useEffect(() => {
    if (!account) return
    const topbar = document.querySelector('.topbar')
    if (!topbar) return
    const measure = () => {
      const height = Math.ceil(topbar.getBoundingClientRect().height) + 'px'
      document.documentElement.style.setProperty('--plan-topbar-height', height)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(topbar, { box: 'border-box' })
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [account, view, administrative])

  async function logout() { if (draftDirty && !(await confirmAction('Hay cambios sin guardar. ¿Cerrar sesión y descartarlos?'))) return; try { await api('/auth/logout','POST'); setLoading(true); clearAccount(); setError(''); await refreshCsrf() } catch(e) { setError(e instanceof Error ? e.message : 'No se pudo cerrar sesión.') } finally { setLoading(false) } }

  if (loading) return <main className="connecting"><Brand /><p role="status">Conectando con UTAPED…</p></main>
  if (!account) return <>{error && <Toast message={error} />}<Access onLogin={a => {setError('');setAccount(a)}} /></>

  function navButton(target: View, label: string, icon: IconName, count = 0) { return <button key={target} title={count ? label + ' · ' + count + ' pendientes' : label} aria-current={view === target ? 'page' : undefined} onClick={() => navigate(target)}><Icon name={icon} /><span>{label}</span>{count > 0 && <span className="nav-count" aria-hidden="true">{count}</span>}{view === target && <span className="nav-active-dot" />}</button> }

  return <div className={'shell' + (sidebarCollapsed ? ' sidebar-collapsed' : '')}><a className="skip-link" href="#main-content">Ir al contenido</a>
    <aside className="sidebar">
      <div className="sidebar-header">
        <Brand compact={sidebarCollapsed} />
        <button
          type="button"
          className="sidebar-toggle-btn"
          onClick={toggleSidebar}
          title={sidebarCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
          aria-label={sidebarCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
          aria-expanded={!sidebarCollapsed}
        >
          <Icon name="sidebar" size={18} />
        </button>
      </div>
      {!sidebarCollapsed && <p className="sidebar-section-label">ESPACIO INSTITUCIONAL</p>}
      {!account.mustChangePassword && <nav className="primary-nav" aria-label="Navegación principal">
        {administrative ? (
          <>
            <div className="sidebar-group sidebar-group-overview" role="group" aria-label="Visión general">
              {navButton('home', 'Panel general', 'home')}
            </div>
            {adminNavGroups.map(group => (
              <div key={group.title} className="sidebar-group" role="group" aria-label={group.title}>
                {!sidebarCollapsed && <span className="sidebar-group-label">{group.title}</span>}
                {group.items.map(page => navButton(page.id, page.label, page.icon))}
              </div>
            ))}
          </>
        ) : (
          <>
            {navButton('home', 'Inicio', 'home')}
            {navButton('documents', 'Documentos', 'document')}
            {navButton('reviews', 'Revisión documental', 'eye', reviewCount)}
            {navButton('my-organization', 'Mi organización', 'users')}
            {navButton('reporting', 'Reportes de gestión', 'chart')}
          </>
        )}
      </nav>}
      {!account.mustChangePassword && account.systemRole === 'ADMIN' && canUseDocuments && <label className="workspace-context">Espacio de trabajo<select aria-label="Espacio de trabajo" value={administrative ? 'administration' : 'documents'} onChange={event => switchWorkspace(event.target.value as 'administration' | 'documents')}><option value="administration">Administración</option><option value="documents">Espacio documental</option></select></label>}
      <button type="button" className="sidebar-account" aria-current={view === 'profile' ? 'page' : undefined} aria-label="Abrir mi perfil" title={account.displayName} disabled={account.mustChangePassword} onClick={() => navigate('profile')}><Avatar account={account} /><div><strong>{shortName(account)}</strong>{account.systemRole === 'ADMIN' ? <small>Administrador</small> : <small className="sidebar-account-hint">Ver mi perfil</small>}</div>{!account.mustChangePassword && <Icon name="chevronRight" size={16} />}</button>
      <button className="logout-button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={logout}><Icon name="logout" /><span>Cerrar sesión</span></button>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-branding">
          <div>
            <span className="breadcrumb">UTAPED <span>/</span> {account.mustChangePassword ? 'Primer acceso' : view === 'home' && administrative ? 'Panel general administrativo' : titles[view]}</span>
            <span className="workspace-caption">Gestión Documental Académica</span>
          </div>
        </div>
        <div className="topbar-actions"><span className="institution-pill">FISEI · UTA</span>{!account.mustChangePassword && <NotificationIndicator onOpenTarget={openNotification} />}</div>
      </header>
      <main id="main-content" ref={content} tabIndex={-1}>{error && <Toast message={error} />}
      {account.mustChangePassword ? <ChangePassword temporary onComplete={async () => { try { setAccount(await api<Account>('/auth/me')); setView('home') } catch { clearAccount() } }} /> : <>
        {view === 'my-organization' && !administrative ? <ContextualOrganization initialScopeId={organizationScope} onScopeChange={setOrganizationScope} onDirtyChange={setDraftDirty} /> : view === 'reporting' ? <ReportingDashboard initialPeriodId={reportingPeriod} onPeriodChange={setReportingPeriod} administrative={administrative} onOpenDocument={administrative ? undefined : id => navigate('documents', id, 'execution')} /> : view === 'reviews' && !administrative ? <ReviewWorkspace accountId={account.id} onDirtyChange={setDraftDirty} initialReviewId={documentTarget} onReviewSelect={selectDocument} onNavigateToDocuments={() => navigate('documents')} /> : view === 'documents' && !administrative && canUseDocuments ? <WorkPlans accountId={account.id} createSignal={createRequest} onDirtyChange={setDraftDirty} initialDocId={documentTarget} initialStep={documentStep} onDocumentSelect={selectDocument} onStepChange={setDocumentStep} /> : view === 'profile' ? <ProfileView account={account} onPasswordChanged={clearAccount} /> : isAdminPage(view) && account.systemRole === 'ADMIN' ? <Administration key={view + (view === 'groups' ? selected : '')} page={view} periods={periods} initialGroupId={selected} onChange={refreshInstitution} onDirtyChange={setDraftDirty} /> : administrative ? <AdminDashboard onOpen={(page, periodId) => { if (page === 'reporting') setReportingPeriod(periodId ?? ''); void navigate(page) }} /> : <>

          <TrackingDashboard displayName={account.displayName} firstName={account.firstNames} periods={periods} onOpen={(id, step = 'general') => navigate('documents', id, step)} onOpenDocuments={() => navigate('documents')} onCreateDocument={canUseDocuments ? () => void navigate('documents').then(() => setCreateRequest(n => n + 1)) : undefined} aside={<section className="card home-aside-card" aria-label="Integrantes de mis grupos"><span className="section-kicker">COLABORACIÓN</span><h2 className="home-aside-title">Integrantes de mis grupos</h2>
            {documentGroups.length === 0 ? <div className="empty-state"><Icon name="users" size={32} /><p>No tiene grupos disponibles.</p><small>Solicita la asignación al administrador.</small></div> : <label>Grupo a consultar<select aria-label="Grupo a consultar" value={selected} onChange={e => { if (e.target.value === selected) return; setMembers([]); setMembersLoading(!!e.target.value); setSelected(e.target.value) }}><option value="">Seleccione un grupo</option>{documentGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}{documentGroups.length > 0 && documentGroups.length <= 6 && !selected && <ChoicePicker label="Mis grupos" hint="Elija un grupo para ver quiénes lo integran y su función." choices={documentGroups.map(g => ({ id: g.id, title: g.name }))} onChoose={id => { setMembers([]); setMembersLoading(true); setSelected(id) }} />}
            {selected && <><h3>Integrantes</h3>{membersLoading ? <p role="status">Cargando integrantes…</p> : members.length === 0 ? <p className="muted">Sin integrantes disponibles.</p> : <ul className="member-list">{members.map(m => <li key={m.id}>{m.display_name} · {m.membership_role === 'COORDINATOR' ? 'Coordinador' : 'Miembro'}</li>)}</ul>}</>}
          </section>} />
        </>}
      </>}
      </main><footer className="workspace-footer"><span>UTAPED · Gestión Documental Académica</span><span>FISEI / Universidad Técnica de Ambato</span></footer>
    </div>
  </div>
}
