import { test, expect, type Page } from '@playwright/test'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { api, login, acceptanceBaseURL } from './sample-fixtures'
import { openAction } from '../open-action'
import { withConfirmation } from '../confirmation'
import { returnToPlan } from '../plan-navigation'

function certificate(holder: string) {
  const directory = mkdtempSync(join(tmpdir(), 'utaped-validation-'))
  const key = join(directory, 'key.pem'), publicFile = join(directory, 'public.pem'), container = join(directory, 'certificate.p12'), config = join(directory, 'openssl.cnf'), password = 'E2e-only-signing-password'
  try {
    writeFileSync(config, '[req]\ndistinguished_name=dn\n[dn]\n')
    execFileSync('openssl', ['req', '-config', config, '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', publicFile, '-days', '1', '-subj', '/CN=' + holder, '-addext', 'basicConstraints=critical,CA:FALSE', '-addext', 'keyUsage=critical,digitalSignature'], { stdio: 'ignore' })
    execFileSync('openssl', ['pkcs12', '-export', '-inkey', key, '-in', publicFile, '-out', container, '-passout', 'pass:' + password], { stdio: 'ignore' })
    return { buffer: readFileSync(container), password }
  } finally { rmSync(directory, { recursive: true, force: true }) }
}
const date = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)

async function ensurePreview(page: Page, documentId: string) {
  await expect.poll(async () => {
    const generate = page.getByRole('button', { name: 'Generar previsualización', exact: true })
    if (await generate.isVisible() && await generate.isEnabled()) await generate.click()
    const retry = page.getByRole('button', { name: 'Reintentar previsualización', exact: true })
    if (await retry.isVisible()) await retry.click()
    return (await api(page, '/work-plans/' + documentId + '/artifacts')).some((artifact: { current: boolean }) => artifact.current)
  }, { timeout: 90000, intervals: [1200] }).toBeTruthy()
}

async function signAsElaborator(page: Page, material: ReturnType<typeof certificate>) {
  await page.getByRole('checkbox', { name: /He revisado el documento completo/ }).check()
  const signing = page.getByRole('region', { name: 'Firma del elaborador', exact: true })
  await openAction(signing, 'Preparar firma')
  await expect(signing.getByRole('button', { name: 'Firmar', exact: true })).toBeEnabled({ timeout: 90000 })
  await signing.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({ name: 'personal.p12', mimeType: 'application/x-pkcs12', buffer: material.buffer })
  await signing.getByLabel('Contraseña del certificado', { exact: true }).fill(material.password)
  await withConfirmation(page, true, () => signing.getByRole('button', { name: 'Firmar', exact: true }).click())
  await expect(signing.getByText(/Firmado por/).first()).toBeVisible({ timeout: 90000 })
}

