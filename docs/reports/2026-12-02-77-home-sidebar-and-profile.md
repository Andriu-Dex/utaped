# 2026-12-02 — Rediseño visual: inicio, barra lateral y perfil

## Objetivo

Primera pantalla de la revisión visual (rama `feature/visual-redesign`): inicio en dos columnas, barra lateral más limpia y una vista «Mi perfil» que reemplaza «Mi contraseña».

## Cambios

- Inicio (commit previo de la rama): saludo con el primer nombre, franja del período vigente con fase y avance, pendientes compactos, recientes sin duplicar los pendientes y columna de contexto (resumen, fases del período, integrantes de grupos).
- Barra lateral: se elimina el grupo «Cuenta / Mi contraseña». El bloque inferior es un botón con avatar de iniciales, un nombre y un apellido, y abre «Mi perfil». El nombre completo queda en `title`.
- Mi perfil (`?view=profile`; `?view=password` y las notificaciones de cuenta redirigen aquí):
  - Datos de la cuenta en solo lectura; se corrigen por administración porque figuran en documentos firmados.
  - Cambio de contraseña dentro de un `ActionForm` cerrado por defecto.
  - Funciones habilitadas, grupos del período activo y cargos institucionales.
- Backend: `GET /api/auth/profile`, de solo lectura y limitado a la cuenta autenticada.

## Validaciones ejecutadas

- Frontend: lint, `tsc` y build.
- Backend (`scripts/test-backend.ps1`): 431 pruebas, 1 fallo intermitente en `audioCaptchaIsPrivateRepeatableExpiringAndConsumedWithTheVisualChallenge` (duración del audio), ajeno a esta entrega. En una ejecución aislada pasaron ese test y `OrganizationIntegrationTests`, incluida la nueva prueba del perfil.
- Aceptación (`scripts/test-acceptance.ps1`): 69 superadas, 2 omitidas. Dos aserciones se ajustaron al nombre corto de la barra lateral; ahora verifican el nombre completo en `title`.
- E2E (`scripts/test-e2e.ps1 -SkipInstall`): 8 superadas.
- Revisión visual en PC (claro y oscuro) y en tableta.

## Pendientes

- Foto de perfil: se hará después en esta misma rama.
- Fechas de fase del seed: pendiente de la decisión del propietario, porque una ventana de elaboración realista bloquea la edición de los borradores de ejemplo.
