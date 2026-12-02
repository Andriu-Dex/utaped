# Revisión de usabilidad: administración

## Objetivo

Revisar las pantallas de administración para que la persona administradora siempre sepa qué hacer después. Se recorrieron con capturas las 14 pantallas como `dev.admin`. El propietario aprobó la lista priorizada.

## Cambios

**Prioridad alta**
1. **Selectores que empezaban vacíos.** Mientras no hay nada elegido, se muestran tarjetas para elegir en:
   - Grupos y pertenencias («Gestionar integrantes»);
   - Catálogo de actividades;
   - Flujos de aprobación;
   - Certificados: hasta 12 cuentas; para encontrar otras se usa «Buscar firmante».

   El desplegable se conserva para cambiar de elección. Mi organización usa el mismo componente compartido (`ChoicePicker`). En Períodos, «Período a administrar» se abre con el período vigente; si solo hay un período, con ese.
2. **Feriados y restricciones.** Se organizó en tres bloques con título:
   - «Feriados registrados», con «Agregar feriado» como única acción principal;
   - «Consulta asistida de feriados», con botón secundario;
   - «Restricción por período», con botón secundario.

   `ActionForm` acepta ahora un botón secundario y un ícono propio, con estilos para el tema oscuro.
3. **Auditoría.**
   - «Actualizar historial» y «Exportar CSV filtrado» pasaron a la cabecera.
   - Los filtros ocupan una sola fila.
   - La nota sobre la exportación es una ayuda del botón. Si hay más de una página, junto al total se indica que la exportación incluye todas las páginas filtradas.

**Prioridad media**

4. **Títulos de sección.**
   - Los títulos pequeños de Recursos, Catálogo, Feriados, Flujos y Certificados usan el estilo institucional.
   - Los títulos de tarjeta que repetían el de la página ahora describen su contenido: «Elementos del catálogo», «Calendario institucional», «Certificados públicos por firmante» y «Registro de acciones».
5. **Usuarios.**
   - El botón es ahora «Crear usuario», con ícono.
   - Las acciones de cada fila son íconos con descripción: editar perfil, desactivar o activar cuenta, y restablecer contraseña temporal.
6. **Barra lateral.** Cada opción de administración tiene un ícono propio. Se añadieron nueve íconos al componente `Icon`.

**Prioridad baja**

7. **Cargos.** «Registrar cargo» está encima de la tabla.
8. **Períodos.** La tarjeta «Nuevo período» es compacta; el formulario ocupa todo el ancho al abrirse.
9. **Carreras y ámbitos.** El nombre de la unidad ya no usa el fondo de encabezado.

## Validaciones ejecutadas

- Frontend: lint, comprobación de tipos y compilación sin errores.
- Aceptación completa (`scripts/test-acceptance.ps1`): 67 pasaron, 2 omitidas, 0 fallos.
  - La prueba nueva de `usability-guidance.spec.ts` comprueba:
    - el período vigente preseleccionado;
    - la elección de grupo por tarjeta en Flujos;
    - la jerarquía de botones en Feriados;
    - las acciones de Auditoría por encima de los filtros.
- E2E (`scripts/test-e2e.ps1 -SkipInstall`): 8 de 8. Se actualizó el nombre del botón «Crear usuario».
  - Un primer intento no ejecutó pruebas: `npm ci` no pudo reemplazar un binario bloqueado por un servidor Vite local. Se reinstaló con `npm install`, sin cambios en `package.json` ni en `package-lock.json`.
- Capturas revisadas en escritorio (1440×900) de las 11 pantallas modificadas, y de Feriados y Flujos en tema oscuro.
- El ajuste final de espaciado de títulos y de alineación de filtros (solo CSS) se verificó con captura después de las suites.

## Alcance

Solo interfaz. Sin cambios de API ni de base de datos.
