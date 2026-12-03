import { FileInput } from '../shared/FileInput'
import { confirmAction } from '../shared/confirm-action'
import { useEffect, useState, type FormEvent } from 'react'
import { api, downloadPrivateResult } from '../shared/api'
import { Icon } from '../shared/Icon'
import { Toast } from '../shared/Toast'
import './user-import.css'

type ImportRow = { number: number; data: { username: string; email: string; firstNames: string; lastNames: string; scopeId: string | null; membershipRole: string; positionLabel: string }; errors: string[] }
type Preview = { id: string; sourceName: string; sha256: string; expiresAt: string; committedAt: string | null; importedCount: number; rows: ImportRow[]; validCount: number; errorCount: number }
export function UserImportWorkspace({ onDirtyChange, onChange }: { onDirtyChange: (dirty: boolean) => void; onChange: () => Promise<void> }) {
  const [open, setOpen] = useState(false), [file, setFile] = useState<File | null>(null), [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [filter, setFilter] = useState('all'), [page, setPage] = useState(0), [confirmed, setConfirmed] = useState(false)
  const dirty = !!file || !!preview && !preview.committedAt
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false) }, [dirty, onDirtyChange])
  useEffect(() => {
    const prevent = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', prevent); return () => window.removeEventListener('beforeunload', prevent)
  }, [dirty])
  function template() { const text = '\uFEFFemail,username,first_names,last_names,scope_id,membership_role,position_label\r\nejemplo@example.invalid,ejemplo,Nombre,Apellido,,,\r\n'; const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'plantilla-usuarios.csv'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000) }
  async function reset() { if (dirty && !(await confirmAction('¿Descartar la preparación de importación? Ninguna cuenta se crea sin confirmación.'))) return; setFile(null); setPreview(null); setConfirmed(false); setError(''); setNotice(''); setPage(0); setFilter('all') }
  async function inspect(event: FormEvent) {
    event.preventDefault(); if (!file) return
    if (file.size > 1048576) { setError('El CSV supera 1 MB.'); return }
    setBusy(true); setError(''); setNotice(''); const data = new FormData(); data.set('file', file)
    try { setPreview(await api<Preview>('/admin/user-imports', 'POST', data)); setFile(null); setConfirmed(false); setPage(0); setFilter('all'); setNotice('Archivo analizado. Revise las filas antes de crear cuentas.') } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo analizar.') } finally { setBusy(false) }
  }
  async function commit() {
    if (!preview || !confirmed || !(await confirmAction('¿Crear ' + preview.validCount + ' cuentas nuevas y descargar sus contraseñas temporales? Esta acción no sobrescribe usuarios existentes.'))) return
    setBusy(true); setError(''); setNotice('')
    try { await downloadPrivateResult('/admin/user-imports/' + preview.id + '/commit', 'credenciales-importadas.csv'); setPreview({ ...preview, committedAt: new Date().toISOString(), importedCount: preview.validCount }); setConfirmed(false); setNotice('Cuentas creadas. Se inició la descarga única de credenciales temporales.'); await onChange() }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar.'); try { const fresh = await api<Preview>('/admin/user-imports/' + preview.id); if (fresh.committedAt) setPreview(fresh) } catch { /* Preserve the original error. */ } } finally { setBusy(false) }
  }
  const rows = preview?.rows.filter(r => filter === 'all' || (filter === 'errors' ? r.errors.length > 0 : !r.errors.length)) ?? []
  return <section className={'card import-workspace' + (open ? ' is-open' : ' is-collapsed')} aria-label="Importar usuarios masivamente">
    <div className="import-heading">
      <div className="section-heading" style={{ marginBottom: 0 }}>
        <span className="section-icon teal"><Icon name="users" /></span>
        <div>
          <span className="section-kicker">INCORPORACIÓN MASIVA</span>
          <h2>Importar usuarios</h2>
          <p className="muted import-desc">Carga un CSV, revisa los resultados y confirma el lote. Las cuentas existentes conservan sus datos y acceso.</p>
        </div>
      </div>
      <button type="button" className="secondary import-toggle-btn" disabled={busy} onClick={async () => {
        if (!open) setOpen(true);
        else {
          if (dirty && !(await confirmAction('Hay una importación preparada. ¿Cerrar y descartarla?'))) return;
          setFile(null); setPreview(null); setConfirmed(false); setOpen(false);
        }
      }}>
        <Icon name={open ? 'x' : 'arrow'} size={16} />
        {open ? 'Cerrar importación' : 'Abrir importador'}
      </button>
    </div>
    {open && <><ol className="import-steps" aria-label="Pasos de importación">{['Cargar archivo', 'Revisar filas', 'Crear y descargar'].map((label, index) => <li key={label} className={(preview ? preview.committedAt ? 2 : 1 : 0) === index ? 'current' : ''}><span>{index + 1}</span>{label}</li>)}</ol>{error && <Toast message={error} onDismiss={() => setError('')} />}{notice && <Toast tone="success" message={notice} onDismiss={() => setNotice('')} />}{!preview ? <div className="import-upload-grid"><form onSubmit={inspect}><fieldset disabled={busy}><label className="import-dropzone"><Icon name="document" size={36} /><strong>Seleccionar archivo CSV</strong><span>UTF-8 · coma o punto y coma · hasta 1 MB / 500 filas</span><FileInput aria-label="Archivo CSV de usuarios" accept=".csv,text/csv" required onChange={e => setFile(e.target.files?.[0] ?? null)} />{file && <small>{file.name} · {Math.ceil(file.size / 1024)} KB</small>}</label><button disabled={!file || busy}><Icon name="eye" size={16} />Analizar archivo</button></fieldset></form><aside className="import-guide"><h3>Prepara tus datos</h3><p>Columnas obligatorias: <code>email, username, first_names, last_names</code>.</p><p>Pertenencia opcional: <code>scope_id, membership_role, position_label</code>. Copia el ID de la comisión desde Carreras y comisiones.</p><p>Se crean cuentas USER con cambio obligatorio. No incluyas contraseñas ni permisos ADMIN en el archivo.</p><button type="button" className="secondary" onClick={template}><Icon name="document" size={16} />Descargar plantilla CSV</button></aside></div> : <><div className="import-file"><span><Icon name="document" /><strong>{preview.sourceName}</strong></span><small>Caduca: {new Date(preview.expiresAt).toLocaleString('es-EC')}</small><button type="button" className="secondary" disabled={busy} onClick={reset}>Preparar otro archivo</button></div><div className="organization-metrics"><div><strong>{preview.rows.length || preview.importedCount}</strong><span>Filas del lote</span></div><div><strong>{preview.validCount}</strong><span>Listas para importar</span></div><div><strong>{preview.errorCount}</strong><span>Filas por corregir</span></div></div>{preview.rows.length > 0 && <><div className="import-toolbar"><label>Filtrar resultados<select value={filter} onChange={e => { setFilter(e.target.value); setPage(0) }}><option value="all">Todas las filas</option><option value="errors">Con errores</option><option value="valid">Sin errores</option></select></label><span>{rows.length} resultado(s)</span></div><div className="table-scroll"><table><thead><tr><th>Fila</th><th>Persona / acceso</th><th>Pertenencia</th><th>Validación</th></tr></thead><tbody>{rows.slice(page * 15, (page + 1) * 15).map(row => <tr key={row.number}><td>{row.number}</td><td><strong>{row.data.firstNames} {row.data.lastNames}</strong><small className="import-detail">{row.data.username} · {row.data.email}</small></td><td>{row.data.scopeId ? <><span>{row.data.membershipRole === 'COORDINATOR' ? 'Coordinador' : 'Miembro'} · {row.data.positionLabel || 'Sin cargo'}</span><small className="import-detail">{row.data.scopeId}</small></> : 'Sin asignación'}</td><td>{row.errors.length ? <ul className="import-errors">{row.errors.map(message => <li key={message}>{message}</li>)}</ul> : <span className="status-badge active">Lista</span>}</td></tr>)}</tbody></table></div><div className="pagination"><span>Página {page + 1} · {rows.length} filas</span><button type="button" className="secondary" disabled={!page || busy} onClick={() => setPage(p => p - 1)}>Filas anteriores</button><button type="button" className="secondary" disabled={(page + 1) * 15 >= rows.length || busy} onClick={() => setPage(p => p + 1)}>Filas siguientes</button></div></>}{preview.committedAt ? <div className="import-result"><Icon name="check" size={28} /><div><h3>{preview.importedCount} {preview.importedCount === 1 ? 'cuenta creada' : 'cuentas creadas'}</h3><p>Las credenciales se entregan una sola vez. Si perdiste la descarga, restablece el acceso desde el directorio; no vuelvas a importar estas cuentas.</p></div></div> : <div className="import-confirm"><h3>Confirmar incorporación</h3><p>El lote se guarda completo o no se guarda. Corrige los errores en el CSV y vuelve a cargarlo.</p><label className="check"><input type="checkbox" checked={confirmed} disabled={busy || preview.errorCount > 0} onChange={e => setConfirmed(e.target.checked)} />Revisé las filas y guardaré el archivo de credenciales en un lugar privado para entregarlas a cada titular.</label><button type="button" disabled={busy || !confirmed || preview.errorCount > 0} onClick={commit}><Icon name="check" size={16} />Crear cuentas y descargar credenciales</button><small>La descarga contiene contraseñas temporales. No la compartas como reporte ni la subas al repositorio.</small></div>}</>}</>}</section>
}
