# Guion de la presentación en vivo

Guía para presentar al cliente los cambios de la última reunión, en el entorno manual `utaped-sample`. Los datos son de ejemplo: cuentas `dev.*` ficticias y unidades tomadas de `docs/templates`. No representan asignaciones ni autoridades reales.

## Antes de la reunión

1. Arrancar el entorno con `scripts/start-development.ps1 -Web` (Web en el puerto 64430). No reiniciar ni purgar la base.
2. Tener a mano la contraseña `UTAPED_SEED_PASSWORD` del `.env` local y un certificado `.p12` de prueba por persona que firmará (principal, integrante, revisor y aprobador).
3. Abrir una ventana privada del navegador por cada cuenta, para cambiar de persona sin cerrar sesión.
4. Comprobar que Mailpit (puerto 18025) recibe correos: ahí se mostrará el aviso al siguiente elaborador.

## Circuito 1 — Comisión con aprobación interna (unos 6 min)

Unidad sugerida: **Comisión de Redes y Laboratorios**.

1. **Administración (`dev.admin`) → Flujos de aprobación.** Mostrar dónde se configura quién revisa y quién aprueba. En la reunión no lograron ubicar esta pantalla. En «Editar flujo», mostrar la plantilla «Comisión — aprobación interna», que carga las etapas y deja elegir a los participantes. Resultado del trámite: «Aprobación interna». Etapas: Revisión y Aprobación, ambas con firma personal.
2. **Períodos académicos.** Asignar el flujo al ámbito y activar. Explicar que las reglas quedan fijas durante el período.
3. **Responsable (`dev.principal`).** Crear el Plan, completar el contenido y la matriz, y en «Elaboradores» agregar a `dev.member`. Destacar que solo el responsable edita; el integrante solo firma.
4. **Firmas en orden.** Firma el responsable; mostrar el panel de estado de firmas («Firmó», «En turno») y el botón «Reenviar aviso». Opcional: «Reabrir edición y anular firmas», que deja el documento editable y repite la secuencia. Abrir Mailpit y mostrar el correo al integrante. El integrante (`dev.member`) entra, intenta editar (no puede) y firma. Recién entonces el documento pasa a revisión.
5. **Revisión y aprobación.** El revisor observa y devuelve; el responsable corrige (ronda 2) y las firmas se repiten; el revisor firma y el aprobador aprueba. Mostrar la tabla de firmas en la última página y la descarga.

## Circuito 2 — Coordinación con validación para trámite externo (unos 4 min)

Unidad sugerida: **Unidad de Planificación y Evaluación (UPE)**, que corresponde al ejemplo `Plan de Tranbajo con validación externa.pdf`.

1. **Flujos de aprobación.** En «Editar flujo», aplicar la plantilla «Coordinación — validación para trámite externo» y leer la ayuda que aparece bajo el resultado. Resultado del trámite: «Validación interna para trámite externo». Una sola etapa de Validación (en el ejemplo, el Subdecanato), con firma.
2. **Elaboración y firmas en orden**, igual que en el circuito 1.
3. **Validación.** El validador firma; el documento queda como «Validado internamente» y se ofrece «Descargar validado». Explicar que la aprobación ocurre fuera del sistema, por el Consejo Directivo o la instancia correspondiente.

Unidades mencionadas en la reunión como de validación externa: UPE, investigación, vinculación, seguimiento al desempeño estudiantil y las coordinaciones. Los talleres tecnológicos son internos. Conviene **pedir al cliente que confirme esta lista** durante la presentación.

## Circuito 3 — Evento (unos 3 min)

Unidad sugerida: **Comisión de Organización de Eventos Académicos Nacionales e Internacionales**.

1. Crear documento → Plan de Trabajo → marcar la variante de evento. Mostrar los datos informativos (tema, tipo, fechas, modalidad, aforo, certificados, difusión) y la matriz con horarios.
2. Mostrar que el informe de ejecución del evento parte del plan aprobado y registra el cumplimiento declarado por actividad.

## Cierre (unos 2 min)

- Reportes de gestión: validaciones y aprobaciones se cuentan por separado.
- Modo oscuro y vista en tableta.

## Preguntas para hacer al cliente

1. ¿Cuál es la lista definitiva de unidades que terminan en «Validado por»?
2. En esas unidades, ¿quién valida en cada caso: el Subdecano u otra autoridad?
3. Si el responsable modifica el documento después de que un coelaborador firmó, se anulan las firmas y se repite la secuencia. Ya está implementado: confirmar con el cliente que es la regla correcta.
4. ¿Debe registrarse en el sistema la resolución externa (por ejemplo, la del Consejo Directivo), o basta con la descarga del PDF validado?

## Ensayo automatizado

`frontend/tests/sample/validation-circuit.spec.ts` reproduce el circuito 2 completo en el entorno desechable, con firmas reales. El circuito 1 lo cubre `product-circuit.spec.ts`. Ejecutar `scripts/test-acceptance.ps1 -TestPattern "validation"` antes de la reunión.
