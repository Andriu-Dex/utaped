import { useEffect, useId, useRef, useState } from 'react'
import { api, ApiError } from '../shared/api'
import { Icon } from '../shared/Icon'
import { Toast } from '../shared/Toast'
import { DocumentPageNavigator } from '../shared/DocumentPageNavigator'
import { navigatePdfWithArrow } from '../shared/pdf-keyboard'
import { containDialogFocus } from '../shared/dialog-focus'
import type { SignedArtifact } from './AuthorSigning'
import type { WorkPlan } from './types'
import type { PlanStep } from './PlanStepNavigation'
import './plan-preview.css'

export interface PreviewArtifact {
  id: string; pageCount: number; current: boolean
  pages: { number: number; width: number; height: number; kind: string }[]
  signatureSlots: { label: string; pageNumber: number }[]
}
export interface PreparedPreview { artifact: PreviewArtifact | null; signed?: SignedArtifact | null; busy: boolean; error: string }
import { draftViewCache, type DraftView, type PreviewFocus as Focus } from './draft-preview-cache'
const sectionLabels: Record<Focus, string> = { COVER: 'Portada', JUSTIFICATION: 'Justificación', OBJECTIVE: 'Objetivo', MATRIX: 'Matriz de actividades', ANNEXES: 'Anexos', SIGNATURES: 'Firmas' }

