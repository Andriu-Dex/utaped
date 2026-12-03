import { FileInput } from '../shared/FileInput'
import { ActionForm } from '../shared/ActionForm'
import { Toast } from '../shared/Toast'
import { confirmAction } from '../shared/confirm-action'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { api, download } from '../shared/api'
import { confirmAndSign, type SigningPhase } from '../shared/confirmed-signature'
import { Icon } from '../shared/Icon'
import { SignatureChecklist } from './SignatureChecklist'

export interface SignedArtifact { id: string; signerName: string; signedAt: string; pageCount: number; signaturePageIndex: number; actorName?: string; certificateSubject?: string; approvedReviewId?: string }
interface SigningState {
  automaticSubmission: boolean; documentState: string; actorSigned: boolean; actorResponsible: boolean; pendingAuthors: { id: string; name: string; position: string }[]
  signingEnabled: boolean; signingBlockers: { section: string; message: string }[]; signed: SignedArtifact[]
  preparation: { rowVersion: number; pdfHash: string }
}
export function AuthorSigning({ targetDocId, artifactId, onSigned, onCancelled, onDirtyChange, onBusyChange, onPreviewChange, onFinish, onResolveSection, onResolveRequirement, documentType = 'T1', disabled = false, disabledHint, confirmation }: { confirmation?: ReactNode; targetDocId: string; artifactId: string; documentType?: 'T1' | 'T2' | 'T3'; onSigned?: () => void; onCancelled?: (message: string) => void; onFinish?: () => void; onResolveSection?: (section: 'general' | 'content' | 'matrix' | 'attachments') => void; onResolveRequirement?: (section: string) => void; onDirtyChange?: (dirty: boolean) => void; onBusyChange?: (busy: boolean) => void; onPreviewChange?: (signed: SignedArtifact | null, actorSigned: boolean) => void; disabled?: boolean; disabledHint?: ReactNode }) {
  const path = '/work-plans/' + targetDocId + '/artifacts/' + artifactId + '/signing'
  const operationContext = useRef({ active: false })
  useEffect(() => { const context = { active: true }; operationContext.current = context; return () => { context.active = false } }, [path])
  const [state, setState] = useState<SigningState | null>(null); const [error, setError] = useState('')
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(''); const [refresh, setRefresh] = useState(0)
  const [requestKey] = useState(() => crypto.randomUUID())
  const [dirty, setDirty] = useState(false)
  const [signingPhase, setSigningPhase] = useState<SigningPhase>('checking')
  function markPending(value: boolean) { setDirty(value) }
  useEffect(() => { onDirtyChange?.(dirty || busy) }, [dirty, busy, onDirtyChange])
  useEffect(() => {
    let active = true
    api<SigningState>(path).then(async value => {
      if (['APPROVED', 'VALIDATED'].includes(value.documentState) && value.signed.length) {
        const rounds = await api<{ id: string; status: string }[]>('/work-plans/' + targetDocId + '/reviews')
        const approved = rounds.find(round => round.status === value.documentState)
        if (approved) {
          const review = await api<{ review: { artifact_id: string } }>('/reviews/' + approved.id)
          if (review.review.artifact_id === artifactId) value = { ...value, signed: value.signed.map(signature => ({ ...signature, approvedReviewId: approved.id })) }
        }
      }
      if (active) setState(value)
    }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [path, targetDocId, artifactId, refresh])
  useEffect(() => { onBusyChange?.(busy); return () => onBusyChange?.(false) }, [busy, onBusyChange])
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])
  async function sign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!state?.signingEnabled || busy || disabled) return
    const context = operationContext.current
    const form = event.currentTarget; const certificate = form.elements.namedItem('certificate') as HTMLInputElement
    const credential = form.elements.namedItem('certificatePassword') as HTMLInputElement
    const file = certificate.files?.[0]; const password = credential.value; form.reset()
    if (!file) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (!(await confirmAndSign(path + '?' + new URLSearchParams({ rowVersion: String(state.preparation.rowVersion), inputHash: state.preparation.pdfHash, requestKey }), file, password, () => context.active, setSigningPhase))) return
      setNotice('Firma aplicada. Vigencia e integridad comprobadas.')
      onSigned?.()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo firmar el documento.') }
    finally { form.reset(); setBusy(false); setRefresh(value => value + 1) }
  }
  async function downloadApproved() {
    if (busy || !state || !['APPROVED', 'VALIDATED'].includes(state.documentState)) return
    setBusy(true); setError('')
    try {
      const rounds = await api<{ id: string; status: string }[]>('/work-plans/' + targetDocId + '/reviews')
      const approved = rounds.find(round => round.status === state.documentState)
      if (!approved) throw new Error('No hay un PDF final disponible para este documento.')
      await download('/reviews/' + approved.id + '/content', state.documentState === 'VALIDATED' ? 'documento-validado.pdf' : 'documento-aprobado.pdf')
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo descargar el documento.') }
    finally { setBusy(false) }
  }
  async function manage(action: 'cancel' | 'reminder') {
    if (busy || !state) return
    const next = state.pendingAuthors[0]?.name ?? ''
    if (action === 'cancel' && !(await confirmAction('Se anularán todas las firmas de elaboración de esta versión y la secuencia comenzará de nuevo. Se avisará a quienes ya firmaron. ¿Reabrir la edición?'))) return
    setBusy(true); setError(''); setNotice('')
    try {
      await api(path + '/' + action, 'POST', action === 'cancel' ? { rowVersion: state.preparation.rowVersion } : undefined)
      const message = action === 'cancel' ? 'Firmas anuladas. El documento vuelve a estar en edición; genere una nueva previsualización para firmar.' : 'Aviso reenviado a ' + next + '.'
      // The parent reloads after a cancellation and may remount this panel, so it owns that confirmation.
      if (action === 'cancel' && onCancelled) onCancelled(message); else setNotice(message)
      if (action === 'cancel') onSigned?.()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar la acción.') }
    finally { setBusy(false); setRefresh(value => value + 1) }
  }
  const signed = state?.signed[0]
  const collectingSignatures = state?.documentState === 'DRAFT' && state.pendingAuthors.length > 0
  useEffect(() => { if (state) onPreviewChange?.(signed ?? null, state.actorSigned) }, [state, signed, onPreviewChange])
  return <section className="card" aria-label="Firma del elaborador">
    <div className="section-heading">
      <span className="section-icon"><Icon name="lock" /></span>
      <div>
        <span className="section-kicker">FIRMA DEL DOCUMENTO</span>
        <h2>{state?.actorSigned || state && !collectingSignatures ? 'Firmas del documento' : 'Firmar PDF'}</h2>
      </div>
      <button type="button" className="secondary icon-button signing-refresh" disabled={busy || dirty} title="Actualizar estado de firma" aria-label="Actualizar estado de firma" onClick={() => { setError(''); setRefresh(value => value + 1) }}><Icon name="refresh" size={16} /></button>
    </div>
    <p>{state?.actorSigned && state.pendingAuthors.length === 0 ? 'Su firma está registrada. Puede consultar el documento y el estado de revisión.' : state?.automaticSubmission ? 'Cada elaborador firma el mismo artefacto. Al completarse la última firma se activa automáticamente la revisión.' : 'La firma se aplica al artefacto conservado. Este documento anterior necesita reconciliación con una comisión para iniciar el flujo.'}</p>
    {error && <Toast message={error} />}{notice && <Toast tone="success" message={notice} />}
    {!state ? (error ? <button type="button" className="secondary" disabled={busy || disabled} onClick={() => { setError(''); setRefresh(value => value + 1) }}>Reintentar requisitos de firma</button> : <p role="status">Consultando requisitos de firma…</p>) : <>
      {signed && state.pendingAuthors.length > 0 && <p className="field-help">Recopilando firmas de elaboradores. El contenido está bloqueado; la revisión empezará al completar todas las firmas.</p>}
      {collectingSignatures && signed && <div className="author-signature-status">
        <span className="section-kicker">ESTADO DE FIRMAS DE ELABORACIÓN</span>
        <ol aria-label="Estado de firmas de elaboración">
          {[...state.signed].reverse().map(signature => <li key={signature.id}><span className="status-badge status-approved">Firmó</span>{signature.actorName ?? signature.signerName}<small>{new Date(signature.signedAt).toLocaleString('es-EC')}</small></li>)}
          {state.pendingAuthors.map((person, index) => <li key={person.id}><span className={'status-badge ' + (index === 0 ? 'status-in_review' : 'status-draft')}>{index === 0 ? 'En turno' : 'En espera'}</span>{person.name}</li>)}
        </ol>
        {state.actorResponsible && <div className="review-actions">
          {state.actorSigned && <button type="button" className="secondary" disabled={busy || disabled} onClick={() => void manage('reminder')}><Icon name="refresh" size={16} />Reenviar aviso a {state.pendingAuthors[0].name}</button>}
          <button type="button" className="danger" disabled={busy || disabled} onClick={() => void manage('cancel')}><Icon name="edit" size={16} />Reabrir edición y anular firmas</button>
        </div>}
        {state.actorResponsible && <p className="field-help">Si necesita corregir el contenido, reabra la edición: las firmas de esta versión se anulan, quedan en el historial y todos vuelven a firmar en el mismo orden.</p>}
      </div>}
      {state.pendingAuthors.length > 0 && !(collectingSignatures && signed) && <p role="status">Pendientes de firma: {state.pendingAuthors.map(person => person.name).join(' → ')}.</p>}
      {collectingSignatures && !state.actorSigned && <SignatureChecklist documentType={documentType} onResolveRequirement={onResolveRequirement} signing blockers={state.signingBlockers} onResolve={onResolveSection} disabled={busy || dirty} />}
      {collectingSignatures && !state.actorSigned && disabled && !busy && disabledHint && <p className="field-help signing-disabled-hint" role="status">{disabledHint}</p>}
      {collectingSignatures && !state.actorSigned && confirmation}
      {collectingSignatures && !state.actorSigned && <ActionForm icon="lock" label="Preparar firma" dirty={dirty} onCancel={() => markPending(false)} disabled={busy || disabled || !state.signingEnabled}><form onChangeCapture={() => markPending(true)} onResetCapture={() => markPending(false)} onSubmit={event => void sign(event)}><fieldset disabled={busy || disabled || !state.signingEnabled}>
        <label>Certificado personal (.p12/.pfx)<FileInput name="certificate" accept=".p12,.pfx" required /></label>
        <label>Contraseña del certificado<input type="password" name="certificatePassword" autoComplete="off" required maxLength={128} /></label>
        <button>{busy ? signingPhase === 'checking' ? 'Comprobando certificado…' : signingPhase === 'confirming' ? 'Esperando confirmación…' : 'Firmando…' : 'Firmar'}</button>
      </fieldset></form></ActionForm>}
      {signed && <>
        <div className="signing-success-banner">
          <Icon name="check" size={24} />
          <div>
            <strong>Documento firmado digitalmente</strong>
            <span>Integridad y vigencia comprobadas.</span>
          </div>
        </div>
        <h3>Firmas de elaboración registradas</h3><ol className="scope-timeline">{[...state.signed].reverse().map(signature => <li key={signature.id}><strong>{signature.signerName}</strong> · {new Date(signature.signedAt).toLocaleString('es-EC')}</li>)}</ol>
        {signed.actorName && <p className="field-help">Acción registrada por: {signed.actorName}.</p>}
        <p>Firmado por {signed.signerName} · {new Date(signed.signedAt).toLocaleString('es-EC')}.</p>
        {['APPROVED', 'VALIDATED'].includes(state.documentState) && <button type="button" className="secondary" disabled={busy} onClick={() => void downloadApproved()}>{state.documentState === 'VALIDATED' ? 'Descargar PDF validado' : 'Descargar PDF aprobado'}</button>}
        {state.automaticSubmission && <p>Estado documental: {state.documentState === 'IN_REVIEW' ? 'En revisión' : state.documentState === 'VALIDATED' ? 'Validado internamente' : state.documentState === 'APPROVED' ? 'Aprobado' : state.pendingAuthors.length ? 'Pendiente de otras firmas' : 'Borrador'}. Consulte las etapas y observaciones desde el documento.</p>}

      </>}
    </>}
    {onFinish && (state?.actorSigned || state?.documentState === 'APPROVED') && <div className="signing-finish"><button type="button" disabled={busy || dirty} onClick={onFinish}>Finalizar y volver a Documentos<Icon name="arrow" size={17} /></button></div>}
  </section>
}
