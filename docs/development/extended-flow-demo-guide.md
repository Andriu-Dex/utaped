# Guía de demostración: flujo ampliado (3 revisores y 2 aprobadores)

Es el mismo recorrido que [full-flow-demo-guide.md](full-flow-demo-guide.md), pero cada documento pasa por cinco firmas en secuencia antes de quedar aprobado. Esta guía solo detalla lo que cambia; los pasos de edición del Plan y los Informes son los de la primera guía.

Los datos, las cuentas `dev.*` y los certificados son de ejemplo y no tienen validez institucional.

## 1. Qué está preparado

- **Período:** «Julio–Diciembre 2026 · Flujo ampliado», con los flujos activados para el Plan (T1), el Informe de ejecución (T3) y el Informe final (T2).
- **Comisión para el vivo:** **Comisión de CTT y Talleres Tecnológicos — Ingeniería de Software**, que está libre y no exige acción de mejora.
- **Ensayo completo ya aprobado** el 2026-12-03, en la comisión de Tecnologías de la Información, con las seis firmas en cada documento y una devolución en la revisión de coordinación. Sirve de respaldo si un paso falla en vivo:
  - «Plan de Trabajo: Comisión de CTT y Talleres Tecnológicos - Ensayo flujo ampliado».
  - «Informe de ejecución I — Comisión de CTT y Talleres Tecnológicos».
  - «Informe: Comisión de CTT y Talleres Tecnológicos - Ensayo flujo ampliado».

### Cadena de firmas

| Orden | Etapa | Cuenta | Persona (ficticia) | Certificado |
|---|---|---|---|---|
| 0 | Elaboración | `dev.principal` | Andrés Sebastián Molina Vera | `dev.principal.p12` |
| 1 | Revisión técnica | `dev.reviewer` | Carlos Eduardo Benítez Paredes | `dev.reviewer.p12` |
| 2 | Revisión de coordinación | `dev.coordinator` | Patricia Elizabeth Cárdenas Ríos | `dev.coordinator.p12` |
| 3 | Revisión académica | `dev.member` | Luis Fernando Acosta León | `dev.member.p12` |
| 4 | Aprobación de la dirección | `dev.approver` | Gabriela Alejandra Ruiz Medina | `dev.approver.p12` |
| 5 | Aprobación final | `dev.admin` | María Fernanda Salazar Torres | `dev.admin.p12` |

Cada etapa se activa solo cuando termina la anterior. Hasta entonces, la persona siguiente no puede firmar.

## 2. Preparación

1. Seguir la sección 1 de la primera guía: Docker, `http://localhost:64430`, la contraseña de `.env` y los certificados de `C:\Users\andri\Documents\UTAPED-demo\certificados\`, con la contraseña de `LEEME.txt`.
2. Abrir seis ventanas privadas, una por cuenta de la tabla.
3. **Solo para `dev.admin`.** Después de iniciar sesión, elegir **Espacio documental** en el selector **Espacio de trabajo**, abajo en el menú lateral. Así aparece **Revisión documental**. En el espacio de administración no se ve la bandeja.

## 3. Plan de Trabajo

1. **Ventana de `dev.principal`.** En **Crear documento**, escribir «CTT» en **Comisión o unidad asignada** y elegir la opción cuyo detalle dice *Ingeniería de Software · Julio–Diciembre 2026 · Flujo ampliado*. La opción sin «Flujo ampliado» usa el flujo corto de la primera guía. Completar los 5 pasos y firmar, como en la sección 2 de la primera guía.
2. **Ventana de `dev.reviewer`.** En **Revisión documental** → **Pendientes**, pulsar **Revisar**. Luego **Preparar firma de revisión**, elegir el certificado y pulsar **Firmar y finalizar revisión** → **Confirmar**.
3. **Devolución a mitad de la cadena (opcional, recomendada).** En la ventana de `dev.coordinator`, abrir el Plan, dibujar una observación y pulsar **Devolver para corrección** → **Confirmar**.
   - `dev.principal` corrige y vuelve a firmar, como en la sección 4 de la primera guía.
   - La ronda 2 empieza otra vez en **Revisión técnica**: `dev.reviewer` firma de nuevo.
   - Esto muestra que una corrección vuelve a pasar por toda la cadena.
4. Firmar en orden, cada uno desde su ventana: `dev.coordinator`, `dev.member` y `dev.approver`. Las dos primeras etapas muestran **Firmar y finalizar revisión** y la de `dev.approver`, **Firmar y finalizar aprobación**.
5. **Ventana de `dev.admin`.** Firmar la **Aprobación final**. Pulsar **Descargar aprobado** y mostrar en la última página la tabla con las seis firmas.

**Seguimiento del documento.** Entre firma y firma, mostrar en la ventana de `dev.principal` el **Seguimiento del documento**, que indica qué etapa está activa y quién la tiene.

## 4. Evidencia, Informe de ejecución e Informe final

1. Registrar la evidencia y crear los Informes como en las secciones 7, 8 y 9 de la primera guía.
2. **Si el Plan tiene varias actividades**, declarar el porcentaje y las observaciones de **cada** actividad. Con una actividad sin porcentaje, **Generar previsualización** queda deshabilitado y aparece «1 pendiente».
3. Cada Informe firmado por `dev.principal` recorre la misma cadena de cinco firmas de la sección 3.

## Si algo falla en vivo

- **`dev.admin` no ve «Revisión documental».** Cambiar a **Espacio documental** en el selector del menú lateral.
- **La tarea no aparece en «Pendientes».** La etapa anterior aún no ha firmado. Revisar en **Seguimiento del documento** quién tiene la etapa activa.
- **Para el resto de problemas,** consultar la sección final de la primera guía.

No ejecutar `-ResetData` ni las pruebas automáticas contra este entorno antes de la presentación.