export function PlanPreview({ plan, draft, step, focus, dirty, textDirty, prepared, event = false }: {
  event?: boolean; plan: WorkPlan; draft: Pick<WorkPlan, 'title' | 'institutionalUnit' | 'career' | 'justification' | 'objective'>
  step: PlanStep; focus: 'JUSTIFICATION' | 'OBJECTIVE'; dirty: boolean; textDirty: boolean; prepared: PreparedPreview | null
}) {
  const [result, setResult] = useState<{ value: DraftView; fingerprint: string } | null>(() => {
    const cached = draftViewCache.get(plan.id)
    return cached ? { value: cached, fingerprint: '' } : null
  })
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [retained, setRetained] = useState<PreviewArtifact | null>(null)
  // Draft pages are rendered on demand from the server-side preview cache; each image remembers the draft it came from.
  const [draftImages, setDraftImages] = useState<Record<number, { src: string; key: string; failed?: boolean }>>({})
  const [failedImages, setFailedImages] = useState<string[]>([]), [imageRetry, setImageRetry] = useState(0)
  const [current, setCurrent] = useState(0)
  const [scrollRequest, setScrollRequest] = useState({ page: 0, id: 0 })
  const pending = useRef<Promise<void> | null>(null)
  const loadedPlanId = useRef<string | null>(null)
  const scrolledSection = useRef('')
  const pageFetch = useRef('')
  const busyRetries = useRef(0)
  const pageElements = useRef<(HTMLElement | null)[]>([])
  const observerPausedUntil = useRef(0)
  const handledScroll = useRef(0)
  const [expanded, setExpanded] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null), origin = useRef<HTMLElement | null>(null)
  const helpId = useId(), titleId = useId()
  const finalStep = step === 'preparation' || step === 'signing'
  const editing = plan.editable && plan.documentState === 'DRAFT' && !finalStep
  const section: Focus = step === 'general' ? 'COVER' : step === 'content' ? focus : step === 'matrix' ? 'MATRIX' : step === 'attachments' ? 'ANNEXES' : step === 'preparation' ? 'SIGNATURES' : 'COVER'
  const fingerprint = JSON.stringify([plan.id, plan.rowVersion, draft])
  function requestScroll(page: number) { setCurrent(page); setScrollRequest(value => ({ page, id: value.id + 1 })) }
  const [previous, setPrevious] = useState({ fingerprint, section, step, planId: plan.id })
  if (previous.planId !== plan.id) {
    const cached = draftViewCache.get(plan.id)
    setResult(cached ? { value: cached, fingerprint: '' } : null)
    setDraftImages({})
    setPrevious({ fingerprint, section, step, planId: plan.id })
    requestScroll(0)
  } else if (previous.fingerprint !== fingerprint || previous.section !== section || previous.step !== step) {
    setPrevious({ fingerprint, section, step, planId: plan.id })
    if (previous.step !== step && !editing) requestScroll(step === 'preparation' ? Math.max(0, (prepared?.artifact?.signatureSlots[0]?.pageNumber ?? 1) - 1) : 0)
  }
  useEffect(() => {
    if (!editing) return
    let active = true
    const isFirstLoadForPlan = loadedPlanId.current !== plan.id && !draftViewCache.has(plan.id)
    const isImmediate = !textDirty || isFirstLoadForPlan
    const delay = isImmediate ? 0 : 900
    const timer = window.setTimeout(() => {
      const earlier = pending.current
      pending.current = (async () => {
        if (earlier) await earlier
        if (!active) return
        setBusy(true); setError('')
        try {
          const value = await api<DraftView>('/work-plans/' + plan.id + '/artifacts/draft-preview', 'POST', {
            ...draft, rowVersion: plan.rowVersion, section, pageIndex: -1,
          })
          if (active) {
            loadedPlanId.current = plan.id
            busyRetries.current = 0
            draftViewCache.set(plan.id, value)
            if (draftViewCache.size > 8) {
              const oldest = draftViewCache.keys().next().value
              if (oldest) draftViewCache.delete(oldest)
            }
            setResult({ value, fingerprint })
            setDraftImages(images => ({ ...images, [value.pageIndex]: { src: 'data:image/png;base64,' + value.image, key: fingerprint } }))
            // Only a change of step or focus moves the reader; edits within the same section keep the scroll position.
            if (scrolledSection.current !== plan.id + section) { scrolledSection.current = plan.id + section; requestScroll(value.pageIndex) }
          }
        } catch (e) {
          if (!active) return
          // Another generation holds the server for a few seconds; that is a normal wait, so retry quietly and only report once retries run out.
          if (e instanceof ApiError && e.status === 503 && busyRetries.current < 3) { busyRetries.current++; window.setTimeout(() => setRetry(value => value + 1), 2500); return }
          setError(e instanceof Error ? e.message : 'No se pudo actualizar la vista.')
        }
        finally { if (active) setBusy(false) }
      })()
    }, delay)
    return () => { active = false; window.clearTimeout(timer) }
  }, [editing, plan.id, plan.rowVersion, draft, fingerprint, section, retry, textDirty])
  useEffect(() => {
    if (editing || finalStep) return
    let active = true
    api<PreviewArtifact[]>('/work-plans/' + plan.id + '/artifacts').then(items => {
      if (active) { setRetained(items.find(item => item.current) ?? items[0] ?? null); setError('') }
    }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [plan.id, plan.rowVersion, editing, finalStep, retry])
  const artifact = finalStep ? prepared?.artifact : retained
  const signed = finalStep ? prepared?.signed : null
  const viewId = signed?.id ?? artifact?.id
  const [previousArtifact, setPreviousArtifact] = useState<string | undefined>(undefined)
  if (previousArtifact !== viewId) {
    setPreviousArtifact(viewId)
    requestScroll(signed?.signaturePageIndex ?? (step === 'preparation' ? Math.max(0, (artifact?.signatureSlots[0]?.pageNumber ?? 1) - 1) : 0))
  }
  const pages = editing ? result?.value.pages : artifact?.pages
  const pageCount = pages?.length ?? 0
  const page = Math.min(current, Math.max(0, pageCount - 1))
  function sourceFor(index: number) {
    if (editing) return draftImages[index]?.src ?? ''
    const suffix = '/pages/' + index + '?attempt=' + imageRetry
    if (signed?.approvedReviewId) return '/api/reviews/' + signed.approvedReviewId + suffix
    if (signed) return '/api/work-plans/' + plan.id + '/signed-artifacts/' + signed.id + suffix
    return artifact ? '/api/work-plans/' + plan.id + '/artifacts/' + artifact.id + suffix : ''
  }
  function altFor(index: number) {
    return 'Página ' + (index + 1) + (editing ? ' del borrador A4 del ' + (plan.documentType === 'T1' ? 'Plan' : 'Informe') : signed ? ' del PDF firmado' : ' del ' + (plan.documentType === 'T1' ? 'Plan T1' : 'Informe ' + plan.documentType))
  }
  const awaitingSection = editing && !!result && result.value.pageIndex !== (result.value.sections[section] ?? result.value.sections.SIGNATURES)
  const stale = editing && (result?.fingerprint !== fingerprint || awaitingSection || busy)
  const loading = editing ? busy || stale : finalStep && (!prepared || prepared.busy)
  const showViewer = pageCount > 0 && (editing ? !!result : !!artifact)
  // Draft pages near the reader are requested one at a time, after the main request, so generation never runs concurrently.
  useEffect(() => {
    if (!editing || !result || result.fingerprint !== fingerprint || busy) return
    const wanted = [page, page + 1, page - 1].find(index => index >= 0 && index < pageCount && draftImages[index]?.key !== fingerprint)
    if (wanted === undefined || pageFetch.current === fingerprint + wanted) return
    pageFetch.current = fingerprint + wanted
    let active = true
    const earlier = pending.current
    pending.current = (async () => {
      if (earlier) await earlier
      if (!active) return
      try {
        const value = await api<DraftView>('/work-plans/' + plan.id + '/artifacts/draft-preview', 'POST', { ...draft, rowVersion: plan.rowVersion, section, pageIndex: wanted })
        if (active) setDraftImages(images => ({ ...images, [wanted]: { src: 'data:image/png;base64,' + value.image, key: fingerprint } }))
      } catch {
        if (active) setDraftImages(images => ({ ...images, [wanted]: { src: images[wanted]?.src ?? '', key: fingerprint, failed: true } }))
      } finally { pageFetch.current = '' }
    })()
    return () => { active = false; pageFetch.current = '' }
  }, [editing, result, fingerprint, busy, page, pageCount, draftImages, plan.id, plan.rowVersion, draft, section])
  useEffect(() => {
    const element = pageElements.current[scrollRequest.page]
    if (!element || scrollRequest.id === handledScroll.current) return
    handledScroll.current = scrollRequest.id
    // ponytail: brief pause so the observer does not override an explicit jump; switch to scrollend when Safari supports it.
    observerPausedUntil.current = Date.now() + 400
    // When the sticky preview card is its own scroller, move only the card so the page header stays in view.
    const scroller = element.closest<HTMLElement>('.plan-preview.card')
    if (scroller && scroller.scrollHeight > scroller.clientHeight && getComputedStyle(scroller).overflowY !== 'visible') {
      // Inside the card only the sticky page navigator covers the page; the first page keeps the card header visible.
      const navigator = scroller.querySelector<HTMLElement>('.document-page-navigator')
      const margin = (navigator?.offsetHeight ?? 0) + 12
      const top = scrollRequest.page === 0 ? 0 : element.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - margin
      scroller.scrollTo({ top: Math.max(0, top) })
    } else element.scrollIntoView({ block: 'start' })
  }, [scrollRequest, showViewer, pageCount])
  useEffect(() => {
    if (!showViewer) return
    const visible = new Map<number, number>()
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) visible.set(Number((entry.target as HTMLElement).dataset.page), entry.isIntersecting ? entry.intersectionRect.height : 0)
      if (Date.now() < observerPausedUntil.current) return
      let best = -1, bestHeight = 0
      visible.forEach((height, index) => { if (height > bestHeight || (height === bestHeight && height > 0 && index < best)) { best = index; bestHeight = height } })
      if (best >= 0) setCurrent(best)
    }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] })
    pageElements.current.slice(0, pageCount).forEach(element => { if (element) observer.observe(element) })
    return () => observer.disconnect()
  }, [showViewer, pageCount, viewId, editing])
  const references = editing ? Object.entries(result?.value.sections ?? {}).map(([key, value]) => ({ page: value!, label: sectionLabels[key as Focus] })) : [
    { page: 0, label: 'Portada' }, ...(artifact?.signatureSlots.map(slot => ({ page: slot.pageNumber - 1, label: slot.label })) ?? []),
    ...(artifact?.pages.filter((item, index) => item.kind === 'ANNEX' && artifact.pages[index - 1]?.kind !== 'ANNEX').map(item => ({ page: item.number - 1, label: 'Anexos y evidencias' })) ?? []),
  ]
  function go(next: number) { if (next >= 0 && next < pageCount) requestScroll(next) }
  function retryPage(index: number) {
    if (editing) setDraftImages(images => { const rest = { ...images }; delete rest[index]; return rest })
    else { setFailedImages([]); setImageRetry(value => value + 1) }
  }
  function expand(index = page) {
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setCurrent(index); setExpanded(true); dialog.current?.showModal()
  }
  useEffect(() => {
    const element = dialog.current
    if (!element) return
    const release = containDialogFocus(element)
    const restore = () => { setExpanded(false); origin.current?.focus() }
    element.addEventListener('close', restore)
    return () => { release(); element.removeEventListener('close', restore); element.close() }
  }, [])
  const viewError = finalStep ? '' : error
  const currentSource = sourceFor(page)
  const currentFailed = editing ? !!draftImages[page]?.failed : failedImages.includes(currentSource)
  let status = 'Artefacto conservado'
  if (loading) status = 'Actualizando vista…'
  else if (editing) status = dirty ? textDirty ? 'Vista actualizada · cambios sin guardar' : 'Vista guardada · cambios pendientes' : 'Vista del contenido guardado'
  else if (signed) status = signed.approvedReviewId ? 'Documento aprobado' : 'Documento firmado'
  else if (dirty) status = 'Documento preparado · cambios pendientes'
  else if (artifact?.current) status = 'Documento preparado para revisión y firma'
  return <aside id={'document-preview-' + plan.id} tabIndex={-1} className="plan-preview card" aria-label={plan.documentType === 'T1' ? 'Previsualización simultánea del Plan' : 'Previsualización del Informe'}>
    <header className="plan-preview-header"><h2 className="sr-only">Vista del documento</h2><div className="plan-preview-state" role="status"><span className={'status-badge ' + (loading || dirty ? 'warning' : 'active')}>{status}</span><span className="plan-preview-section-tag">{signed ? 'PDF firmado' : editing ? event ? ({ ...sectionLabels, OBJECTIVE: plan.documentType === 'T2' ? 'Conclusiones' : 'Objetivos', JUSTIFICATION: plan.documentType === 'T2' ? 'Datos del evento' : 'Justificación', MATRIX: 'Desarrollo del evento' })[section] : sectionLabels[section] : 'PDF conservado'} · A4</span></div><div className="plan-preview-actions">
      {editing && <button type="button" className="secondary icon-only" title="Actualizar vista" aria-label="Actualizar vista" disabled={busy} onClick={() => setRetry(value => value + 1)}><Icon name="refresh" size={16} /></button>}
      <button type="button" className="secondary icon-only" title="Ampliar página" aria-label="Ampliar página" disabled={!currentSource || !!loading || currentFailed} onClick={() => expand()}><Icon name="maximize" size={16} /></button>
    </div></header>

    {editing && dirty && !textDirty && <p className="field-help">La vista muestra lo guardado. Guarde los cambios de este paso para actualizarla.</p>}
    {editing && step === 'attachments' && result && !result.value.sections.ANNEXES && <p className="field-help">No hay anexos incorporados. Se muestra la sección de firmas que los seguirá.</p>}
    {viewError && <><Toast message={viewError} onDismiss={() => setError('')} /><p className="field-help">Sus datos permanecen en el formulario. La última vista se conserva mientras reintenta.</p>{!finalStep && <button type="button" className="secondary" disabled={busy} onClick={() => setRetry(value => value + 1)}>Reintentar vista</button>}</>}
    {showViewer && pages ? <div className="plan-preview-viewer document-keyboard-viewer" role="region" aria-label="Previsualización del documento" tabIndex={0} aria-keyshortcuts="ArrowLeft ArrowRight" aria-describedby={helpId} onKeyDown={event => navigatePdfWithArrow(event, page, pageCount, !!loading, go)}>
      <DocumentPageNavigator page={page} pageCount={pageCount} onChange={go} disabled={!!loading} references={references} />
      <span id={helpId} className="sr-only">Las páginas se muestran seguidas. Seleccione el visor y use las teclas de flecha para ir a la página anterior o siguiente.</span>
      <div className={'document-reading-desk plan-preview-pages' + (stale ? ' is-stale' : '')} aria-busy={!!loading}>
        {pages.map((item, index) => {
          const source = sourceFor(index)
          const failed = editing ? !!draftImages[index]?.failed : failedImages.includes(source)
          return <div key={index} className="plan-preview-page" data-page={index} ref={element => { pageElements.current[index] = element }}>
            {failed ? <div className="notice"><p>No se pudo cargar la página {index + 1}.</p><button type="button" className="secondary" onClick={() => retryPage(index)}>Reintentar página</button></div> : null}
            {source ? <button type="button" className="document-page-wrapper plan-preview-paper" onClick={() => expand(index)} title={'Ampliar página ' + (index + 1)} aria-label={'Ampliar página ' + (index + 1)}>
              <img className="document-page" src={source} loading="lazy" width={Math.round(item.width)} height={Math.round(item.height)} alt={altFor(index)} onError={() => setFailedImages(list => list.includes(source) ? list : [...list, source])} />
            </button> : !failed && <div className="plan-preview-page-placeholder" style={{ aspectRatio: item.width + ' / ' + item.height }} role="status">Cargando página {index + 1}…</div>}
          </div>
        })}
      </div>
    </div> : <div className={'plan-preview-empty' + (loading || editing ? ' is-loading' : '')} role="status">
      <div className="preview-empty-icon-wrap">
        <Icon name="document" size={36} />
        {(loading || editing) && <span className="preview-spinner" aria-hidden="true" />}
      </div>
      <strong>{loading || editing ? 'Preparando su documento…' : 'Sin documento preparado'}</strong>
      <p>{finalStep ? 'Revise la preparación y los pendientes de este paso.' : 'Puede continuar trabajando mientras se prepara la vista.'}</p>
    </div>}
    <dialog ref={dialog} className="plan-preview-dialog" aria-labelledby={titleId}>
      <header><h2 id={titleId}>{editing ? 'Borrador A4' : signed ? 'Documento firmado' : 'Documento preparado'} · Página {page + 1} de {pageCount}</h2><button type="button" className="secondary" onClick={() => dialog.current?.close()}>Cerrar vista ampliada</button></header>
      {expanded && <><DocumentPageNavigator page={page} pageCount={pageCount || 1} onChange={go} disabled={!!loading} references={references} />
      <div className="plan-preview-expanded-paper">{currentSource ? <img src={currentSource} alt={'Página ampliada ' + (page + 1)} /> : <p role="status" className="field-help">Cargando página {page + 1}…</p>}</div></>}
    </dialog>
  </aside>
}
