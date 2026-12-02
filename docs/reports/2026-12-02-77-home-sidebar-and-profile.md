# 2026-12-02 — Rediseño visual: inicio, barra lateral y perfil

## Objetivo

Primera pantalla de la revisión visual (rama `feature/visual-redesign`): inicio en dos columnas, barra lateral más limpia y una vista «Mi perfil» que reemplaza «Mi contraseña».

## Cambios

- Inicio (commit previo de la rama): saludo con el primer nombre, franja del período vigente con fase y avance, pendientes compactos, recientes sin duplicar los pendientes y columna de contexto (resumen, fases del período, integrantes de grupos).
- Barra lateral y barra superior: se elimina «Cuenta / Mi contraseña». «Mi perfil» se añade al menú principal, también en el espacio de administración. En la barra superior, a la derecha de las notificaciones, un botón con avatar de iniciales, un nombre y un apellido abre el perfil; el nombre completo queda en `title`.
- Seed de desarrollo: la revisión abre el cuarto mes del período (1 de octubre). La elaboración sigue abierta hasta el cierre para que los borradores de ejemplo puedan editarse. Los entornos que aún tienen la ventana anterior, sin cambios del administrador, se corrigen al iniciar.
- Fases del período: cuando dos ventanas se solapan, la línea de tiempo muestra la fase posterior como la actual.
- Mi perfil (`?view=profile`; `?view=password` y las notificaciones de cuenta redirigen aquí):
  - Datos de la cuenta en solo lectura; se corrigen por administración porque figuran en documentos firmados.
  - Cambio de contraseña dentro de un `ActionForm` cerrado por defecto.
  - Funciones habilitadas, grupos del período activo y cargos institucionales.
- Backend: `GET /api/auth/profile`, de solo lectura y limitado a la cuenta autenticada.

## Validaciones ejecutadas

- Frontend: lint, `tsc` y build.
- Backend (`scripts/test-backend.ps1`): 431 pruebas, 1 fallo intermitente en `audioCaptchaIsPrivateRepeatableExpiringAndConsumedWithTheVisualChallenge` (duración del audio), ajeno a esta entrega. En una ejecución aislada pasaron ese test y `OrganizationIntegrationTests`, incluida la nueva prueba del perfil.
- Aceptación (`scripts/test-acceptance.ps1`): 69 superadas, 2 omitidas. Dos aserciones se ajustaron al nombre corto de la barra lateral; ahora verifican el nombre completo en `title`. Repetido tras mover la cuenta a la barra superior: 69 superadas y 2 omitidas.
- E2E (`scripts/test-e2e.ps1 -SkipInstall`): 8 superadas.
- Revisión visual en PC (claro y oscuro) y en tableta.

## Pendientes

- Foto de perfil: se hará después en esta misma rama.