test('two elaborators sign in order and the unit closes with internal validation for the external process', async ({ browser }) => {
  test.setTimeout(420000)
  const contexts = await Promise.all(Array.from({ length: 4 }, () => browser.newContext({ baseURL: acceptanceBaseURL, viewport: { width: 1440, height: 1000 } })))
  const [admin, author, member, validator] = await Promise.all(contexts.map(context => context.newPage()))
  const identities = [] as { id: string; displayName: string }[]
  for (const [page, role] of [[admin, 'admin'], [author, 'principal'], [member, 'member'], [validator, 'reviewer']] as const) identities.push(await login(page, 'dev.' + role))
  const [, principal, coauthor, reviewer] = identities
  const authorCert = certificate('Elaborador principal'), memberCert = certificate('Elaborador integrante'), validatorCert = certificate('Validador interno')
  const suffix = Date.now().toString(), title = 'Plan de la unidad ' + suffix
  try {
    const group = await api(admin, '/admin/groups', 'POST', { name: 'Unidad con validación externa ' + suffix, groupType: 'UNIT' })
    const period = await api(admin, '/admin/periods', 'POST', { name: 'Período de validación ' + suffix, startsOn: date(-3), endsOn: date(90), preparationStartsOn: date(-3), preparationEndsOn: date(30), reviewStartsOn: date(-3), reviewEndsOn: date(90) })
    const scope = await api(admin, '/admin/organization/scopes', 'POST', { groupId: group.id, periodId: period.id, careerId: null })
    for (const person of [principal, coauthor]) await api(admin, '/admin/organization/scopes/' + scope.id + '/members', 'PUT', { userId: person.id, membershipRole: 'MEMBER', positionLabel: '', active: true, rowVersion: 0 })
    await api(admin, '/admin/organization/scopes/' + scope.id + '/principal', 'PUT', { userId: principal.id, rowVersion: 0 })

    // The administrator chooses the closing outcome in the interface; the stage content is prepared through the API.
    const flowPath = '/admin/groups/' + group.id + '/workflows/T1'
    await api(admin, flowPath, 'PUT', { rowVersion: 0, definition: { name: 'Validación para trámite externo', completionStatus: 'VALIDATED', stages: [
      { id: randomUUID(), label: 'Validación del Subdecanato', action: 'VALIDATE', recipientKind: 'PERSON', assigneeIds: [reviewer.id], groupRole: null, recipientLabel: '', requiresSignature: true },
    ] } })
    await admin.reload(); await admin.getByRole('button', { name: 'Flujos de aprobación', exact: true }).click()
    await admin.getByLabel('Grupo del flujo').selectOption(group.id)
    await openAction(admin, 'Editar flujo')
    await expect(admin.getByLabel('Resultado del trámite interno')).toHaveValue('VALIDATED')
    await expect(admin.getByLabel('Acción de la etapa').first()).toHaveValue('VALIDATE')
    // Starting templates replace the draft only after confirmation; cancelling the form restores the saved draft.
    const confirmation = admin.getByRole('dialog', { name: 'Confirmar acción', exact: true })
    await admin.getByRole('button', { name: /^Comisión — aprobación interna/ }).click()
    await confirmation.getByRole('button', { name: 'Confirmar', exact: true }).click()
    await expect(admin.getByLabel('Resultado del trámite interno')).toHaveValue('APPROVED')
    await expect(admin.getByLabel('Acción de la etapa')).toHaveCount(2)
    await expect(admin.getByLabel('Acción de la etapa').last()).toHaveValue('APPROVE')
    await expect(admin.getByText(/termina «Aprobado» dentro del sistema/)).toBeVisible()
    await admin.getByRole('button', { name: 'Cancelar: Editar flujo', exact: true }).click()
    await confirmation.getByRole('button', { name: 'Confirmar', exact: true }).click()
    await openAction(admin, 'Editar flujo')
    await expect(admin.getByLabel('Resultado del trámite interno')).toHaveValue('VALIDATED')
    await admin.getByRole('button', { name: /^Coordinación — validación para trámite externo/ }).click()
    await confirmation.getByRole('button', { name: 'Confirmar', exact: true }).click()
    await expect(admin.getByLabel('Acción de la etapa')).toHaveCount(1)
    await expect(admin.getByLabel('Acción de la etapa').first()).toHaveValue('VALIDATE')
    await admin.getByRole('button', { name: 'Cancelar: Editar flujo', exact: true }).click()
    await confirmation.getByRole('button', { name: 'Confirmar', exact: true }).click()
    await admin.getByRole('button', { name: 'Guardar como configuración vigente', exact: true }).click()
    await expect.poll(async () => (await api(admin, flowPath)).current?.definition.completionStatus).toBe('VALIDATED')
    await admin.screenshot({ path: 'test-results/validation-workflow-desktop.png', fullPage: true })

    // Activation requires both T1 and T2 circuits per scope; the report follows the same validation route.
    const reportPath = '/admin/groups/' + group.id + '/workflows/T2'
    const reportFlow = await api(admin, reportPath, 'PUT', { rowVersion: 0, definition: { name: 'Validación del informe', completionStatus: 'VALIDATED', stages: [
      { id: randomUUID(), label: 'Validación del Subdecanato', action: 'VALIDATE', recipientKind: 'PERSON', assigneeIds: [reviewer.id], groupRole: null, recipientLabel: '', requiresSignature: true },
    ] } })
    await api(admin, reportPath + '/revisions', 'POST', { rowVersion: reportFlow.rowVersion })
    for (const [type, path] of [['T1', flowPath], ['T2', reportPath]]) await api(admin, '/admin/scopes/' + scope.id + '/workflows/' + type, 'PUT', { revisionId: (await api(admin, path)).current.id, rowVersion: 0 })
    const control = await api(admin, '/admin/periods/' + period.id + '/control')
    await api(admin, '/admin/periods/' + period.id + '/activate-workflows', 'POST', { rowVersion: control.row_version })

    const plan = await api(author, '/work-plans', 'POST', { scopeId: scope.id, groupId: group.id, periodId: period.id, title, requestKey: randomUUID() })
    const authors = await api(author, '/work-plans/' + plan.id + '/authors')
    await api(author, '/work-plans/' + plan.id + '/authors', 'PUT', { rowVersion: authors.rowVersion, coauthorIds: [coauthor.id] })

    await author.reload(); await author.getByRole('button', { name: 'Documentos', exact: true }).click()
    await author.getByRole('button', { name: 'Editar ' + title, exact: false }).click()
    await author.getByRole('button', { name: /2\s*Contenido/ }).click()
    await author.getByRole('textbox', { name: 'Justificación', exact: true }).fill('La unidad planifica sus actividades del período y las somete a validación interna antes del trámite externo.')
    await author.getByRole('textbox', { name: 'Objetivo', exact: true }).fill('Planificar y validar las actividades de la unidad para su aprobación externa.')
    await author.getByRole('button', { name: 'Guardar borrador', exact: true }).click(); await expect(author.getByText('Borrador guardado en el servidor.', { exact: true })).toBeVisible()
    await author.getByRole('button', { name: /3\s*Actividades y matriz/ }).click(); await openAction(author, 'Agregar actividad')
    await author.getByRole('button', { name: 'Otra actividad (especifique)', exact: true }).click()
    await author.getByLabel('Título de Otra actividad').fill('Consolidar la planificación de la unidad')
    await author.getByRole('region', { name: 'Formulario: Agregar actividad', exact: true }).getByRole('button', { name: 'Agregar actividad', exact: true }).click()
    const row = author.getByRole('region', { name: 'Actividad 1', exact: true })
    await row.getByLabel('Desde', { exact: true }).fill(date(-1)); await row.getByLabel('Hasta', { exact: true }).fill(date(5))
    await row.getByRole('button', { name: 'Seleccionar todos', exact: true }).click()
    await row.getByRole('group', { name: 'Recursos', exact: true }).getByRole('checkbox').first().check()
    await row.getByRole('group', { name: 'Medios de verificación', exact: true }).getByRole('checkbox').first().check()
    await author.getByRole('button', { name: 'Guardar matriz', exact: true }).click(); await expect(author.getByText('Matriz guardada en el servidor.', { exact: true })).toBeVisible()
    await returnToPlan(author)

    await author.getByRole('navigation', { name: 'Pasos del Plan', exact: true }).getByRole('button', { name: /Revisar y firmar$/ }).click()
    await ensurePreview(author, plan.id)
    await signAsElaborator(author, authorCert)
    // The responsible sees each elaborator's status, a throttled reminder and the option to reopen editing.
    const status = author.getByRole('list', { name: 'Estado de firmas de elaboración', exact: true })
    await expect(status.getByRole('listitem').filter({ hasText: 'Firmó' })).toHaveCount(1)
    await expect(status.getByRole('listitem').filter({ hasText: 'En turno' })).toHaveCount(1)
    await status.locator('xpath=..').screenshot({ path: 'test-results/author-signature-status.png' })
    await author.getByRole('button', { name: /^Reenviar aviso a / }).click()
    await expect(author.getByText(/menos de 10 minutos/)).toBeVisible()
    await withConfirmation(author, true, () => author.getByRole('button', { name: 'Reabrir edición y anular firmas', exact: true }).click())
    await expect(author.getByText(/Firmas anuladas/)).toBeVisible()
    await expect.poll(async () => (await api(author, '/work-plans/' + plan.id)).editable).toBe(true)
    await author.getByRole('navigation', { name: 'Pasos del Plan', exact: true }).getByRole('button', { name: /Revisar y firmar$/ }).click()
    await ensurePreview(author, plan.id)
    await signAsElaborator(author, authorCert)
    // The principal signed first; the document waits for the second elaborator before reaching validation.
    expect((await api(author, '/work-plans/' + plan.id)).documentState).not.toBe('IN_REVIEW')
    expect((await api(validator, '/reviews/tasks')).some((task: { documentId: string }) => task.documentId === plan.id)).toBe(false)
    const turn = (await api(member, '/notifications?size=50')).items.find((notice: { targetId: string }) => notice.targetId === plan.id)
    expect(turn, 'the next elaborator is notified').toBeTruthy()

    await member.reload(); await member.getByRole('button', { name: 'Documentos', exact: true }).click()
    await member.getByRole('button', { name: 'Ver ' + title, exact: false }).click()
    await expect(member.getByRole('button', { name: 'Guardar borrador', exact: true })).toHaveCount(0)
    expect((await api(member, '/work-plans/' + plan.id)).editable, 'a coauthor signs but cannot edit').toBe(false)
    await signAsElaborator(member, memberCert)
    await expect.poll(async () => (await api(author, '/work-plans/' + plan.id)).documentState).toBe('IN_REVIEW')

    await validator.reload(); await validator.getByRole('button', { name: 'Revisión documental', exact: true }).click()
    const task = (await api(validator, '/reviews/tasks')).find((item: { documentId: string }) => item.documentId === plan.id)
    await validator.goto('/?view=reviews&doc=' + task.reviewId)
    await expect(validator.getByAltText('Página 1 del documento firmado')).toBeVisible({ timeout: 90000 })
    await openAction(validator, 'Preparar firma de validación')
    await validator.getByLabel('Certificado personal (.p12/.pfx)').setInputFiles({ name: 'validator.p12', mimeType: 'application/x-pkcs12', buffer: validatorCert.buffer })
    await validator.getByLabel('Contraseña del certificado', { exact: true }).fill(validatorCert.password)
    await withConfirmation(validator, true, () => validator.getByRole('button', { name: 'Firmar y finalizar validación', exact: true }).click())
    await expect(validator.getByText('Firma aplicada y etapa completada.', { exact: true })).toBeVisible({ timeout: 90000 })
    await expect(validator.getByText('Validado internamente').first()).toBeVisible()
    await validator.screenshot({ path: 'test-results/validation-closed-desktop.png', fullPage: true })

    const closed = await api(author, '/work-plans/' + plan.id)
    expect(closed.documentState).toBe('VALIDATED')
    const download = validator.waitForEvent('download')
    await validator.getByRole('button', { name: 'Descargar validado', exact: true }).click()
    const file = await (await download).path()
    const bytes = await (await validator.request.get('/api/reviews/' + task.reviewId + '/content')).body()
    expect(createHash('sha256').update(readFileSync(file!)).digest('hex')).toBe(createHash('sha256').update(bytes).digest('hex'))

    await validator.getByRole('button', { name: 'Modo oscuro', exact: true }).click(); await validator.setViewportSize({ width: 820, height: 1180 })
    expect(await validator.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    await validator.screenshot({ path: 'test-results/validation-closed-tablet-dark.png', fullPage: true })
    await validator.getByRole('button', { name: 'Modo claro', exact: true }).click()
  } finally {
    for (const material of [authorCert, memberCert, validatorCert]) material.buffer.fill(0)
    for (const context of contexts) await context.close()
  }
})
