# Reinicio de datos de desarrollo

## Objetivo

Corregir `scripts/start-development.ps1 -ResetData`, pendiente del [reporte 72](2026-12-02-72-procedure-type-and-example-validation.md).

## Cambios

El reinicio vaciaba todas las tablas salvo `app_user` y `flyway_schema_history`, incluidas las filas de referencia que solo crean las migraciones:
- `institutional_unit` (V34);
- `institutional_document_template` (V23);
- `academic_career` (V41).

La semilla no las recrea, por eso el backend no arrancaba. Ahora esas tres tablas se conservan.

## Validaciones ejecutadas

- `start-development.ps1 -Web -ResetData -Force` sobre `utaped` terminó sin errores.
- Una consulta confirmó el resultado:
  - 23 grupos;
  - las 7 cuentas de desarrollo;
  - 1 unidad institucional;
  - ningún documento.

## Alcance

Solo afecta al script del entorno manual de desarrollo.
