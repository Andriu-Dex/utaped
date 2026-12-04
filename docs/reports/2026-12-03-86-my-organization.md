# 2026-12-03 — Rediseño visual de «Mi organización» y vocabulario «comisión»

## Objetivo

Rediseñar «Mi organización» en la rama `feature/visual-redesign` y sustituir en la interfaz el término «ámbito», que el cliente no reconocía, por «comisión», la palabra que usó en las reuniones.

## Decisión de vocabulario

Decisión del propietario, registrada en `docs/decisions/open-questions.md`:

- La interfaz, los mensajes del servidor y las pruebas dicen «comisión».
- La concordancia pasa a femenino: «la comisión», «comisiones activas», «Esa comisión ya está registrada».
- Ejemplos de nuevos nombres en la interfaz: «Carreras y comisiones», «Crear comisión» e «Integrantes de la comisión».
- Los identificadores técnicos (`scope`, `organizational_scope`) no cambian.
- El cargo de ejemplo «Coordinador del ámbito» de la semilla pasa a «Coordinador de la comisión». También se actualizó en el entorno manual `utaped`, cuyos datos son de ejemplo.

## Cambios en «Mi organización»

- **Lista de comisiones**
  - Encabezado estándar en lugar de la franja azul.
  - Se elimina el desplegable, que duplicaba la elección de las tarjetas.
  - Se añaden un buscador por nombre, un filtro por carrera y un filtro por período (este solo si hay más de uno), además del contador de resultados.
  - Las comisiones aparecen agrupadas por carrera en filas compactas, con el nombre, el período, una etiqueta con el rol del usuario (responsable principal, coordinación o integrante) y una flecha.
- **Detalle de una comisión**
  - Es una vista propia con «Volver a mis comisiones», la comisión como título y la carrera en el subtítulo. También muestra etiquetas con el período y su estado, y con el rol del usuario.
  - Los integrantes muestran el rol una sola vez como etiqueta, y el cargo solo si aporta algo distinto. El responsable principal deja de repetirse en un resumen aparte.
  - «Agregar integrante» y «Reabrir elaboración» pasan a ser acciones secundarias. «Retirar» es un botón con ícono y nombre accesible; sigue pidiendo confirmación.
  - «Elaboración del Plan» queda como un bloque compacto con el cierre de elaboración.
  - «Recuperar cuenta de un integrante» solo aparece cuando hay cuentas recuperables, o mientras se comprueba o falla la consulta.
- **Servidor:** `GET /api/organization/scopes` añade `my_role`, con los valores `PRINCIPAL`, `COORDINATOR` o `MEMBER`. Solo se añade un campo, así que los clientes actuales siguen funcionando.

## Aclaración sobre visibilidad

`GET /api/organization/scopes` solo devuelve las comisiones en las que la persona es integrante activa. Que `dev.member` vea 30 comisiones se debe a que la semilla de desarrollo lo asigna a todas. No es un fallo de permisos.

## Pruebas

- Backend: se comprueba `my_role` para el responsable principal y para un integrante.
- Pruebas de interfaz: las que elegían la comisión con el desplegable abren ahora la fila correspondiente.
- La prueba de usabilidad verifica la búsqueda, la apertura y la vuelta a la lista.
- Los textos de las pruebas se actualizaron al nuevo vocabulario.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.coordinator`: lista y detalle a 1440 px, detalle en modo oscuro y lista en tableta (820 px).
- Backend: suite completa sin fallos.
- Aceptación: 70 superadas, 2 omitidas y 1 fallo en la primera ejecución. La prueba de administración contextual esperaba ver la lista tras recargar, pero la pantalla reabre la última comisión, recordada en la URL. Se ajustó la prueba para aceptar ambos estados y, al volver a ejecutarla, pasó (2 de 2).
- E2E: 8 superadas.
