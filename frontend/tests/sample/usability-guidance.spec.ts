import { test, expect } from '@playwright/test'
import { login, api } from './sample-fixtures'

test('home offers document creation and the list names its main action', async ({ page }) => {
  await login(page, 'dev.principal')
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
  await expect(list.getByText(/^(Continuar|Ver)$/).first()).toBeVisible()
})

test('my organization chooses the only scope or offers every scope as a card', async ({ page }) => {
  const account = await login(page, 'dev.principal')
  const scopes = await api(page, '/organization/scopes')
  await page.getByRole('button', { name: 'Mi organización', exact: true }).click()
  const select = page.getByRole('combobox', { name: 'Mi ámbito institucional', exact: true })
  if (scopes.length === 1) {
    await expect(select).toHaveValue(scopes[0].id)
    return
  }
  expect(account).toBeTruthy()
  await expect(select).toHaveValue('')
  const options = page.locator('.organization-scope-option')
  await expect(options).toHaveCount(scopes.length)
  await options.first().click()
  await expect(select).toHaveValue(scopes[0].id)
  await expect(options).toHaveCount(0)
})
