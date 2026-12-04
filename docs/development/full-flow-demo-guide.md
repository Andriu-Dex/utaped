# Guía de demostración: flujo completo

Paso a paso para presentar UTAPED en el entorno manual `utaped`. El recorrido va desde crear el Plan de Trabajo hasta el Informe final aprobado. Los datos y las cuentas `dev.*` son de ejemplo, y los certificados son autofirmados de prueba, sin validez institucional.

Para una variante con tres revisores y dos aprobadores, ver [extended-flow-demo-guide.md](extended-flow-demo-guide.md).

El recorrido completo se ensayó el 2026-12-03 en este mismo entorno con la comisión «Club Académico de Software». Incluyó el Plan, la devolución y corrección, la evidencia, el Informe de ejecución y el Informe final, y todos los documentos quedaron aprobados.

## 1. Preparación (antes de la reunión)

1. **Docker Desktop.** Debe estar abierto. Desde la raíz del repositorio, ejecutar `./scripts/start-development.ps1 -Web`.
2. **Aplicación.** Abrir `http://localhost:64430`.
3. **Contraseña de las cuentas.** Está en `.env`, en la variable `UTAPED_SEED_PASSWORD`. Es la misma para todas las cuentas `dev.*`.
4. **Material de apoyo.** Está en `C:\Users\andri\Documents\UTAPED-demo\`, fuera del repositorio:
   - `certificados\`: un `.p12` por persona. La contraseña de los certificados está en `LEEME.txt`, en esa misma carpeta.
   - `evidencia-ejemplo.pdf`: archivo para subir como evidencia.
5. **Ventanas del navegador.** Abrir una ventana privada por cada cuenta, para cambiar de persona sin cerrar sesión.
   - Ventana A: `dev.principal`, responsable que elabora.
   - Ventana B: `dev.reviewer`, revisor.
   - Ventana C: `dev.approver`, aprobador.
6. **Inicio de sesión.** Cada cuenta escribe usuario, contraseña y el código de verificación que muestra la pantalla.
7. **Comisión para el vivo.** Usar **Comisión de Redes y Laboratorios — Ingeniería de Software**, que está libre. Como reserva sirve **Unidad de Titulación — Ingeniería de Software**. No usar «Club Académico de Software», que ya tiene el ensayo completo.

### Quién hace qué

| Cuenta | Persona (ficticia) | Papel en la demostración |
|---|---|---|
| `dev.principal` | Andrés Sebastián Molina Vera | Elabora y firma el Plan y los Informes |
| `dev.reviewer` | Carlos Eduardo Benítez Paredes | Revisa: observa, devuelve o firma la revisión |
| `dev.approver` | Gabriela Alejandra Ruiz Medina | Aprueba con su firma |
| `dev.admin` | María Fernanda Salazar Torres | Opcional: muestra flujos, períodos y catálogos |

El flujo de todas las comisiones del período Julio–Diciembre 2026 ya está activado:

1. Revisión documental, a cargo de `dev.reviewer`, con firma.
2. Aprobación del documento, a cargo de `dev.approver`, con firma.

## 2. Crear el Plan de Trabajo (ventana A, `dev.principal`)

1. Menú **Documentos** → **Crear documento**.
2. Elegir **Plan de Trabajo**, con el formato «Plan de trabajo general».
3. En **Comisión o unidad asignada**, buscar y elegir *Comisión de Redes y Laboratorios — Ingeniería de Software*. El título se completa solo.
4. Pulsar **Crear borrador**. Se abre el editor con 5 pasos, la vista previa del PDF a la derecha y los botones de vista dividida, edición y vista previa.

### Paso 1 · Información general

- Mostrar la procedencia institucional (unidad, carrera y comisión), que se hereda y es de solo lectura.
- Mostrar los elaboradores. Si se quiere, se puede agregar un coautor con «Configurar elaboradores».

### Paso 2 · Contenido

- Escribir la **Justificación** y el **Objetivo**.
- Pulsar **Guardar borrador**. Debe aparecer «Borrador guardado en el servidor».
- Opcional: mostrar «Mejorar redacción», el asistente de redacción.

### Paso 3 · Actividades y matriz

1. Pulsar **Agregar actividad**.
2. Elegir una actividad del catálogo, o «Otra actividad (especifique)» y escribir su título. Confirmar con **Agregar actividad**.
3. En la actividad, poner las fechas **Desde** y **Hasta** dentro de julio–diciembre de 2026, por ejemplo del 04/12/2026 al 18/12/2026.
4. Elegir **Recursos** y **Medios de verificación**, por ejemplo un acta o un informe.
5. Completar **Fuente** y **Nota de la matriz** en «Datos de la matriz».
6. Pulsar **Guardar matriz**. La vista previa se actualiza a la derecha.

Las comisiones de Tecnologías de la Información exigen además una acción de mejora del catálogo; las de Ingeniería de Software, no. Si al firmar aparece «Seleccione al menos una acción de mejora aplicable a su comisión», agregar otra actividad y elegir una acción de mejora del catálogo.

### Paso 4 · Anexos y opciones

- Elegir **Sin anexos**.
- Opcional: elegir **Con anexos** → **Agregar anexo** y subir `evidencia-ejemplo.pdf` como anexo.

### Paso 5 · Revisar y firmar

1. Revisar el PDF a la derecha. El navegador de páginas permite saltar a secciones y a las firmas.
2. Marcar **He revisado el documento completo y confirmo que está listo para firmar**.
3. Pulsar **Preparar firma** y esperar a que se habilite **Firmar**.
4. Elegir el certificado `dev.principal.p12` y escribir su contraseña.
5. Pulsar **Firmar**. El diálogo muestra el titular del certificado. Pulsar **Confirmar**.
6. Debe aparecer «Firmado por…». El Plan pasa a revisión y ya no se puede editar.

## 3. Revisión con observaciones (ventana B, `dev.reviewer`)

1. Menú **Revisión documental**.
2. Buscar el título del Plan, filtrar **Pendientes** y pulsar **Revisar** en esa fila.
3. Dibujar un recuadro sobre una zona del PDF, escribir la **Observación** (por ejemplo «Precise el objetivo») y pulsar **Guardar observación**.
4. Pulsar **Devolver para corrección** → **Confirmar**. Debe aparecer «Documento devuelto para corrección».

## 4. Corrección (ventana A, `dev.principal`)

1. Ir a **Documentos** y pulsar **Editar** en el Plan. El estado muestra «Versión formal 1.0 · Ronda 2».
2. Opcional: mostrar **Seguimiento del documento** → **Rondas y observaciones** para ver la observación del revisor.
3. Corregir el **Objetivo** en el paso 2 y pulsar **Guardar borrador**.
4. Ir al paso 5 y firmar de nuevo, igual que en la sección 2.

## 5. Firma de revisión (ventana B, `dev.reviewer`)

1. **Revisión documental** → **Pendientes** → **Revisar** el Plan.
2. Pulsar **Preparar firma de revisión**.
3. Elegir `dev.reviewer.p12` y escribir su contraseña.
4. Pulsar **Firmar y finalizar revisión** → **Confirmar**. Debe aparecer «Firma aplicada y etapa completada».

## 6. Aprobación (ventana C, `dev.approver`)

1. **Revisión documental** → **Pendientes** → **Revisar** el Plan.
2. Pulsar **Preparar firma de aprobación**.
3. Elegir `dev.approver.p12` y escribir su contraseña.
4. Pulsar **Firmar y finalizar aprobación** → **Confirmar**.
5. Pulsar **Descargar aprobado** y mostrar en la última página del PDF la tabla de firmas: elaborador, revisor y aprobador.

En la ventana A, el Plan aparece **APROBADO** y en solo lectura.

## 7. Ejecución y evidencias (ventana A, `dev.principal`)

1. Abrir el Plan aprobado → **Seguimiento del documento** → **Ejecución y evidencias**.
2. En la actividad, pulsar **Registrar o reemplazar evidencia**.
3. Subir `evidencia-ejemplo.pdf` y pulsar **Guardar evidencia**. Los indicadores muestran la cobertura de evidencias, por ejemplo «1/1 medios con evidencia vigente».

## 8. Informe de ejecución T3 (ventanas A, B y C)

1. En la ventana A, ir a **Documentos** → **Crear documento** → **Informe de ejecución**.
2. Elegir el Plan aprobado como **Plan base** y pulsar **Crear Informe de ejecución**.
3. Completar los pasos:
   - **Actividades y resultados:** porcentaje de ejecución (por ejemplo 75) y observaciones.
   - **Análisis FODA:** análisis de resultados, fortalezas, debilidades, oportunidades y amenazas.
   - **Conclusiones y recomendaciones.**
   - **Acciones de mejora:** pulsar **Agregar acción de mejora** y completar la situación identificada, la acción y el enlace de evidencias. Pulsar **Guardar Informe de ejecución**.
4. En **Firma y finalización**, pulsar **Generar previsualización**. Luego **Preparar firma**, elegir `dev.principal.p12`, escribir la contraseña, pulsar **Firmar** y luego **Confirmar**.
5. Revisión y aprobación: repetir las secciones 5 y 6 con el título «Informe de ejecución I — …».

## 9. Informe final T2 (ventanas A, B y C)

1. En la ventana A, abrir el Plan aprobado y pulsar **Crear o abrir Informe T2**. También se puede ir a **Crear documento** → **Informe** y buscar el Plan.
2. En el paso 1, marcar **Corte 1 · Informe de ejecución I…** y pulsar **Guardar Informe**. Sin un Informe de ejecución aprobado marcado, no se puede generar la vista previa.
3. Completar los pasos. Se guardan solos y debe verse «Contenido guardado».
   - **Antecedentes.**
   - **Resultados:** porcentaje (por ejemplo 100) y observaciones por actividad.
   - **Conclusiones.**
   - **Oportunidades de mejora.**
   - **Delegaciones:** es opcional.
4. En **Previsualizar y firmar**, pulsar **Generar previsualización** y firmar con `dev.principal.p12`.
5. Revisión y aprobación: repetir las secciones 5 y 6 con el título «Informe: …».

## 10. Cierre (unos 2 minutos)

- **Reportes de gestión:** filtrar por comisión, ver la ejecución declarada y la cobertura de evidencias, y pulsar **Exportar CSV**.
- **Mi organización:** mostrar las comisiones del usuario agrupadas por carrera.
- **Apariencia:** modo oscuro (botón flotante abajo a la derecha) y vista en tableta.

## Si algo falla en vivo

- **«Hay otra generación en curso».** La vista previa reintenta sola. Si aparece el botón **Reintentar previsualización**, pulsarlo.
- **No aparece la tarea en «Revisión documental».** Recargar la página y comprobar que el filtro **Pendientes** esté activo y que la firma anterior haya terminado.
- **Contraseña del certificado incorrecta.** Volver a elegir el archivo y escribir la contraseña de `LEEME.txt`.
- **Alternativa ya preparada.** «Plan de Trabajo: Club Académico de Software - Ensayo» tiene el circuito completo aprobado: el Plan, el «Informe de ejecución I — Club Académico de Software» y el «Informe: Club Académico de Software - Ensayo». Se puede mostrar en lugar de repetir un paso.
- **Ejemplos precargados.** Con `dev.principal`, en **Documentos**, buscar «Ejemplo». Hay un Plan editable, uno en revisión, uno aprobado y un Informe en borrador.

No ejecutar `-ResetData` ni las pruebas automáticas contra este entorno antes de la presentación.
