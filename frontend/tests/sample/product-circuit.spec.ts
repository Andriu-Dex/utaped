import { returnToPlan, openPlanFollowUp } from '../plan-navigation'
import { withConfirmation } from '../confirmation'
import { openAction } from '../open-action'
import { test, expect, type Page } from '@playwright/test'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash, X509Certificate, randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve, dirname, basename } from 'node:path'
import { api, login as signIn, acceptanceBaseURL } from './sample-fixtures'
const login = (page: Page, role: string) => signIn(page, 'dev.' + role)

function certificate() {
  const root = resolve(tmpdir()), directory = mkdtempSync(join(root, 'utaped-signing-'))
  if (dirname(resolve(directory)) !== root || !basename(directory).startsWith('utaped-signing-')) throw new Error('Invalid fixture directory')
  const key = join(directory,'key.pem'), publicFile = join(directory,'public.pem'), container = join(directory,'certificate.p12'), config = join(directory,'openssl.cnf'), password = 'E2e-only-signing-password'
  try {
    writeFileSync(config,'[req]\ndistinguished_name=dn\n[dn]\n')
    execFileSync('openssl',['req','-config',config,'-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',publicFile,'-days','1','-subj','/CN=E2E personal signing','-addext','basicConstraints=critical,CA:FALSE','-addext','keyUsage=critical,digitalSignature'],{stdio:'ignore'})
    execFileSync('openssl',['pkcs12','-export','-inkey',key,'-in',publicFile,'-out',container,'-passout','pass:' + password],{stdio:'ignore'})
    return { buffer: readFileSync(container), fingerprint: new X509Certificate(readFileSync(publicFile)).fingerprint256.replaceAll(':','').toLowerCase(), password }
  } finally { rmSync(directory,{recursive:true,force:true}) }
}
function pdf() {
  const stream='BT /F1 12 Tf 60 760 Td (Evidence PDF) Tj ET', objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`]
  let text='%PDF-1.4\n'; const offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(text));text+=`${i+1} 0 obj\n${o}\nendobj\n`});const start=Buffer.byteLength(text);text+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;return Buffer.from(text)
}
const date = (days: number) => new Date(Date.now()+days*86400000).toISOString().slice(0,10)
async function generatePreview(page: Page, doc: string) {
  await expect(page.getByRole('heading', { name: /^(Preparación y previsualización|Revisar y firmar)/ })).toBeVisible()
  if (await page.getByRole('heading', { name: 'Revisar y firmar', exact: true }).count()) {
    await expect.poll(async () => {
      const retry = page.getByRole('button', { name: 'Reintentar previsualización', exact: true })
      if (await retry.isVisible()) {
        await expect(page.getByText(/Hay otra generación en curso/)).toBeVisible()
        await retry.click()
      }
      return (await api(page, '/work-plans/' + doc + '/artifacts')).some((a: { current: boolean }) => a.current)
    }, { timeout: 90000, intervals: [1000] }).toBeTruthy()
    return
  }

  // A just-unmounted live preview may still hold the server generation permit.
  // Retry only its explicit busy response; all other errors remain test failures.
  await expect.poll(async () => {
    const response = page.waitForResponse(response => response.url().endsWith('/api/work-plans/' + doc + '/artifacts') && response.request().method() === 'POST')
    await page.getByRole('button', { name: 'Generar previsualización', exact: true }).click()
    const result = await response
    if (result.status() === 503) {
      expect((await result.json()).message).toContain('Hay otra generación en curso')
      return false
    }
    expect(result.ok()).toBeTruthy()
    return true
  }, { timeout: 30000, intervals: [1000] }).toBeTruthy()
}
async function signAuthor(page: Page, cert: ReturnType<typeof certificate>, documentId: string) {
  await page.getByRole('button', { name: /5\s*Revisar y firmar/ }).click()
  await page.getByRole('checkbox', { name: /He revisado el documento completo/ }).check()
  const signing=page.getByRole('region',{name:'Firma del elaborador'});await openAction(signing, 'Preparar firma');await expect(signing.getByRole('button',{name:'Firmar',exact:true})).toBeEnabled({timeout:90000})
  const artifact = (await api(page, '/work-plans/' + documentId + '/artifacts')).find((item: { current: boolean }) => item.current)
  const signingPath = '/work-plans/' + documentId + '/artifacts/' + artifact.id + '/signing'
  const before = (await api(page, signingPath)).signed.length
  await signing.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({name:'personal.p12',mimeType:'application/x-pkcs12',buffer:cert.buffer})
  await signing.getByLabel('Contraseña del certificado').fill(cert.password)
  await signing.getByRole('button',{name:'Firmar',exact:true}).click()
  const certificateDialog = page.getByRole('dialog', { name: 'Confirmar acción', exact: true })
  await expect(certificateDialog.getByText(/Titular del certificado: E2E personal signing/)).toBeVisible()
  await expect(signing.getByRole('button', { name: 'Esperando confirmación…', exact: true })).toBeDisabled()
  // Moving an open native dialog preserves `open` but loses the top layer.
  // Recover without resolving the decision or sending a signature request.
  await certificateDialog.evaluate(element => {
    element.remove()
    document.body.append(element)
  })
  await expect.poll(() => certificateDialog.evaluate(element => element.matches(':modal'))).toBe(true)
  await expect(certificateDialog).toBeInViewport()
  await expect(certificateDialog.getByRole('button', { name: 'Cancelar', exact: true })).toBeFocused()
  await certificateDialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect((await api(page, signingPath)).signed).toHaveLength(before)
  await expect(signing.getByLabel('Contraseña del certificado')).toHaveValue('')
  await signing.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({name:'personal.p12',mimeType:'application/x-pkcs12',buffer:cert.buffer})
  await signing.getByLabel('Contraseña del certificado').fill(cert.password)
  await withConfirmation(page,true,()=>signing.getByRole('button',{name:'Firmar',exact:true}).click())
  await expect(signing.getByText(/Firmado por/)).toBeVisible({timeout:30000})
  const latestSigned = (await api(page, signingPath)).signed[0]
  await expect(signing.locator('img')).toHaveCount(0)
  const signedImage = page.getByAltText('Página ' + (latestSigned.signaturePageIndex + 1) + ' del PDF firmado', { exact: true })
  if (await page.locator('.plan-wizard-header').count()) {
    await expect(signedImage).toHaveAttribute('src', new RegExp('/signed-artifacts/' + latestSigned.id + '/pages/' + latestSigned.signaturePageIndex))
    const preview = page.getByRole('complementary', { name: 'Previsualización simultánea del Plan' })
    // Continuous view: every page shown must come from the signed PDF, never from the unsigned artifact.
    const signedSource = '/signed-artifacts/' + latestSigned.id + '/pages/'
    await expect.poll(() => preview.locator('img').evaluateAll((images, source) => images.length > 0 && images.every(image => image.getAttribute('src')?.includes(source)), signedSource)).toBe(true)
    await preview.getByRole('button', { name: 'Ampliar página', exact: true }).click()
    const enlarged = page.getByRole('dialog', { name: /Documento firmado/ })
    await expect(enlarged.locator('img')).toHaveAttribute('src', new RegExp('/signed-artifacts/' + latestSigned.id + '/pages/'))
    await enlarged.getByRole('button', { name: 'Cerrar vista ampliada' }).click()
    await page.reload()
    await expect(page.getByAltText('Página ' + (latestSigned.signaturePageIndex + 1) + ' del PDF firmado', { exact: true })).toHaveAttribute('src', new RegExp('/signed-artifacts/' + latestSigned.id + '/pages/'))
    await expect(page.getByRole('region', { name: 'Firma del elaborador' }).locator('img')).toHaveCount(0)
  }
  await expect(signing.getByLabel('Contraseña del certificado')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Ver documento firmado', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Descargar PDF aprobado', exact: true })).toHaveCount(0)
  expect((await page.request.get('/api/work-plans/' + documentId + '/signed-artifacts/' + latestSigned.id + '/content')).status()).toBe(403)
  if (await page.locator('.plan-wizard-header').count()) {
    await expect(page.locator('.plan-wizard-header .status-badge')).toHaveText('En revisión')
    const currentPlan = await api(page, '/work-plans/' + documentId)
    await page.getByRole('button', { name: 'Finalizar y volver a Documentos', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Mis documentos', exact: true })).toBeVisible()
    expect((await api(page, '/work-plans/' + documentId)).documentState).toBe('IN_REVIEW')
    await page.getByRole('button', { name: 'Ver ' + currentPlan.title, exact: false }).click()
  } else await returnToPlan(page)
}
async function openReview(page: Page, title: string, fromDocuments = false) {
  if (fromDocuments) {
    await page.getByRole('button', { name: 'Documentos', exact: true }).click()
    await page.getByLabel('Buscar por título').fill(title)
    await page.getByRole('button', { name: 'Ver ' + title, exact: false }).click()
    await expect(page.getByAltText('Página 1 del documento firmado')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Pasos del Plan', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Guardar borrador', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Preparar firma de revisión', exact: true })).toBeVisible()
    await page.screenshot({ path: 'test-results/reviewer-document-consultation-desktop.png', fullPage: true })
    await page.getByRole('button', { name: 'Modo oscuro', exact: true }).click()
    await page.setViewportSize({ width: 820, height: 1180 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    await page.screenshot({ path: 'test-results/reviewer-document-consultation-tablet-dark.png', fullPage: true })
    await page.getByRole('button', { name: 'Modo claro', exact: true }).click()
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.getByRole('button', { name: 'Volver a Documentos', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Mis documentos', exact: true })).toBeVisible()
  }
  await page.getByRole('button',{name:'Revisión documental',exact:true}).click();await page.getByLabel('Buscar documento, comisión o período').fill(title);await page.getByRole('group',{name:'Estado de la tarea'}).getByRole('button',{name:/^Pendientes/}).click();await page.getByRole('row').filter({has:page.getByRole('cell',{name:/^Por (revisar|validar|aprobar)$/,exact:true})}).filter({has:page.getByRole('button',{name:'Revisar '+title,exact:false})}).getByRole('button',{name:'Revisar '+title,exact:false}).click();await expect.poll(()=>page.getByAltText('Página 1 del documento firmado').evaluate((i:HTMLImageElement)=>i.complete&&i.naturalWidth>0)).toBeTruthy()
}
async function signParticipant(page: Page, material: ReturnType<typeof certificate>) {
  await page.getByRole('button', { name: /^Preparar firma de / }).click()
  await page.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({ name: 'participant.pfx', mimeType: 'application/x-pkcs12', buffer: material.buffer })
  await page.getByLabel('Contraseña del certificado').fill(material.password)
  await withConfirmation(page, true, () => page.getByRole('button', { name: /^Firmar y finalizar (revisión|aprobación|validación)$/, exact: true }).click())
  await expect(page.getByText('Firma aplicada y etapa completada.', { exact: true })).toBeVisible()
}
async function checkWriting(page: Page, label: string, doc: string, field: string) {
  // Availability is controlled in this scenario even when a private local provider is enabled.
  await page.route('**/api/writing/configuration',route=>route.fulfill({json:{available:false,provider:'GROQ',maxInputCharacters:8000}}))
  if(field==='JUSTIFICATION') { await page.getByRole('button',{name:/1\s*Información general/}).click();await page.getByRole('button',{name:/2\s*Contenido/}).click() }
  else { await page.getByRole('button',{name:/1\s*Información general/}).click();await page.getByRole('button',{name:/2\s*Antecedentes/}).click() }
  const panel=page.getByRole('region',{name:'Asistencia para '+label,exact:true}), original=await page.getByRole('textbox',{name:label,exact:true,includeHidden:true}).inputValue()
  await panel.getByRole('button',{name:'Mejorar redacción',exact:true}).click();const modal=page.getByRole('dialog',{name:'Estudio de redacción asistida para '+label,exact:true});await expect(modal.getByText('La asistencia aún no está habilitada.',{exact:false})).toBeVisible()
  await modal.getByRole('button',{name:'Cerrar',exact:true}).click()
  // Only the browser provider response is replaced. PostgreSQL permissions and save/sign/review remain real.
  await page.route('**/api/writing/configuration',route=>route.fulfill({json:{available:true,provider:'GROQ',maxInputCharacters:8000}}))
  let calls=0
  await page.route('**/api/work-plans/'+doc+'/writing',async route=>{
    const input=route.request().postDataJSON();expect(input.field).toBe(field);expect(input.consent).toBe(true);calls++
    await route.fulfill(calls===1?{status:503,json:{message:'Proveedor temporalmente no disponible.'}}:{json:{text:input.text+' Redacción revisada.',field,rowVersion:input.rowVersion}})
  })
  // Re-enter the step to load the new availability fixture without altering the document.
  if(field==='JUSTIFICATION') { await page.getByRole('button',{name:/1\s*Información general/}).click();await page.getByRole('button',{name:/2\s*Contenido/}).click() }
  else { await page.getByRole('button',{name:/1\s*Información general/}).click();await page.getByRole('button',{name:/2\s*Antecedentes/}).click() }
  await panel.getByRole('button',{name:'Mejorar redacción',exact:true}).click();await expect(modal.getByRole('button',{name:'Obtener sugerencia',exact:true})).toBeDisabled()
  await modal.getByLabel('Autorizo el envío de este texto para obtener una sugerencia.').check();await modal.getByRole('button',{name:'Obtener sugerencia',exact:true}).click();await expect(page.getByText('Proveedor temporalmente no disponible.',{exact:true})).toBeVisible();expect(await page.getByRole('textbox',{name:label,exact:true,includeHidden:true}).inputValue()).toBe(original)
  await modal.getByRole('button',{name:'Obtener sugerencia',exact:true}).click();await expect(modal.getByRole('heading',{name:'Propuesta de redacción',exact:true})).toBeVisible();await modal.getByRole('textbox',{name:'Texto de la propuesta de redacción editable',exact:true}).fill(original+' Ajuste local.');await withConfirmation(page,false,async()=>{await modal.getByRole('button',{name:'Solicitar otra sugerencia',exact:true}).click()});await expect(modal.getByRole('textbox',{name:'Texto de la propuesta de redacción editable',exact:true})).toHaveValue(original+' Ajuste local.');await withConfirmation(page,false,async()=>{await modal.getByRole('button',{name:'Cerrar',exact:true}).click()});await expect(modal.getByRole('textbox',{name:'Texto de la propuesta de redacción editable',exact:true})).toHaveValue(original+' Ajuste local.');await withConfirmation(page,true,async()=>{await modal.getByRole('button',{name:'Cerrar',exact:true}).click()});expect(await page.getByRole('textbox',{name:label,exact:true,includeHidden:true}).inputValue()).toBe(original)
  await page.getByRole('textbox',{name:label,exact:true}).fill(original);await panel.getByRole('button',{name:'Mejorar redacción',exact:true}).click();await modal.getByRole('button',{name:'Obtener sugerencia',exact:true}).click();await expect(modal.getByRole('heading',{name:'Propuesta de redacción',exact:true})).toBeVisible();await page.screenshot({path:'test-results/writing-'+field+'-desktop.png',fullPage:true})
  await page.getByRole('button',{name:'Modo oscuro',exact:true}).click();await page.setViewportSize({width:820,height:1180});await expect.poll(()=>page.locator('.theme-toggle').evaluate(e=>getComputedStyle(e).backgroundColor)).toMatch(/^rgb\((23, 43, 62|29, 58, 83)\)$/);await page.screenshot({path:'test-results/writing-'+field+'-tablet-dark.png',fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.getByRole('button',{name:'Modo claro',exact:true}).click();await page.setViewportSize({width:1440,height:1000})
  await modal.getByRole('button',{name:'Aplicar al borrador',exact:true}).click();expect(await page.getByRole('textbox',{name:label,exact:true,includeHidden:true}).inputValue()).toBe(original+' Redacción revisada.');await expect.poll(async () => { const value = await api(page, (field === 'JUSTIFICATION' || field === 'OBJECTIVE' ? '/work-plans/' : '/reports/') + doc); return field === 'JUSTIFICATION' ? value.justification : field === 'OBJECTIVE' ? value.objective : value.data.background }).toBe(original+' Redacción revisada.')
  await page.unroute('**/api/writing/configuration');await page.unroute('**/api/work-plans/'+doc+'/writing')
}

test('independent scoped T1, return, sequential signatures, evidence, T2 and formal version', async ({browser})=>{
  test.setTimeout(540000)
  const contexts=await Promise.all(Array.from({length:5},()=>browser.newContext({baseURL:acceptanceBaseURL,viewport:{width:1440,height:1000}})))
  const [admin,author,reviewer,approver,member]=await Promise.all(contexts.map(c=>c.newPage()));const roles=['admin','principal','reviewer','approver','member'];const identities=[]
  for(let i=0;i<roles.length;i++) identities.push(await login([admin,author,reviewer,approver,member][i],roles[i]))
  const authorCert=certificate(),reviewerCert=certificate(),approverCert=certificate(),suffix=Date.now().toString(),title='Plan integral '+suffix,externalLabel='Repositorio externo '+suffix
  try {
    await api(admin,'/admin/planning/catalogs','POST',{kind:'MEANS',label:externalLabel,active:true,evidenceKind:'URL'});
    expect(await api(admin, '/admin/users/' + identities[1].id + '/signing-certificates')).toHaveLength(0)
    const group=await api(admin,'/admin/groups','POST',{name:'Comisión E2E '+suffix,groupType:'COMMISSION'}), period=await api(admin,'/admin/periods','POST',{name:'Período E2E '+suffix,startsOn:date(-3),endsOn:date(90),preparationStartsOn:date(-3),preparationEndsOn:date(30),reviewStartsOn:date(-3),reviewEndsOn:date(90)})
    const scope=await api(admin,'/admin/organization/scopes','POST',{groupId:group.id,periodId:period.id,careerId:null})
    for(const index of [1,4]) await api(admin,'/admin/organization/scopes/'+scope.id+'/members','PUT',{userId:identities[index].id,membershipRole:'MEMBER',positionLabel:'',active:true,rowVersion:0})
    await api(admin,'/admin/organization/scopes/'+scope.id+'/principal','PUT',{userId:identities[1].id,rowVersion:0})
    for(const type of ['T1','T2','T3']) {
      const path='/admin/groups/'+group.id+'/workflows/'+type
      const saved=await api(admin,path,'PUT',{rowVersion:0,definition:{name:'Circuito E2E '+type,stages:[{id:randomUUID(),label:'Revisión técnica',action:'REVIEW',recipientKind:'PERSON',assigneeIds:[identities[2].id],groupRole:null,recipientLabel:'',requiresSignature:true},{id:randomUUID(),label:'Aprobación final',action:'APPROVE',recipientKind:'PERSON',assigneeIds:[identities[3].id],groupRole:null,recipientLabel:'',requiresSignature:true}]}})
      await api(admin,path+'/revisions','POST',{rowVersion:saved.rowVersion})
    }
    await admin.reload();await admin.getByRole('button',{name:'Períodos académicos',exact:true}).click()
    await admin.getByLabel('Período a administrar').selectOption(period.id)
    await admin.getByLabel('Comisión del flujo del período').selectOption(scope.id)
    await openAction(admin, 'Configurar flujos de la comisión');for(const type of ['T1','T2']) { const state=await api(admin,'/admin/groups/'+group.id+'/workflows/'+type);await admin.getByLabel('Revisión asignada al '+type,{exact:true}).selectOption(state.current.id) }
    await admin.getByRole('button',{name:'Guardar asignaciones',exact:true}).click();await expect(admin.getByText('Asignaciones de la comisión guardadas.',{exact:true})).toBeVisible()
    await expect(admin.getByRole('button',{name:'Activar flujos del período',exact:true})).toBeEnabled();await withConfirmation(admin, true, async () => { await admin.getByRole('button',{name:'Activar flujos del período',exact:true}).click(); });await expect(admin.getByText('Flujos activados y bloqueados para el período.',{exact:true})).toBeVisible()
    await expect(admin.getByLabel('Revisión asignada al T1',{exact:true})).toBeDisabled()
    await admin.evaluate(()=>window.scrollTo(0,0));await admin.screenshot({path:'test-results/period-workflows-desktop.png',fullPage:true})
    await admin.getByRole('button',{name:'Carreras y comisiones',exact:true}).click();await admin.getByLabel('Comisión institucional').selectOption(scope.id);await expect(admin.getByText('Responsable: '+identities[1].displayName, {exact:true})).toBeVisible();await admin.screenshot({path:'test-results/organization-desktop.png',fullPage:true})
    console.info('Opening document authoring'); await author.reload();await author.getByRole('button',{name:'Documentos',exact:true}).click();await openAction(author, 'Crear documento');await author.getByRole('combobox', { name: 'Comisión o unidad asignada' }).click(); await author.locator('#scope-option-' + scope.id).click();await author.getByLabel('Título del nuevo Plan').fill(title);await author.getByRole('button',{name:'Crear borrador',exact:true}).click();await expect(author.getByRole('heading',{name:title,exact:true})).toBeVisible()
    const doc=(await api(author,'/work-plans?query='+encodeURIComponent(title))).items[0]
    expect((await admin.request.get('/api/work-plans/'+doc.id)).status()).toBe(404)
    await author.getByRole('button',{name:/2\s*Contenido/}).click();await author.getByRole('textbox',{name:'Justificación',exact:true}).fill('Justificación verificable de la planificación integral.');await checkWriting(author,'Justificación',doc.id,'JUSTIFICATION');await author.getByRole('textbox',{name:'Objetivo',exact:true}).fill('Completar el circuito documental y conservar su trazabilidad.');await author.getByRole('button',{name:'Guardar borrador',exact:true}).click();await expect(author.getByText('Borrador guardado en el servidor.',{exact:true})).toBeVisible()
    await author.getByRole('button',{name:/3\s*Actividades y matriz/}).click();await openAction(author, 'Agregar actividad');await author.getByRole('button',{name:'Otra actividad (especifique)',exact:true}).click();await author.getByLabel('Título de Otra actividad').fill('Preparar evidencia institucional');await author.getByRole('region',{name:'Formulario: Agregar actividad',exact:true}).getByRole('button',{name:'Agregar actividad',exact:true}).click()
    const row=author.getByRole('region',{name:'Actividad 1',exact:true});await row.getByLabel('Desde', {exact:true}).fill(date(-1));await row.getByLabel('Hasta',{exact:true}).fill(date(2));await row.getByLabel(identities[1].displayName,{exact:true}).check()
    await row.getByRole('group',{name:'Recursos',exact:true}).getByLabel('Matriz de seguimiento de titulación',{exact:true}).check();await row.getByRole('group',{name:'Medios de verificación',exact:true}).getByLabel('Informe de aplicación del proceso de titulación de grado aprobado',{exact:true}).check();await row.getByRole('group',{name:'Medios de verificación',exact:true}).getByLabel(externalLabel,{exact:true}).check();await author.getByRole('button',{name:'Guardar matriz',exact:true}).click();await expect(author.getByText('Matriz guardada en el servidor.',{exact:true})).toBeVisible();await returnToPlan(author)
    const memberCsrf=await api(member,'/auth/csrf');expect((await member.request.post('/api/work-plans/'+doc.id+'/artifacts',{headers:{[memberCsrf.headerName]:memberCsrf.token},data:{rowVersion:0}})).status()).toBe(403)
    await author.getByRole('button',{name:/5\s*Revisar/}).click();await generatePreview(author,doc.id);await expect(author.getByAltText(/^Página \d+ del Plan T1$/).first()).toBeVisible({timeout:90000})
    const preview=(await api(author,'/work-plans/'+doc.id+'/artifacts'))[0];await author.getByLabel('Ir a página',{exact:true}).fill(String(preview.pageCount));await author.getByLabel('Ir a página',{exact:true}).press('Enter');await expect(author.getByAltText('Página '+preview.pageCount+' del Plan T1')).toBeVisible();await author.getByLabel('Ir a página',{exact:true}).fill(String(preview.pageCount+1));await expect(author.getByLabel('Ir a página',{exact:true})).toHaveAttribute('aria-invalid','true');await author.getByLabel('Referencias del documento').selectOption(String(preview.signatureSlots[0].pageNumber-1));await expect(author.getByAltText('Página '+preview.signatureSlots[0].pageNumber+' del Plan T1')).toBeVisible();await expect.poll(()=>author.getByAltText('Página '+preview.signatureSlots[0].pageNumber+' del Plan T1').evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0)).toBeTruthy();await author.screenshot({path:'test-results/document-navigator-desktop.png',fullPage:true});await author.getByRole('button',{name:'Modo oscuro',exact:true}).click();await author.setViewportSize({width:820,height:1180});await expect.poll(()=>author.locator('.theme-toggle').evaluate(e=>getComputedStyle(e).backgroundColor)).toMatch(/^rgb\((23, 43, 62|29, 58, 83)\)$/);await author.screenshot({path:'test-results/document-navigator-tablet-dark.png',fullPage:true});expect(await author.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await author.getByRole('button',{name:'Modo claro',exact:true}).click();await author.setViewportSize({width:1440,height:1000})
    await returnToPlan(author);await signAuthor(author,authorCert,doc.id)
    await author.getByRole('button', { name: /3\s*Actividades y matriz/ }).click()
    const readOnly = author.locator('.document-read-only-notice')
    await expect(readOnly).toContainText('El documento está en revisión.')
    await expect(author.locator('.plan-preview-section-tag')).toHaveText('PDF conservado · A4')
    await expect(author.getByText('Solo lectura: ventana de elaboración cerrada.', { exact: true })).toHaveCount(0)
    await author.screenshot({ path: 'test-results/read-only-review-desktop.png', fullPage: true })
    await author.getByRole('button', { name: /4\s*Anexos y opciones/ }).click()
    await expect(readOnly).toContainText('El documento está en revisión.')
    await returnToPlan(author)
    await expect(readOnly).toContainText('El documento está en revisión.')
    await openReview(reviewer,title,true);expect((await api(approver,'/reviews/tasks')).filter((t:{documentId:string})=>t.documentId===doc.id)).toHaveLength(0)
    const image=reviewer.getByAltText('Página 1 del documento firmado'),box=await image.boundingBox();expect(box).toBeTruthy();await reviewer.mouse.move(box!.x+box!.width*.12,box!.y+box!.height*.2);await reviewer.mouse.down();await reviewer.mouse.move(box!.x+box!.width*.45,box!.y+box!.height*.25);await reviewer.mouse.up();await reviewer.getByLabel('Observación',{exact:true}).fill('Precise el objetivo antes de continuar.');await reviewer.getByRole('button',{name:'Guardar observación',exact:true}).click();await expect(reviewer.getByText('Observación guardada en esta ronda.',{exact:true})).toBeVisible();await expect(reviewer.getByRole('button',{name:'Preparar firma de revisión',exact:true})).toBeDisabled();await withConfirmation(reviewer, true, async () => { await reviewer.getByRole('button',{name:'Devolver para corrección',exact:true}).click(); });await expect(reviewer.getByText('Documento devuelto para corrección.',{exact:true})).toBeVisible()
    console.info('Opening document authoring'); await author.reload();await author.getByRole('button',{name:'Documentos',exact:true}).click();await author.getByRole('button',{name:'Editar '+title,exact:false}).click();await expect(author.getByText('Versión formal 1.0 · Ronda 2',{exact:true})).toBeVisible();await author.getByRole('button',{name:/2\s*Contenido/}).click();await author.getByRole('textbox',{name:'Objetivo',exact:true}).fill('Objetivo precisado tras la observación de revisión.');await author.getByRole('button',{name:'Guardar borrador',exact:true}).click();await expect(author.getByText('Borrador guardado en el servidor.',{exact:true})).toBeVisible();await author.getByRole('button',{name:/5\s*Revisar/}).click();await generatePreview(author,doc.id);await expect.poll(async()=> (await api(author,'/work-plans/'+doc.id+'/artifacts')).length,{timeout:90000}).toBe(2);await returnToPlan(author);await signAuthor(author,authorCert,doc.id)
    await reviewer.reload();await openReview(reviewer,title);await openAction(reviewer, 'Preparar firma de revisión');await reviewer.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({name:'reviewer.pfx',mimeType:'application/x-pkcs12',buffer:reviewerCert.buffer});await reviewer.getByLabel('Contraseña del certificado').fill(reviewerCert.password);await withConfirmation(reviewer,true,()=>reviewer.getByRole('button',{name: /^Firmar y finalizar (revisión|aprobación|validación)$/,exact:true}).click());await expect(reviewer.getByText('Firma aplicada y etapa completada.',{exact:true})).toBeVisible()
    await approver.reload();await openReview(approver,title);await approver.screenshot({path:'test-results/review-desktop.png',fullPage:true});await signParticipant(approver,approverCert);await expect(approver.getByRole('button',{name:'Descargar aprobado',exact:true})).toBeVisible()
    await author.reload(); await author.getByRole('button', { name: 'Documentos', exact: true }).click()
    await author.getByRole('button', { name: 'Ver ' + title, exact: false }).click()
    await author.getByRole('button', { name: /5\s*Revisar/ }).click()
    const approvedRound = (await api(author, '/work-plans/' + doc.id + '/reviews')).find((round: { status: string }) => round.status === 'APPROVED')
    const approvedBytes = await (await author.request.get('/api/reviews/' + approvedRound.id + '/content')).body()
    const approvedPreview = author.getByRole('complementary', { name: 'Previsualización simultánea del Plan' })
    await expect.poll(() => approvedPreview.locator('img').evaluateAll((images, source) => images.length > 0 && images.every(image => image.getAttribute('src')?.includes(source)), '/reviews/' + approvedRound.id + '/pages/')).toBe(true)
    const downloaded = author.waitForEvent('download')
    await author.getByRole('button', { name: 'Descargar PDF aprobado', exact: true }).click()
    const localFile = await (await downloaded).path()
    expect(createHash('sha256').update(readFileSync(localFile!)).digest('hex')).toBe(createHash('sha256').update(approvedBytes).digest('hex'))
    await author.getByRole('button', { name: 'Finalizar y volver a Documentos', exact: true }).click()
    await expect(author.getByRole('heading', { name: 'Mis documentos', exact: true })).toBeVisible()
    await author.getByRole('button', { name: 'Archivar documento: ' + title, exact: true }).click()
    const archiveDialog = author.getByRole('dialog', { name: 'Archivar documento', exact: true })
    await expect(archiveDialog.getByText('Se conservarán el PDF firmado, las firmas y el historial.', { exact: false })).toBeVisible()
    await archiveDialog.screenshot({ path: 'test-results/archive-document-desktop.png' })
    await archiveDialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
    expect((await api(author, '/work-plans/' + doc.id)).archivedAt).toBeNull()
    await admin.getByRole('button',{name:'Períodos académicos',exact:true}).click(); await admin.getByRole('button',{name:'Comprobar vencimientos ahora',exact:true}).click(); await expect(admin.getByText(/avisos nuevos. Los envíos anteriores/)).toBeVisible(); const alerts=(await api(author,'/notifications?size=100')).items; expect(alerts.some((n:{kind:string;targetId:string})=>n.kind==='ACTIVITY_DEADLINE_NEAR'&&n.targetId===doc.id)).toBe(true); expect((await api(admin,'/admin/deadline-notices/scan','POST')).sent).toBe(0);
    await author.getByRole('button', { name: 'Reportes de gestión', exact: true }).click()
    await expect(author.getByRole('region', { name: 'Indicadores de gestión', exact: true })).toBeVisible()
    await author.getByRole('button', { name: 'Abrir ejecución: Preparar evidencia institucional', exact: true }).click()
    await expect(author.getByRole('heading', { name: 'Actividades y evidencias', exact: true })).toBeVisible()
    await returnToPlan(author)
    console.info('Opening document authoring'); await author.reload();await author.getByRole('button',{name:'Documentos',exact:true}).click();await author.getByRole('button',{name:'Ver '+title,exact:false}).click();await openPlanFollowUp(author, 'Ejecución y evidencias');await api(admin,'/admin/organization/scopes/'+scope.id+'/members','PUT',{userId:identities[1].id,membershipRole:'COORDINATOR',positionLabel:'Coordinación de prueba',active:true,rowVersion:1}); await returnToPlan(author); await openPlanFollowUp(author, 'Ejecución y evidencias'); await author.getByText('Conceder extensión de plazo',{exact:true}).click(); await author.getByLabel('Responsable de la prórroga').selectOption(identities[1].id); await author.getByLabel('Nuevo plazo',{exact:true}).fill(date(3)); await author.getByLabel('Motivo',{exact:true}).fill('Extensión personal para comprobar el historial'); await author.getByRole('button',{name:'Registrar extensión',exact:true}).click(); await expect(author.getByText('Extensión registrada.',{exact:true})).toBeVisible(); await author.getByText('Historial de prórrogas individuales',{exact:true}).click(); await expect(author.getByText('Extensión personal para comprobar el historial',{exact:true})).toBeVisible(); await openAction(author.getByRole('region',{name:'Evidencia de Informe de aplicación del proceso de titulación de grado aprobado',exact:true}), 'Registrar o reemplazar evidencia');await author.getByLabel('Cargar PDF de Informe de aplicación del proceso de titulación de grado aprobado',{exact:true}).setInputFiles({name:'evidence.pdf',mimeType:'application/pdf',buffer:pdf()});await author.getByRole('region',{name:'Evidencia de Informe de aplicación del proceso de titulación de grado aprobado',exact:true}).getByRole('button',{name:'Guardar evidencia',exact:true}).click();await expect(author.getByText('Evidencia guardada. Las versiones anteriores se conservan.',{exact:true})).toBeVisible();const external=author.getByRole('region',{name:'Evidencia de '+externalLabel,exact:true});await openAction(external, 'Registrar o reemplazar evidencia');await external.getByLabel('Título de referencia de '+externalLabel,{exact:true}).fill('Acta de seguimiento externa');await external.getByLabel('Enlace HTTPS de '+externalLabel,{exact:true}).fill('https://example.invalid/acta?revision=1');await external.getByRole('button',{name:'Guardar evidencia',exact:true}).click();await expect(external.getByRole('link',{name:'Abrir enlace',exact:true}).first()).toHaveAttribute('href','https://example.invalid/acta?revision=1');await external.getByLabel('Título de referencia de '+externalLabel,{exact:true}).fill('Acta actualizada');await external.getByLabel('Enlace HTTPS de '+externalLabel,{exact:true}).fill('https://example.invalid/acta?revision=2');await external.getByRole('button',{name:'Guardar nueva versión',exact:true}).click();await expect(external.getByText('v2.0',{exact:true}).first()).toBeVisible();await external.getByText('Ver historial · 2 versiones',{exact:true}).click();await expect(external.getByText('Acta de seguimiento externa',{exact:true})).toBeVisible();await author.evaluate(()=>window.scrollTo(0,0));await author.screenshot({path:'test-results/evidence-external-desktop.png',fullPage:true});await author.getByRole('button',{name:'Modo oscuro',exact:true}).click();await author.setViewportSize({width:820,height:1180});await author.screenshot({path:'test-results/evidence-external-tablet-dark.png',fullPage:true});expect(await author.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await author.getByRole('button',{name:'Modo claro',exact:true}).click();await author.setViewportSize({width:1440,height:1000});await returnToPlan(author);await author.getByRole('button',{name:'Volver a documentos',exact:true}).click();
    // Enable the new format explicitly after activation; existing T1/T2 snapshots stay frozen.
    await admin.reload();await admin.getByRole('button',{name:'Períodos académicos',exact:true}).click();await admin.getByLabel('Período a administrar').selectOption(period.id);await admin.getByLabel('Comisión del flujo del período').selectOption(scope.id)
    await openAction(admin,'Preparar flujo de ejecución');const executionFlow=await api(admin,'/admin/groups/'+group.id+'/workflows/T3');await admin.getByLabel('Flujo del Informe de ejecución',{exact:true}).selectOption(executionFlow.current.id);await withConfirmation(admin,true,async()=>{await admin.getByRole('button',{name:'Habilitar formato de ejecución',exact:true}).click()});await expect(admin.getByRole('button',{name:'Preparar flujo de ejecución',exact:true})).toHaveCount(0)
    const baseReview=(await api(approver,'/reviews/tasks')).find((t:{documentId:string})=>t.documentId===doc.id), baseBytes=await (await approver.request.get('/api/reviews/'+baseReview.reviewId+'/content')).body(), baseHash=createHash('sha256').update(baseBytes).digest('hex')
    await author.getByRole('button',{name:'Documentos',exact:true}).click();await openAction(author,'Crear documento');await author.getByRole('radio',{name:/^Informe de ejecución/}).check();await author.getByLabel('Plan base del Informe de ejecución',{exact:true}).selectOption(doc.id);await author.getByRole('button',{name:'Crear Informe de ejecución',exact:true}).click()
    await expect(author.getByRole('heading',{name:/^Informe de ejecución I/})).toBeVisible();await expect(author).toHaveURL(/[?&]doc=[a-f0-9-]+/);const executionId=new URL(author.url()).searchParams.get('doc')!;const execution=await api(author,'/work-plans/'+executionId)
    await author.getByRole('button',{name:/2\s*Actividades y resultados/}).click();await author.getByLabel('Porcentaje de ejecución de actividad 1',{exact:true}).fill('75');await author.getByLabel('Observaciones del resultado de actividad 1',{exact:true}).fill('Avance del corte con evidencias registradas.')
    await author.getByRole('button',{name:/3\s*Análisis FODA/}).click();for(const [label,value] of [['Análisis de resultados','Se revisó el avance de las actividades.'],['Fortalezas','Equipo organizado.'],['Debilidades','Tiempo limitado.'],['Oportunidades','Mejor coordinación.'],['Amenazas','Cambios en el cronograma.']]) await author.getByLabel(label,{exact:true}).fill(value)
    await author.screenshot({path:'test-results/execution-report-desktop.png',fullPage:true});await author.getByRole('button',{name:'Modo oscuro',exact:true}).click();await author.setViewportSize({width:820,height:1180});await author.screenshot({path:'test-results/execution-report-tablet-dark.png',fullPage:true,animations:'disabled'});expect(await author.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await author.getByRole('button',{name:'Modo claro',exact:true}).click();await author.setViewportSize({width:1440,height:1000})
    await author.getByRole('button',{name:/4\s*Conclusiones y recomendaciones/}).click();await author.getByLabel('Conclusiones',{exact:true}).fill('El corte refleja el avance declarado.');await author.getByLabel('Recomendaciones',{exact:true}).fill('Continuar el seguimiento.');await author.getByRole('button',{name:/5\s*Acciones de mejora/}).click();await author.getByRole('button',{name:'Agregar acción de mejora',exact:true}).click();await author.getByLabel('Situación identificada',{exact:true}).fill('Tiempo de seguimiento.');await author.getByLabel('Acción de mejora',{exact:true}).fill('Reservar una reunión semanal.');await author.getByLabel('Enlace de evidencias',{exact:true}).fill('https://example.invalid/evidencias');await author.getByRole('button',{name:'Guardar Informe de ejecución',exact:true}).click();await expect(author.getByText('Informe de ejecución guardado. El Plan aprobado se conserva.',{exact:true})).toBeVisible()
    await author.reload();await expect(author.getByRole('textbox',{name:'Acción de mejora',exact:true})).toHaveValue('Reservar una reunión semanal.');await author.getByRole('button',{name:/7\s*Firma y finalización/}).click();await generatePreview(author,executionId);await expect(author.getByAltText('Página 1 del Informe T3')).toBeVisible({timeout:90000});await author.getByRole('checkbox',{name:/He revisado el documento completo/}).check();const cutSigning=author.getByRole('region',{name:'Firma del elaborador'});await openAction(cutSigning,'Preparar firma');await expect(cutSigning.getByRole('button',{name:'Firmar',exact:true})).toBeEnabled();await cutSigning.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({name:'author.p12',mimeType:'application/x-pkcs12',buffer:authorCert.buffer});await cutSigning.getByLabel('Contraseña del certificado').fill(authorCert.password);await withConfirmation(author,true,()=>cutSigning.getByRole('button',{name:'Firmar',exact:true}).click());await expect(cutSigning.getByText(/Firmado por/)).toBeVisible()
    await reviewer.reload();await openReview(reviewer,execution.title);await openAction(reviewer,'Preparar firma de revisión');await reviewer.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({name:'reviewer.p12',mimeType:'application/x-pkcs12',buffer:reviewerCert.buffer});await reviewer.getByLabel('Contraseña del certificado').fill(reviewerCert.password);await withConfirmation(reviewer,true,()=>reviewer.getByRole('button',{name: /^Firmar y finalizar (revisión|aprobación|validación)$/,exact:true}).click());await expect(reviewer.getByText('Firma aplicada y etapa completada.',{exact:true})).toBeVisible();await approver.reload();await openReview(approver,execution.title);await signParticipant(approver,approverCert);await expect(approver.getByRole('button',{name:'Descargar aprobado',exact:true})).toBeVisible();expect(createHash('sha256').update(await (await approver.request.get('/api/reviews/'+baseReview.reviewId+'/content')).body()).digest('hex')).toBe(baseHash)

    await author.getByRole('button',{name:'Documentos',exact:true}).click();
    await openAction(author, 'Crear documento');await author.getByRole('radio', { name: /^Informe Informe final/ }).check();await author.getByLabel('Buscar Plan aprobado').fill(title);await author.getByRole('button',{name:'Buscar Plan',exact:true}).click();await author.getByLabel('Plan base del Informe').selectOption(doc.id);await expect(author.getByLabel('Nombre del Informe')).toHaveValue('Informe: '+title);await author.screenshot({path:'test-results/document-creation-report-desktop.png',fullPage:true});await author.getByRole('button',{name:'Crear Informe',exact:true}).click();await expect(author.getByRole('heading',{name:'Informe: '+title,exact:true})).toBeVisible();await author.getByRole('button',{name:'Volver a documentos',exact:true}).click();await openAction(author, 'Crear documento');await author.getByRole('radio', { name: /^Informe Informe final/ }).check();await author.getByLabel('Buscar Plan aprobado').fill(title);await author.getByRole('button',{name:'Buscar Plan',exact:true}).click();await author.getByLabel('Plan base del Informe').selectOption(doc.id);await expect(author.getByRole('button',{name:'Abrir Informe',exact:true})).toBeEnabled();await author.getByRole('button',{name:'Abrir Informe',exact:true}).click();expect((await api(author,'/work-plans?query='+encodeURIComponent(title))).items.filter((d:{documentType:string})=>d.documentType==='T2')).toHaveLength(1)
    await author.getByRole('checkbox', { name: /^Corte 1/ }).check()
    await author.getByRole('button', { name: 'Guardar Informe', exact: true }).click()
    await expect(author.getByRole('button',{name:/2\s*Antecedentes/})).toBeVisible();await author.getByRole('button',{name:/2\s*Antecedentes/}).click();await author.getByLabel('Antecedentes',{exact:true}).fill('Informe derivado del Plan aprobado; sin resoluciones ficticias.')
    const writingReport=(await api(author,'/work-plans?query='+encodeURIComponent(title))).items.find((d:{documentType:string})=>d.documentType==='T2');await checkWriting(author,'Antecedentes',writingReport.id,'BACKGROUND')
    await author.getByRole('button',{name:/3\s*Resultados/}).click();await author.getByLabel('Porcentaje de ejecución de actividad 1').fill('100');await author.getByLabel('Observaciones de actividad 1').fill('Actividad completa con evidencia conservada.');await author.getByRole('button',{name:/4\s*Conclusiones/}).click();await author.getByLabel('Conclusiones',{exact:true}).fill('Se completó la actividad prevista.');await author.getByRole('button',{name:/5\s*Oportunidades de mejora/}).click();await author.getByLabel('Oportunidades de mejora',{exact:true}).fill('Mejorar la organización del seguimiento.');await expect(author.getByRole('status').filter({hasText:/^Contenido guardado$/}).first()).toBeVisible({timeout:30000});expect(new URL(author.url()).searchParams.get('doc')).toBe(writingReport.id);expect(new URL(author.url()).searchParams.get('step')).toBe('4');await author.reload();await expect(author.getByRole('button',{name:/5\s*Oportunidades de mejora/})).toHaveAttribute('aria-current','step');await expect(author.getByRole('textbox',{name:'Oportunidades de mejora',exact:true})).toHaveValue('Mejorar la organización del seguimiento.');await author.evaluate(() => window.scrollTo(0,0));await author.screenshot({path:'test-results/report-desktop.png',fullPage:true})
    await author.getByRole('button',{name:/6\s*Delegaciones/}).click();await author.getByRole('button',{name:'Agregar delegación',exact:true}).click();await author.getByLabel('Nombre o propósito',{exact:true}).fill('Coordinación de actividades');await author.getByLabel('Ciudad, país o institución',{exact:true}).fill('Ambato');await author.getByLabel('Entidad',{exact:true}).fill('Unidad de ejemplo');await author.getByLabel('Persona y cargo de contacto',{exact:true}).fill('Contacto de prueba');await author.getByLabel('Correo o teléfono',{exact:true}).fill('contacto@example.invalid');await author.getByLabel('Tema tratado',{exact:true}).fill('Gestión documental');await author.getByLabel('Compromiso, responsable y plazo',{exact:true}).fill('Organizar el seguimiento');await expect(author.getByRole('status').filter({hasText:/^Contenido guardado$/}).first()).toBeVisible({timeout:30000});
    const report=(await api(author,'/work-plans?query='+encodeURIComponent(title))).items.find((d:{documentType:string})=>d.documentType==='T2');expect(report.id).not.toBe(doc.id)
    await author.getByRole('button',{name:/8\s*Previsualizar y firmar/}).click();await generatePreview(author,report.id);await expect(author.getByAltText('Página 1 del Informe T2')).toBeVisible({timeout:90000});await author.getByRole('checkbox',{name:/He revisado el documento completo/}).check();const signing=author.getByRole('region',{name:'Firma del elaborador'});await openAction(signing, 'Preparar firma');await expect(signing.getByRole('button',{name:'Firmar',exact:true})).toBeEnabled();await signing.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({name:'author.p12',mimeType:'application/x-pkcs12',buffer:authorCert.buffer});await signing.getByLabel('Contraseña del certificado').fill(authorCert.password);await withConfirmation(author,true,()=>signing.getByRole('button',{name:'Firmar',exact:true}).click());await expect(signing.getByText(/Firmado por/)).toBeVisible()
    await reviewer.reload();await openReview(reviewer,report.title);await openAction(reviewer, 'Preparar firma de revisión');await reviewer.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({name:'reviewer.p12',mimeType:'application/x-pkcs12',buffer:reviewerCert.buffer});await reviewer.getByLabel('Contraseña del certificado').fill(reviewerCert.password);await withConfirmation(reviewer,true,()=>reviewer.getByRole('button',{name: /^Firmar y finalizar (revisión|aprobación|validación)$/,exact:true}).click());await expect(reviewer.getByText('Firma aplicada y etapa completada.',{exact:true})).toBeVisible();await approver.reload();await openReview(approver,report.title);await signParticipant(approver,approverCert);await expect(approver.getByRole('button',{name:'Descargar aprobado',exact:true})).toBeVisible()
    const metrics=await api(author,'/reporting?groupId='+group.id+'&periodId='+period.id);expect(metrics.rows[0].declaredExecution).toBe(100);expect(metrics.rows[0].evidenceCoverage).toBe(100);expect(metrics.rows[0].declaredActivities).toBe(1)
    await author.getByRole('button',{name:'Reportes de gestión',exact:true}).click();await expect(author.getByRole('heading',{name:'Reportes de gestión',exact:true})).toBeVisible();await author.getByLabel('Comisión del reporte').selectOption(group.id);await expect(author.getByRole('button',{name:'Exportar CSV',exact:true})).toBeEnabled();const exported=author.waitForEvent('download');await author.getByRole('button',{name:'Exportar CSV',exact:true}).click();expect((await exported).suggestedFilename()).toBe('seguimiento-utaped.csv');await author.getByRole('button',{name:'Modo oscuro',exact:true}).click();await author.setViewportSize({width:820,height:1180});await expect.poll(() => author.locator('.theme-toggle').evaluate(e => getComputedStyle(e).backgroundColor)).toMatch(/^rgb\((23, 43, 62|29, 58, 83)\)$/);await expect(author.getByRole('button',{name:'Exportar CSV',exact:true})).toBeEnabled();await author.screenshot({path:'test-results/reporting-tablet-dark.png',fullPage:true});expect(await author.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();expect((await api(author,'/work-plans/'+doc.id)).documentState).toBe('APPROVED');expect((await api(author,'/work-plans/'+report.id)).documentState).toBe('APPROVED');
    await author.getByRole('button',{name:'Documentos',exact:true}).click();await author.getByRole('button',{name:'Ver '+report.title,exact:false}).click();await author.getByText('Versiones formales y archivo',{exact:false}).click();await openAction(author, 'Actualizar o archivar documento');await author.getByLabel('Motivo de actualización o archivo').fill('Actualizar materialmente las conclusiones del Informe.');await withConfirmation(author, true, async () => { await author.getByRole('button',{name:'Crear nueva versión formal',exact:true}).click(); });await expect(author.getByText('Versión formal 2.0 · Ronda 1',{exact:true})).toBeVisible();const next=(await api(author,'/work-plans?query='+encodeURIComponent(title))).items.find((d:{documentType:string;formalVersion:string})=>d.documentType==='T2'&&d.formalVersion==='2.0');expect(next.id).not.toBe(report.id);expect(new URL(author.url()).searchParams.get('doc')).toBe(next.id);await author.reload();await expect(author.getByText('Versión formal 2.0 · Ronda 1',{exact:true})).toBeVisible();expect((await api(author,'/work-plans/'+report.id)).documentState).toBe('APPROVED');expect((await api(author,'/work-plans/'+report.id)).archivedAt).toBeTruthy();expect((await api(author,'/work-plans/'+doc.id)).archivedAt).toBeNull()
    const approvedBefore=await approver.request.get('/api/reviews/'+(await api(approver,'/reviews/tasks')).find((t:{documentId:string})=>t.documentId===report.id).reviewId+'/content');expect(approvedBefore.ok()).toBeTruthy();const approvedHash=createHash('sha256').update(await approvedBefore.body()).digest('hex')
    await admin.reload();await admin.getByRole('button',{name:'Períodos académicos',exact:true}).click();await admin.getByLabel('Período a administrar').selectOption(period.id);await openAction(admin, 'Preparar cierre del período');await admin.getByLabel('Motivo del cierre').fill('Cierre de desarrollo sin eliminar historial.');await withConfirmation(admin, true, async () => { await admin.getByRole('button',{name:'Cerrar período',exact:true}).click(); });await expect(admin.getByText('Período cerrado. Archivo histórico generado sin eliminar datos.',{exact:true})).toBeVisible();await expect(admin.getByText('Cerrado · Solo lectura',{exact:true})).toBeVisible();await admin.getByLabel('Comisión del flujo del período').selectOption(scope.id);await openAction(admin, 'Configurar flujos de la comisión');await expect(admin.getByLabel('Revisión asignada al T2',{exact:true})).toBeDisabled();await admin.evaluate(()=>window.scrollTo(0,0));await admin.screenshot({path:'test-results/period-closure-desktop.png',fullPage:true});await admin.getByRole('button',{name:'Modo oscuro',exact:true}).click();await admin.setViewportSize({width:820,height:1180});await expect.poll(()=>admin.locator('.theme-toggle').evaluate(e=>getComputedStyle(e).backgroundColor)).toMatch(/^rgb\((23, 43, 62|29, 58, 83)\)$/);await admin.screenshot({path:'test-results/period-closure-tablet-dark.png',fullPage:true});expect(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
    expect((await admin.request.get('/api/periods/'+period.id+'/archive')).status()).toBe(404)
    expect((await author.request.get('/api/work-plans/'+next.id)).status()).toBe(404)
    expect((await author.request.get('/api/periods/'+period.id+'/archive')).status()).toBe(404)
    await approver.reload();await approver.getByRole('button',{name:'Documentos',exact:true}).click();await approver.getByLabel('Filtrar por período').selectOption(period.id);await expect(approver.getByRole('button',{name:'Descargar archivo del período',exact:true})).toBeVisible();const historical=approver.waitForEvent('download');await approver.getByRole('button',{name:'Descargar archivo del período',exact:true}).click();expect((await historical).suggestedFilename()).toContain('.zip');const frozen=await api(approver,'/work-plans/'+next.id);expect(frozen.archivedAt).toBeTruthy();expect(frozen.editable).toBeFalsy();expect(frozen.canManage).toBeFalsy()
    const after=await approver.request.get(approvedBefore.url());expect(after.ok()).toBeTruthy();expect(createHash('sha256').update(await after.body()).digest('hex')).toBe(approvedHash)
  } finally {authorCert.buffer.fill(0);reviewerCert.buffer.fill(0);for(const context of contexts) await context.close()}
})
