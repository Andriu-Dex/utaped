import { test, expect } from '@playwright/test'
import { login, api } from './sample-fixtures'
import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'

/** Lets list tests run alone: the disposable environment may not hold a draft yet. */
async function ensureDraft(page: Page) {
  const scope = (await api(page, '/work-plans/options')).scopes.find((s: { canCreate: boolean }) => s.canCreate)
  if (scope) await api(page, '/work-plans', 'POST', { scopeId: scope.id, groupId: scope.groupId, periodId: scope.periodId, requestKey: randomUUID(), title: 'Lista de documentos ' + randomUUID() })
}

test('home offers document creation and the list names its main action', async ({ page }) => {
  await login(page, 'dev.principal')
  await ensureDraft(page)
  await page.getByRole('button', { name: 'Crear documento', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Documentos', exact: true })).toBeVisible()
  const dialog = page.getByRole('region', { name: 'Formulario: Crear documento', exact: true })
  await expect(dialog).toBeVisible()
  // The Plan format follows the document type choice instead of preceding it.
  const typeBox = await dialog.getByRole('group', { name: 'Tipo de documento' }).boundingBox()
  const formatBox = await dialog.getByLabel('Formato del Plan').boundingBox()
  expect(formatBox!.y).toBeGreaterThan(typeBox!.y + typeBox!.height - 1)
  await page.getByRole('button', { name: 'Cancelar: Crear documento', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  const list = page.getByRole('region', { name: 'Lista de documentos' })
  await expect(list.getByRole('columnheader', { name: 'Acciones', exact: true })).toBeVisible()
  await expect(list.getByRole('button', { name: /^(Editar|Ver) / }).first()).toBeVisible()
})

test('my organization opens the only commission or lists every commission with a way back', async ({ page }) => {
  const account = await login(page, 'dev.principal')
  const scopes = await api(page, '/organization/scopes')
  await page.getByRole('button', { name: 'Mi organización', exact: true }).click()
  const heading = (name: string) => page.getByRole('heading', { level: 1, name, exact: true })
  if (scopes.length === 1) {
    await expect(heading(scopes[0].group_name)).toBeVisible()
    return
  }
  expect(account).toBeTruthy()
  const rows = page.locator('.organization-scope-row')
  await expect(rows).toHaveCount(scopes.length)
  await page.getByLabel('Buscar comisión', { exact: true }).fill(scopes[0].group_name)
  await page.locator('[data-scope-id="' + scopes[0].id + '"]').click()
  await expect(heading(scopes[0].group_name)).toBeVisible()
  await expect(rows).toHaveCount(0)
  await page.getByRole('button', { name: 'Volver a mis comisiones', exact: true }).click()
  await expect(heading('Mi organización')).toBeVisible()
})

test('administration offers a next step on every selection screen', async ({ page }) => {
  await login(page, 'dev.admin')
  const periods = await api(page, '/periods')
  const current = periods.find((period: { is_current: boolean; status: string }) => period.is_current && period.status !== 'CLOSED')
  await page.getByRole('button', { name: 'Períodos académicos', exact: true }).click()
  if (current) await expect(page.getByLabel('Período a administrar')).toHaveValue(current.id)

  await page.getByRole('button', { name: 'Flujos de aprobación', exact: true }).click()
  const groups = page.getByRole('list', { name: 'Grupos institucionales' }).locator('.choice-option')
  await expect(groups.first()).toBeVisible()
  const firstGroup = (await groups.first().locator('strong').textContent())!
  await groups.first().click()
  await expect(page.getByLabel('Grupo del flujo').locator('option:checked')).toHaveText(firstGroup)
  await expect(groups).toHaveCount(0)

  await page.getByRole('button', { name: 'Feriados y restricciones', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Agregar feriado', exact: true })).not.toHaveClass(/secondary/)
  await expect(page.getByRole('button', { name: 'Consultar propuesta de feriados', exact: true })).toHaveClass(/secondary/)
  await expect(page.getByRole('button', { name: 'Configurar restricción de feriados', exact: true })).toHaveClass(/secondary/)

  await page.getByRole('button', { name: 'Auditoría', exact: true }).click()
  const exportBox = await page.getByRole('button', { name: 'Exportar CSV filtrado', exact: true }).boundingBox()
  const filterBox = await page.getByRole('button', { name: 'Filtrar auditoría', exact: true }).boundingBox()
  expect(exportBox!.y).toBeLessThan(filterBox!.y)
})

test('home shows the period phase, a context rail and no document twice', async ({ page }) => {
  await login(page, 'dev.principal')
  await expect(page.getByRole('heading', { name: /^Hola, \S+$/ })).toBeVisible()
  const periods = await api(page, '/periods')
  if (periods.some((period: { is_current: boolean }) => period.is_current)) {
    await expect(page.getByRole('region', { name: 'Período vigente', exact: true })).toBeVisible()
    const phases = page.getByRole('region', { name: 'Fases del período', exact: true })
    await expect(phases.getByRole('listitem').first()).toBeVisible()
    // Gaps between phases leave no current step; overlaps must never mark two.
    expect(await phases.locator('[aria-current="step"]').count()).toBeLessThanOrEqual(1)
  }
  await expect(page.getByRole('region', { name: 'Resumen de mis documentos', exact: true })).toBeVisible()
  const inbox = page.getByRole('region', { name: 'Mis pendientes', exact: true })
  const recent = page.getByRole('region', { name: 'Documentos recientes', exact: true })
  await expect(recent).toBeVisible()
  const pendingTitles = await inbox.locator('.pending-list h3').allTextContents()
  for (const title of pendingTitles) await expect(recent.locator('.tracking-item strong', { hasText: title })).toHaveCount(0)
})

test('the account block opens the profile with functions, groups and password change', async ({ page }) => {
  await login(page, 'dev.principal')
  const account = page.getByRole('button', { name: 'Abrir mi perfil', exact: true })
  await expect(account).toContainText('Andrés Molina')
  await account.click()
  await expect(page.getByRole('heading', { name: 'Andrés Sebastián Molina Vera', exact: true })).toBeVisible()
  const functions = page.getByRole('region', { name: 'Funciones y comisiones', exact: true })
  await expect(functions.getByRole('listitem').filter({ hasText: /^Elaborar/ })).toBeVisible()
  await expect(functions.locator('.profile-list li').first()).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click()
  await expect(page.getByLabel('Contraseña actual')).toBeFocused()
  await page.getByRole('button', { name: 'Cancelar: Cambiar contraseña', exact: true }).click()
  await page.goto('/?view=password')
  await expect(page.getByRole('region', { name: 'Mi perfil', exact: true })).toBeVisible()
})

test('a profile photo is re-encoded, shown in the topbar and can be removed', async ({ page }) => {
  await login(page, 'dev.principal')
  await page.goto('/?view=profile')
  const onePixelPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  const uploaded = page.waitForResponse(response => new URL(response.url()).pathname === '/api/auth/profile/avatar' && response.request().method() === 'PUT')
  await page.locator('.profile-hero input[type="file"]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: onePixelPng })
  expect((await uploaded).status()).toBe(200)
  const topbarPhoto = page.locator('.topbar-account img.avatar-photo')
  await expect(topbarPhoto).toBeVisible()
  const served = await page.request.get(new URL(await topbarPhoto.getAttribute('src') ?? '', page.url()).toString())
  expect(served.headers()['content-type']).toBe('image/jpeg')
  await page.getByRole('button', { name: 'Quitar foto', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(topbarPhoto).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Subir foto de perfil', exact: true })).toBeVisible()
})

test('document state chips filter the list and show counts without a search button', async ({ page }) => {
  await login(page, 'dev.principal')
  await ensureDraft(page)
  await page.goto('/?view=documents')
  const chips = page.getByRole('group', { name: 'Filtrar por estado', exact: true })
  const drafts = chips.getByRole('button', { name: /^Borradores \d+$/ })
  await expect(drafts).toBeVisible()
  await expect(page.getByRole('button', { name: 'Buscar', exact: true })).toHaveCount(0)
  await drafts.click()
  await expect(drafts).toHaveAttribute('aria-pressed', 'true')
  const rows = page.locator('.documents-table tbody tr')
  await expect(rows.first()).toBeVisible()
  for (const status of await rows.locator('.status-badge').allTextContents()) expect(status).toBe('Borrador')
})
