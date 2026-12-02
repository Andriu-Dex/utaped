# Anulación de firmas de elaboración y panel de estado

## Objetivo

Aplicar la regla aceptada por el propietario el 2026-12-01: si el responsable necesita modificar el documento después de que otro elaborador firmó, se anulan las firmas y la secuencia se repite. Antes, una vez que alguien firmaba, el documento quedaba bloqueado sin forma de corregirlo hasta que firmaran todos.

## Cambios

- **Reabrir edición y anular firmas.** La acción está disponible para el responsable mientras el documento está en borrador y recopila firmas.
  - Pide confirmación antes de ejecutarse.
  - Anula todas las firmas de la versión: quedan marcadas con fecha y autor de la anulación (V51) y se conservan sus bytes.
  - El documento vuelve a ser editable. Se exige una nueva previsualización y todos firman de nuevo en el mismo orden.
  - Quienes ya habían firmado, salvo el propio responsable, reciben la notificación «Firmas de elaboración anuladas» y el mismo aviso por correo.
  - Se registra en la auditoría y en el seguimiento del documento, donde la firma aparece como «Anulada al reabrir la edición».
- **Panel de estado de firmas.** Muestra a cada elaborador como «Firmó» (con fecha), «En turno» o «En espera».
- **Reenviar aviso.** El responsable puede volver a enviar el aviso de turno, por notificación y correo, a quien debe firmar. Para evitar correos repetidos, no se puede reenviar a la misma persona antes de que pasen 10 minutos.
- El asunto del correo ahora usa el título de la notificación, para distinguir un aviso de turno de una anulación.

## Alcance y límites

- Un documento ya en revisión no se reabre con esta acción; sigue el circuito de devolución con observaciones.
- Solo el responsable puede anular firmas o reenviar avisos. Los coelaboradores siguen sin poder editar.

## Validaciones ejecutadas

- Backend: nueva prueba de integración `responsibleReopeningCancelsAuthorSignaturesNotifiesSignersAndRestartsSequence`, con tres elaboradores. Comprueba:
  - el límite de reenvío (429) y el reenvío correcto;
  - el rechazo a un coelaborador (403) y a un contador desactualizado (409);
  - la anulación con historial, la notificación y el correo solo para el coelaborador que había firmado;
  - la anotación en el seguimiento;
  - la edición posterior y el reinicio de la secuencia con una nueva firma.

  Pasó junto con las pruebas de firma secuencial, de validación y de notificaciones.
- Suite completa del backend en PostgreSQL aislado: 422 pruebas, sin fallos. Un primer intento se interrumpió por un error del entorno Docker (clase de prueba no encontrada en el volumen compartido); al repetirlo pasó completa.
- Frontend: lint y compilación sin errores.
- Aceptación: `validation-circuit.spec.ts` ahora también comprueba el panel, el límite de reenvío, la reapertura y la segunda firma. Aprobado.
