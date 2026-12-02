# Preparación de la presentación en vivo

Verificación de los cambios de la última reunión y preparación de la presentación en vivo, sin cambios en el comportamiento de la aplicación.

## Entregado

- [Guion de la presentación en vivo](../development/live-demo-guide.md). Cubre tres circuitos: comisión con aprobación interna, coordinación con validación para trámite externo y evento. Incluye las preguntas pendientes para el cliente.
- Ensayo automatizado `validation-circuit.spec.ts`. Recorre el circuito completo con firmas reales:
  - flujo de validación configurado en la interfaz;
  - dos elaboradores firman en orden; el segundo solo firma y no edita, y recibe el aviso de su turno;
  - el documento no pasa a validación hasta que firman ambos;
  - el Subdecanato valida y el documento queda «Validado internamente»;
  - el PDF descargado coincide con el conservado;
  - se comprueba la vista en tableta con tema oscuro.
- Reparación de pruebas de aceptación que quedaron desactualizadas por la entrega del 23/11:
  - La opción T2 del diálogo «Crear documento» se llama ahora «Informe».
  - El nuevo selector «Formato del Plan» agrega opciones nativas que confundían la búsqueda de la lista de comisiones.
  - Al abrir un documento, la aplicación consulta primero si corresponde al editor de eventos; los planes simulados de copia por carrera necesitan esa respuesta.

## Verificaciones ejecutadas

- Frontend: lint y compilación sin errores.
- Backend: suite completa en PostgreSQL aislado, terminada con código 0.
- Aceptación en el entorno desechable:
  - las 11 pruebas reparadas o nuevas pasaron juntas;
  - en la última ejecución completa, 63 pruebas pasaron, 2 se omitieron (requieren documentos preparados) y 1 falló de forma intermitente.

## Riesgo conocido

`institutional-reference.spec.ts` › «template-based example scopes…» falló una vez al pulsar Escape tras cerrar la lista de comisiones, porque no apareció la confirmación. Pasó en la primera ejecución completa y al repetirse de forma aislada. No se modificó en esta entrega; queda pendiente estabilizar la secuencia de foco de esa prueba.
